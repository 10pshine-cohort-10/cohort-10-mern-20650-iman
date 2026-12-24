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
  // Only a plain index covers every note: a partial filter or extra key fields would leave
  // some notes out of search or out of the automatic purge
  const plain = indexes.filter((index) => !index.partialFilterExpression);
  searchReady = plain.some(
    (index) =>
      Object.keys(index.key).join() === "_fts,_ftsx" &&
      index.weights?.title &&
      index.weights?.plainText,
  );
  // A deletedAt index with a shorter expiry would purge trashed notes early
  trashReady = plain.some(
    (index) =>
      Object.keys(index.key).join() === "deletedAt" &&
      index.expireAfterSeconds === TRASH_TTL_SECONDS,
  );
};

// Mongoose's autoIndex swallows build errors, so build explicitly and let the caller retry.
export const ensureIndexes = async (): Promise<void> => {
  const [users, notes] = await Promise.allSettled([
    User.createIndexes().then(() => {
      ready = true;
    }),
    Note.createIndexes(),
  ]);
  // Checked even after a failed build, so a feature whose index exists still opens
  await checkNoteIndexes();
  if (users.status === "rejected") throw users.reason;
  if (notes.status === "rejected") throw notes.reason;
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
