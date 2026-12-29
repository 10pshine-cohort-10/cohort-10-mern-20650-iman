import type { ErrorRequestHandler } from "express";
import { AppError } from "../utils/AppError.js";
import { logger } from "../logger/index.js";
import { env } from "../config/env.js";

interface ErrorResponse {
  statusCode: number;
  code: string;
  message: string;
  details?: unknown;
}

// Shape of the errors thrown by express.json()/urlencoded() (http-errors)
interface HttpError extends Error {
  status: number;
  type?: string;
  code?: string;
}

const isHttpError = (err: unknown): err is HttpError =>
  err instanceof Error && typeof (err as Partial<HttpError>).status === "number";

const BODY_PARSER_ERRORS: Record<string, ErrorResponse> = {
  "entity.parse.failed": {
    statusCode: 400,
    code: "INVALID_JSON",
    message: "Request body contains invalid JSON.",
  },
  "entity.too.large": {
    statusCode: 413,
    code: "PAYLOAD_TOO_LARGE",
    message: "Request payload exceeds allowed limit.",
  },
  "encoding.unsupported": {
    statusCode: 415,
    code: "UNSUPPORTED_ENCODING",
    message: "Unsupported content encoding.",
  },
};

const INTERNAL_ERROR: ErrorResponse = {
  statusCode: 500,
  code: "INTERNAL_SERVER_ERROR",
  message: "An unexpected error occurred. Please try again later.",
};

const resolveError = (err: Error): ErrorResponse => {
  if (err instanceof AppError) {
    return {
      statusCode: err.statusCode,
      code: err.code,
      message: err.message,
      details: err.details,
    };
  }

  if (isHttpError(err) && err.status >= 400 && err.status < 500) {
    if (err.type && BODY_PARSER_ERRORS[err.type]) return BODY_PARSER_ERRORS[err.type];
    if (err.code?.startsWith("Z_")) {
      return {
        statusCode: 400,
        code: "INVALID_REQUEST_ENCODING",
        message: "Request body could not be decompressed.",
      };
    }
    return { statusCode: err.status, code: "BAD_REQUEST", message: "Invalid request." };
  }

  switch (err.name) {
    case "CastError": {
      const { path, value } = err as Error & { path: string; value: unknown };
      return {
        statusCode: 400,
        code: "INVALID_ID",
        message: `Invalid value for field '${path}': ${String(value)}`,
      };
    }
    case "ValidationError": {
      const { errors } = err as Error & { errors: Record<string, { message: string }> };
      const messages = Object.values(errors).map((e) => e.message);
      return {
        statusCode: 400,
        code: "VALIDATION_ERROR",
        message: `Validation failed: ${messages.join(", ")}`,
        details: messages,
      };
    }
    case "JsonWebTokenError":
      return {
        statusCode: 401,
        code: "INVALID_TOKEN",
        message: "Invalid authentication token. Please log in again.",
      };
    case "TokenExpiredError":
      return {
        statusCode: 401,
        code: "TOKEN_EXPIRED",
        message: "Authentication token expired. Please log in again.",
      };
  }

  const { code: mongoCode, keyValue } = err as Error & {
    code?: unknown;
    keyValue?: Record<string, unknown>;
  };
  if (mongoCode === 11000) {
    const field = keyValue ? Object.keys(keyValue)[0] : "field";
    return {
      statusCode: 409,
      code: "DUPLICATE_KEY",
      message: `A record with this ${field} already exists.`,
    };
  }

  return INTERNAL_ERROR;
};

export const errorHandler: ErrorRequestHandler = (err: Error, req, res, _next) => {
  const { statusCode, code, message, details } = resolveError(err);
  const context = { method: req.method, url: req.originalUrl.split("?")[0], requestId: req.id };

  // Only name/message/stack are logged: the raw error can carry the request body
  if (statusCode >= 500) {
    logger.error(
      { ...context, err: { name: err.name, message: err.message, stack: err.stack } },
      err.message,
    );
  } else {
    logger.warn({ ...context, code }, message);
  }

  res.status(statusCode).json({
    success: false,
    error: {
      code,
      message,
      ...(details !== undefined && { details }),
      ...(env.nodeEnv === "development" && { stack: err.stack }),
    },
  });
};
