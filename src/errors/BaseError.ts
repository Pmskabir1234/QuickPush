export type ErrorCode =
  | 'NO_INTERNET'
  | 'AUTH_MISSING'
  | 'AUTH_INVALID'
  | 'RATE_LIMIT'
  | 'FILE_MISSING'
  | 'UPLOAD_CANCELLED'
  | 'GIT_FAILURE'
  | 'UNKNOWN';

export class BaseError extends Error {
  public readonly code: ErrorCode;
  public readonly cause?: unknown;

  constructor(code: ErrorCode, message: string, cause?: unknown) {
    super(message);
    this.name = new.target.name;
    this.code = code;
    this.cause = cause;
  }
}

