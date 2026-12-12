import type { Request, Response, NextFunction, RequestHandler } from "express";
import type { ZodError, ZodType } from "zod";
import { AppError } from "../utils/AppError.js";

const toValidationError = (error: ZodError): AppError => {
  const messages = error.issues.map((issue) =>
    issue.path.length ? `${issue.path.join(".")}: ${issue.message}` : issue.message,
  );
  return new AppError(
    `Validation error: ${messages.join("; ")}`,
    400,
    "VALIDATION_ERROR",
    error.issues,
  );
};

export const validateBody =
  (schema: ZodType): RequestHandler =>
  (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);
    if (!result.success) return next(toValidationError(result.error));
    req.body = result.data;
    next();
  };

// req.query is read-only in Express 5, so the parsed query is kept on res.locals.
export const validateQuery =
  (schema: ZodType): RequestHandler =>
  (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.query);
    if (!result.success) return next(toValidationError(result.error));
    res.locals.query = result.data;
    next();
  };
