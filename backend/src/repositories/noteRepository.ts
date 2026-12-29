import mongoose from "mongoose";
import { Note, type INote } from "../models/Note.js";
import type { CreateNoteDTO, NoteFilterQuery } from "../types/note.js";

const toObjectId = (id: string) => new mongoose.Types.ObjectId(id);

// Edits, trash and restore set updatedAt themselves, always later than before, so a delayed
// request carrying an older updatedAt can never match the note again
const nextUpdatedAt = { $max: ["$$NOW", { $add: ["$updatedAt", 1] }] };

const ownedBy = (id: string, userId: string) => ({
  _id: toObjectId(id),
  user: toObjectId(userId),
});

export class NoteRepository {
  public create(userId: string, data: CreateNoteDTO & { plainText: string }): Promise<INote> {
    return Note.create({ ...data, user: toObjectId(userId) });
  }

  public findActiveByUser(userId: string, filters: NoteFilterQuery = {}): Promise<INote[]> {
    const query: Record<string, unknown> = { user: toObjectId(userId), deletedAt: null };

    if (filters.tag) query.tags = filters.tag.toLowerCase();
    if (filters.color) query.color = filters.color;
    if (filters.pinned !== undefined) query.pinned = filters.pinned;
    if (filters.search) query.$text = { $search: filters.search };

    return Note.find(query).sort({ pinned: -1, updatedAt: -1 }).exec();
  }

  public findTrashByUser(userId: string): Promise<INote[]> {
    return Note.find({ user: toObjectId(userId), deletedAt: { $ne: null } })
      .sort({ deletedAt: -1 })
      .exec();
  }

  public findActiveById(id: string, userId: string): Promise<INote | null> {
    return Note.findOne({ ...ownedBy(id, userId), deletedAt: null }).exec();
  }

  // Matching updatedAt keeps changes saved since the client loaded the note, e.g. after a restore
  public updateActive(
    id: string,
    userId: string,
    updatedAt: Date,
    update: Record<string, unknown>,
  ): Promise<INote | null> {
    // $literal keeps user text such as "$title" from being read as a field path
    const values = Object.fromEntries(
      Object.entries(update).map(([key, value]) => [key, { $literal: value }]),
    );
    return Note.findOneAndUpdate(
      { ...ownedBy(id, userId), deletedAt: null, updatedAt },
      [{ $set: { ...values, updatedAt: nextUpdatedAt } }],
      { returnDocument: "after", updatePipeline: true, timestamps: false },
    ).exec();
  }

  // deletedAt identifies one trash of a note, so each trash gets a later value than the last,
  // even if the clock repeats or goes back. A delayed permanent delete then cannot match it.
  // Matching updatedAt keeps a note that was edited or restored since the request
  public softDelete(id: string, userId: string, updatedAt: Date): Promise<INote | null> {
    const afterLast = { $add: [{ $ifNull: ["$lastDeletedAt", new Date(0)] }, 1] };
    return Note.findOneAndUpdate(
      { ...ownedBy(id, userId), deletedAt: null, updatedAt },
      [
        { $set: { deletedAt: { $max: ["$$NOW", afterLast] }, updatedAt: nextUpdatedAt } },
        { $set: { lastDeletedAt: "$deletedAt" } },
      ],
      { returnDocument: "after", updatePipeline: true, timestamps: false },
    ).exec();
  }

  // Matching deletedAt keeps a note that was restored and trashed again since the request
  public restore(id: string, userId: string, deletedAt: Date): Promise<INote | null> {
    return Note.findOneAndUpdate(
      { ...ownedBy(id, userId), deletedAt },
      // Remember this trash time, also for notes trashed before lastDeletedAt existed
      [
        {
          $set: {
            deletedAt: null,
            lastDeletedAt: { $max: ["$lastDeletedAt", "$deletedAt"] },
            updatedAt: nextUpdatedAt,
          },
        },
      ],
      { returnDocument: "after", updatePipeline: true, timestamps: false },
    ).exec();
  }

  public async permanentlyDelete(id: string, userId: string, deletedAt: Date): Promise<boolean> {
    // Matching deletedAt keeps a note that was restored or trashed again since the request
    const { deletedCount } = await Note.deleteOne({ ...ownedBy(id, userId), deletedAt }).exec();
    return deletedCount > 0;
  }
}

export const noteRepository = new NoteRepository();
