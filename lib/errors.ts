export type ErrorCode =
  | "CONFIG"
  | "RATE_LIMIT"
  | "PROVIDER"
  | "VALIDATION"
  | "APPROVAL"
  | "EMPTY"
  | "CANCELLED";

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly recoverable: boolean;

  constructor(message: string, code: ErrorCode, recoverable = true) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.recoverable = recoverable;
  }
}

export function toAppError(error: unknown) {
  if (error instanceof AppError) return error;
  const message = error instanceof Error ? error.message : "Something went wrong";
  if (/429|rate limit/i.test(message)) {
    return new AppError(
      "The provider rate-limited this request. Wait a moment and retry. First X will not keep retrying automatically.",
      "RATE_LIMIT",
    );
  }
  return new AppError(message, "PROVIDER");
}
