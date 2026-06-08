export class AictxError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly status: number
  ) {
    super(message);
    this.name = "AictxError";
  }
}

export class PermissionDeniedError extends AictxError {
  constructor(message = "Permission denied") {
    super(message, "permission_denied", 403);
    this.name = "PermissionDeniedError";
  }
}

export class NotFoundError extends AictxError {
  constructor(message = "Resource not found") {
    super(message, "not_found", 404);
    this.name = "NotFoundError";
  }
}

export class ValidationError extends AictxError {
  constructor(message = "Validation failed") {
    super(message, "validation_failed", 400);
    this.name = "ValidationError";
  }
}
