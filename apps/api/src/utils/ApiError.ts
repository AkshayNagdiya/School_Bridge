export class ApiError extends Error {
  statusCode: number;
  code: string;
  details?: unknown;

  constructor(statusCode: number, code: string, message?: string, details?: unknown) {
    super(message ?? code);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }

  static badRequest(code = 'BAD_REQUEST', message?: string, details?: unknown) {
    return new ApiError(400, code, message, details);
  }
  static unauthorized(code = 'UNAUTHORIZED', message?: string) {
    return new ApiError(401, code, message);
  }
  static forbidden(code = 'FORBIDDEN', message?: string) {
    return new ApiError(403, code, message);
  }
  static notFound(code = 'NOT_FOUND', message?: string) {
    return new ApiError(404, code, message);
  }
  static conflict(code = 'CONFLICT', message?: string, details?: unknown) {
    return new ApiError(409, code, message, details);
  }
  static tooMany(code = 'RATE_LIMITED', message?: string) {
    return new ApiError(429, code, message);
  }
  static paymentRequired(code = 'PAYMENT_REQUIRED', message?: string, details?: unknown) {
    return new ApiError(402, code, message, details);
  }
  static serviceUnavailable(code = 'SERVICE_UNAVAILABLE', message?: string, details?: unknown) {
    return new ApiError(503, code, message, details);
  }
}
