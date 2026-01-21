import * as vscode from 'vscode';
import { exec } from 'child_process';
import * as path from 'path';

function quoteArg(arg: string): string {
  // Minimal quoting so paths/messages with spaces work on Windows/macOS/Linux.
  // This is not a full shell-escaping library (kept intentionally simple).
  const escaped = arg.replace(/"/g, '\\"');
  return `"${escaped}"`;
}

export function activate(context: vscode.ExtensionContext) {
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
        if (commitMessage === undefined) return;

        const scriptPath = path.join(context.extensionPath, 'scripts', 'upload_to_github.py');
        const cwd = path.dirname(filePath);

        const cmd =
          `python ${quoteArg(scriptPath)} ${quoteArg(filePath)} ${quoteArg(commitMessage)}`;

        exec(cmd, { cwd, maxBuffer: 1024 * 1024 }, (error, stdout, stderr) => {
          // The Python script prints exactly one JSON object on stdout.
          const output = (stdout || '').trim();

          if (error) {
            const details = (stderr || output || error.message).trim();
            vscode.window.showErrorMessage(`Upload failed: ${details}`);
            return;
          }

          try {
            const parsed = JSON.parse(output) as { success: boolean; error?: string };
            if (parsed.success) {
              vscode.window.showInformationMessage('Uploaded to GitHub (committed and pushed).');
            } else {
              vscode.window.showErrorMessage(`Upload failed: ${parsed.error || 'Unknown error'}`);
            }
          } catch {
            vscode.window.showErrorMessage(
              `Upload failed: Could not parse script output.\nOutput: ${output || '(empty)'}`
            );
          }
        });
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        vscode.window.showErrorMessage(`Upload failed: ${msg}`);
      }
    }
  );

  context.subscriptions.push(disposable);
}

export function deactivate() {}

