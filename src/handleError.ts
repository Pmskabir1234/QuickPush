import * as vscode from 'vscode';
import { BaseError } from './errors/BaseError';
import { AuthError, CancelledError, FileError, GitError, NetworkError, RateLimitError } from './errors/DomainErrors';
import type { Logger } from './logger';

export type ErrorContext = {
  readonly retry?: () => Thenable<unknown>;
  readonly openDocs?: () => Thenable<unknown>;
  readonly loginToGitHub?: () => Thenable<unknown>;
};

function asBaseError(err: unknown): BaseError {
  if (err instanceof BaseError) return err;
  if (err instanceof Error) return new BaseError('UNKNOWN', err.message || 'Unexpected error', err);
  return new BaseError('UNKNOWN', String(err), err);
}

export async function handleError(error: unknown, logger: Logger, ctx: ErrorContext = {}) {
  const e = asBaseError(error);

  // Developer-only logging. Never include secrets; we log only code/name/message.
  logger.error('Command failed', { name: e.name, code: e.code, message: e.message });

  if (e instanceof CancelledError) {
    // Cancellation is a normal flow; no scary popup.
    return;
  }

  const actions: string[] = [];
  if (ctx.retry) actions.push('Retry');

  if (e instanceof AuthError) actions.push('Login to GitHub');
  if (ctx.openDocs) actions.push('Open Documentation');

  const picked = await vscode.window.showErrorMessage(e.message, ...actions);
  if (!picked) return;

  if (picked === 'Retry' && ctx.retry) {
    try {
      await ctx.retry();
    } catch (retryErr) {
      // Route nested failures through the same handler.
      await handleError(retryErr, logger, ctx);
    }
    return;
  }

  if (picked === 'Login to GitHub' && ctx.loginToGitHub) {
    await ctx.loginToGitHub();
    return;
  }

  if (picked === 'Open Documentation' && ctx.openDocs) {
    await ctx.openDocs();
  }
}

export function toDomainError(code: string | undefined, message: string, cause?: unknown): BaseError {
  switch (code) {
    case 'FILE_MISSING':
      return new FileError('FILE_MISSING', message, cause);
    case 'NO_INTERNET':
      return new NetworkError(message, cause);
    case 'AUTH_MISSING':
      return new AuthError('AUTH_MISSING', message, cause);
    case 'AUTH_INVALID':
      return new AuthError('AUTH_INVALID', message, cause);
    case 'RATE_LIMIT':
      return new RateLimitError(message, cause);
    case 'UPLOAD_CANCELLED':
      return new CancelledError(message, cause);
    case 'GIT_FAILURE':
      return new GitError(message, cause);
    default:
      return new BaseError('UNKNOWN', message, cause);
  }
}

