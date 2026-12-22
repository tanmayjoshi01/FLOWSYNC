import mongoose from "mongoose";

export function errorHandler(error, req, res, next) {
  let statusCode = error.statusCode || 500;
  let code = error.code || "INTERNAL_ERROR";
  let message = error.message || "An unexpected error occurred.";
  let fields;

  if (error instanceof mongoose.Error.ValidationError) {
    statusCode = 422;
    code = "VALIDATION_ERROR";
    message = "The request contains invalid fields.";
    fields = Object.fromEntries(
      Object.entries(error.errors).map(([field, issue]) => [field, issue.message]),
    );
  }

  if (error?.name === "MongoServerError" && error?.code === 11000) {
    statusCode = 409;
    code = "CONFLICT";
    message = "A record with that value already exists.";
  }

  if (error?.message === "CORS_ORIGIN_NOT_ALLOWED") {
    statusCode = 403;
    code = "CORS_ORIGIN_NOT_ALLOWED";
    message = "The request origin is not allowed.";
  }

  if (statusCode === 500) {
    message = "An unexpected error occurred.";
  }

  const response = {
    success: false,
    error: {
      code,
      message,
      ...(fields ? { fields } : {}),
    },
  };

  res.status(statusCode).json(response);
}
