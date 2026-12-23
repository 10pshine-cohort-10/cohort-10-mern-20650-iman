import type { Request, Response, NextFunction } from "express";
import { Note, TRASH_TTL_SECONDS } from "../models/Note.js";
import { User } from "../models/User.js";
import { AppError } from "../utils/AppError.js";

let ready = false;
let searchReady = false;
let trashReady = false;

// Each feature checks only the index it needs, so a failure in another index does not block it.
// Let transient catalog-read errors propagate so ensureIndexes() retries instead of locking features out.
const checkNoteIndexes = async (): Promise<void> => {
  const indexes = await Note.collection.indexes();
  searchReady = indexes.some(
    (index) => index.key._fts === "text" && index.weights?.title && index.weights?.plainText,
  );
  // A deletedAt index with a shorter expiry would purge trashed notes early
  trashReady = indexes.some(
    (index) =>
      Object.keys(index.key).join() === "deletedAt" &&
      index.expireAfterSeconds === TRASH_TTL_SECONDS,
  );
};

// Mongoose's autoIndex swallows build errors, so build explicitly and let the caller retry.
export const ensureIndexes = async (): Promise<void> => {
  const [users, notes, catalog] = await Promise.allSettled([
    User.createIndexes().then(() => {
      ready = true;
    }),
    Note.createIndexes(),
  ]).then(async ([userResult, noteResult]) => {
    const catalogResult = await Promise.allSettled([checkNoteIndexes()]);
    return [userResult, noteResult, catalogResult[0]] as const;
  });
  if (users.status === "rejected") throw users.reason;
  if (notes.status === "rejected") throw notes.reason;
  if (catalog.status === "rejected") throw catalog.reason;
};

export const isSearchReady = (): boolean => searchReady;
export const isTrashReady = (): boolean => trashReady;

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
