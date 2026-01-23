import * as vscode from 'vscode';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export class Logger implements vscode.Disposable {
  private readonly channel: vscode.OutputChannel;
  private enabled: boolean;

  constructor(channelName: string, enabled: boolean) {
    this.channel = vscode.window.createOutputChannel(channelName);
    this.enabled = enabled;
  }

  dispose() {
    this.channel.dispose();
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
  }

  show() {
    this.channel.show(true);
  }

  log(level: LogLevel, message: string, meta?: Record<string, unknown>) {
    if (!this.enabled) return;

    const ts = new Date().toISOString();
    const safeMeta = meta ? ` ${JSON.stringify(meta)}` : '';
    this.channel.appendLine(`[${ts}] [${level}] ${message}${safeMeta}`);
  }

  debug(message: string, meta?: Record<string, unknown>) {
    this.log('debug', message, meta);
  }
  info(message: string, meta?: Record<string, unknown>) {
    this.log('info', message, meta);
  }
  warn(message: string, meta?: Record<string, unknown>) {
    this.log('warn', message, meta);
  }
  error(message: string, meta?: Record<string, unknown>) {
    this.log('error', message, meta);
  }
}

export function getLoggingEnabled(): boolean {
  return vscode.workspace.getConfiguration('uploadToGithub').get<boolean>('internalLogging', false);
}

