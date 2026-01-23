import * as vscode from 'vscode';
import { exec } from 'child_process';
import * as path from 'path';
import * as fs from 'fs';
import { promises as dns } from 'dns';
import { handleError, toDomainError } from './handleError';
import { BaseError } from './errors/BaseError';
import { CancelledError, NetworkError } from './errors/DomainErrors';
import { getLoggingEnabled, Logger } from './logger';

function quoteArg(arg: string): string {
  // Minimal quoting so paths/messages with spaces work on Windows/macOS/Linux.
  // This is not a full shell-escaping library (kept intentionally simple).
  const escaped = arg.replace(/"/g, '\\"');
  return `"${escaped}"`;
}

type ScriptOk = { success: true };
type ScriptFail = { success: false; code?: string; message?: string; error?: string };
type ScriptOutput = ScriptOk | ScriptFail;

async function checkInternetConnectivity(): Promise<void> {
  // Defensive: quick DNS resolve. Cheap and doesn't require extra deps.
  try {
    await dns.resolve('github.com');
  } catch (e) {
    throw new NetworkError('No internet connection detected. Check connectivity and retry.', e);
  }
}

function runUploadScript(
  context: vscode.ExtensionContext,
  filePath: string,
  commitMessage: string,
  logger: Logger
): Promise<ScriptOutput> {
  const scriptPath = path.join(context.extensionPath, 'scripts', 'upload_to_github.py');
  const cwd = path.dirname(filePath);
  const cmd = `python ${quoteArg(scriptPath)} ${quoteArg(filePath)} ${quoteArg(commitMessage)}`;

  logger.debug('Executing upload script', { cwd });

  return new Promise((resolve, reject) => {
    exec(cmd, { cwd, maxBuffer: 1024 * 1024 }, (error, stdout, stderr) => {
      const output = (stdout || '').trim();
      const errText = (stderr || '').trim();

      // Defensive: treat externally-killed processes as an interruption/cancellation.
      if (error && ((error as any).killed || (error as any).signal)) {
        reject(new CancelledError('Upload was interrupted. Please retry.'));
        return;
      }

      if (error && !output) {
        // If the script didn't emit JSON, treat as unknown but safe.
        reject(new BaseError('UNKNOWN', `Upload failed: ${errText || error.message}`, error));
        return;
      }

      try {
        const parsed = JSON.parse(output) as ScriptOutput;
        resolve(parsed);
      } catch (parseErr) {
        reject(
          new BaseError(
            'UNKNOWN',
            `Upload failed: Could not parse script output. ${(output || '(empty)')}`,
            parseErr
          )
        );
      }
    });
  });
}

export function activate(context: vscode.ExtensionContext) {
  const logger = new Logger('Upload to GitHub (MVP)', getLoggingEnabled());
  context.subscriptions.push(logger);

  // React to config changes without requiring reload.
  context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('uploadToGithub.internalLogging')) {
        logger.setEnabled(getLoggingEnabled());
        logger.info('Logging setting updated', { enabled: getLoggingEnabled() });
      }
    })
  );

  const disposable = vscode.commands.registerCommand(
    'uploadToGithub.uploadFile',
    async (uri?: vscode.Uri) => {
      try {
        const filePath = uri?.fsPath;
        if (!filePath) {
          vscode.window.showErrorMessage('No file selected.');
          return;
        }

        const commitMessage = await vscode.window.showInputBox({
          title: 'Commit message',
          prompt: 'Enter a commit message (leave empty for default)',
          placeHolder: 'Update file',
          ignoreFocusOut: true
        });

        // User pressed Esc.
        if (commitMessage === undefined) throw new CancelledError();

        // Defensive: selected file may have been deleted between click and execution.
        if (!fs.existsSync(filePath)) {
          throw toDomainError(
            'FILE_MISSING',
            'Selected file no longer exists. Re-select the file and try again.'
          );
        }

        // Defensive: fail fast on obvious offline state to avoid long git hangs.
        await checkInternetConnectivity();

        const output = await runUploadScript(context, filePath, commitMessage, logger);
        if (output.success) {
          vscode.window.showInformationMessage('Uploaded to GitHub (committed and pushed).');
          return;
        }

        // Back-compat: older script used { error }.
        const message = output.message || output.error || 'Upload failed.';
        throw toDomainError(output.code, message);
      } catch (e) {
        await handleError(e, logger, {
          retry: () => vscode.commands.executeCommand('uploadToGithub.uploadFile', uri),
          openDocs: async () => {
            const readme = vscode.Uri.file(path.join(context.extensionPath, 'README.md'));
            await vscode.commands.executeCommand('vscode.open', readme);
          },
          loginToGitHub: async () => {
            await vscode.env.openExternal(
              vscode.Uri.parse('https://docs.github.com/en/authentication')
            );
          }
        });
      }
    }
  );

  context.subscriptions.push(disposable);
}

export function deactivate() {}

