import { BaseError, type ErrorCode } from './BaseError';

export class FileError extends BaseError {
  constructor(code: Extract<ErrorCode, 'FILE_MISSING'>, message: string, cause?: unknown) {
    super(code, message, cause);
  }
}

export class AuthError extends BaseError {
  constructor(code: Extract<ErrorCode, 'AUTH_MISSING' | 'AUTH_INVALID'>, message: string, cause?: unknown) {
    super(code, message, cause);
  }
}

export class RateLimitError extends BaseError {
  constructor(message: string, cause?: unknown) {
    super('RATE_LIMIT', message, cause);
  }
}

export class NetworkError extends BaseError {
  constructor(message: string, cause?: unknown) {
    super('NO_INTERNET', message, cause);
  }
}

export class GitError extends BaseError {
  constructor(message: string, cause?: unknown) {
    super('GIT_FAILURE', message, cause);
  }
}

export class CancelledError extends BaseError {
  constructor(message = 'Upload was cancelled.', cause?: unknown) {
    super('UPLOAD_CANCELLED', message, cause);
  }
}

