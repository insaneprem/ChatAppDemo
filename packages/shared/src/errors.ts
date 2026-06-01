import { status } from '@grpc/grpc-js';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly isOperational: boolean;

  constructor(message: string, statusCode: number, isOperational = true) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    Object.setPrototypeOf(this, new.target.prototype);
    Error.captureStackTrace(this, this.constructor);
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Resource not found') {
    super(message, 404);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Unauthorized access') {
    super(message, 401);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Forbidden action') {
    super(message, 403);
  }
}

export class BadRequestError extends AppError {
  constructor(message = 'Bad request') {
    super(message, 400);
  }
}

export class ConflictError extends AppError {
  constructor(message = 'Conflict occurred') {
    super(message, 409);
  }
}

export class InternalError extends AppError {
  constructor(message = 'Internal server error') {
    super(message, 500, false);
  }
}

export class GrpcError extends Error {
  public readonly code: status;
  public readonly details: string;

  constructor(grpcCode: status, message: string) {
    super(message);
    this.code = grpcCode;
    this.details = message;
    Object.setPrototypeOf(this, new.target.prototype);
  }

  /**
   * Helper to map HTTP status codes to gRPC status codes.
   */
  public static fromHttpCode(httpCode: number, message: string): GrpcError {
    let grpcCode: status;

    switch (httpCode) {
      case 400:
        grpcCode = status.INVALID_ARGUMENT;
        break;
      case 401:
        grpcCode = status.UNAUTHENTICATED;
        break;
      case 403:
        grpcCode = status.PERMISSION_DENIED;
        break;
      case 404:
        grpcCode = status.NOT_FOUND;
        break;
      case 409:
        grpcCode = status.ALREADY_EXISTS;
        break;
      case 429:
        grpcCode = status.RESOURCE_EXHAUSTED;
        break;
      case 500:
        grpcCode = status.INTERNAL;
        break;
      case 501:
        grpcCode = status.UNIMPLEMENTED;
        break;
      case 503:
        grpcCode = status.UNAVAILABLE;
        break;
      default:
        grpcCode = status.INTERNAL;
    }

    return new GrpcError(grpcCode, message);
  }

  /**
   * Helper to wrap any standard/AppError to GrpcError
   */
  public static fromError(error: any): GrpcError {
    if (error instanceof GrpcError) {
      return error;
    }
    
    if (error instanceof AppError) {
      return GrpcError.fromHttpCode(error.statusCode, error.message);
    }

    return new GrpcError(status.INTERNAL, error.message || 'Internal server error');
  }
}
