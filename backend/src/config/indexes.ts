import type { Request, Response, NextFunction } from "express";
import { Note } from "../models/Note.js";
import { User } from "../models/User.js";
import { AppError } from "../utils/AppError.js";

let ready = false;
let noteSearchReady = false;

// Mongoose's autoIndex swallows build errors, so build explicitly and let the caller retry.
export const ensureIndexes = async (): Promise<void> => {
  await User.createIndexes();
  ready = true;
  await Note.createIndexes();
  noteSearchReady = true;
};

// Note search runs a $text query, which fails until the notes text index exists.
export const isNoteSearchReady = (): boolean => noteSearchReady;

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
