import mongoose from "mongoose";

export function errorHandler(error, req, res, next) {
  let statusCode = error.statusCode || 500;
  let code = error.code || "INTERNAL_ERROR";
  let message = error.message || "An unexpected error occurred.";
  let fields;

  if (error?.type === "entity.parse.failed") {
    statusCode = 400;
    code = "INVALID_JSON";
    message = "Request body must contain valid JSON.";
  } else if (error?.type === "entity.too.large") {
    statusCode = 413;
    code = "PAYLOAD_TOO_LARGE";
    message = "Request body exceeds the allowed size.";
  } else if (error instanceof mongoose.Error.ValidationError) {
    statusCode = 422;
    code = "VALIDATION_ERROR";
    message = "The request contains invalid fields.";
    fields = Object.fromEntries(
      Object.entries(error.errors).map(([field, issue]) => [field, issue.message]),
    );
  } else if (error?.name === "MongoServerError" && error?.code === 11000) {
    statusCode = 409;
    code = "CONFLICT";
    message = "A record with that value already exists.";
  } else if (error?.message === "CORS_ORIGIN_NOT_ALLOWED") {
    statusCode = 403;
    code = "CORS_ORIGIN_NOT_ALLOWED";
    message = "The request origin is not allowed.";
  }

  if (statusCode === 500) {
    message = "An unexpected error occurred.";
  } else if (error?.fields && typeof error.fields === "object" && !Array.isArray(error.fields)) {
    fields = error.fields;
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
