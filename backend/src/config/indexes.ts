import type { Request, Response, NextFunction } from "express";
import { Note } from "../models/Note.js";
import { User } from "../models/User.js";
import { AppError } from "../utils/AppError.js";

let ready = false;
let noteIndexesReady = false;

// Mongoose's autoIndex swallows build errors, so build explicitly and let the caller retry.
// User and Note indexes are built separately so a failure in one does not block the other.
export const ensureIndexes = async (): Promise<void> => {
  const [users, notes] = await Promise.allSettled([
    User.createIndexes().then(() => {
      ready = true;
    }),
    Note.createIndexes().then(() => {
      noteIndexesReady = true;
    }),
  ]);
  if (users.status === "rejected") throw users.reason;
  if (notes.status === "rejected") throw notes.reason;
};

// Search needs the text index, and trash needs the 30-day expiry index. createIndexes fails
// if an existing index has other options, such as a shorter expiry, so this stays false then.
export const areNoteIndexesReady = (): boolean => noteIndexesReady;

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
