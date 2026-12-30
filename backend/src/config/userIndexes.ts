import type { Request, Response, NextFunction } from "express";
import { User } from "../models/User.js";
import { AppError } from "../utils/AppError.js";

let ready = false;

// Mongoose's autoIndex swallows build errors, so build explicitly and let the caller retry.
export const ensureUserIndexes = async (): Promise<void> => {
  await User.createIndexes();
  ready = true;
};

// Without the unique email index, two simultaneous signups could create duplicate accounts.
export const requireUserIndexes = (_req: Request, _res: Response, next: NextFunction): void => {
  if (!ready) {
    throw new AppError(
      "Signup is temporarily unavailable. Please try again shortly.",
      503,
      "SERVICE_UNAVAILABLE",
    );
  }
  next();
};
