import mongoose from "mongoose";
import { Note, type INote } from "../models/Note.js";
import type { CreateNoteDTO, NoteFilterQuery } from "../types/note.js";

const toObjectId = (id: string) => new mongoose.Types.ObjectId(id);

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

  public updateActive(
    id: string,
    userId: string,
    update: Record<string, unknown>,
  ): Promise<INote | null> {
    return Note.findOneAndUpdate(
      { ...ownedBy(id, userId), deletedAt: null },
      { $set: update },
      { returnDocument: "after", runValidators: true },
    ).exec();
  }

  public softDelete(id: string, userId: string): Promise<INote | null> {
    return this.updateActive(id, userId, { deletedAt: new Date() });
  }

  public restore(id: string, userId: string): Promise<INote | null> {
    return Note.findOneAndUpdate(
      { ...ownedBy(id, userId), deletedAt: { $ne: null } },
      { $set: { deletedAt: null } },
      { returnDocument: "after" },
    ).exec();
  }

  public async permanentlyDelete(id: string, userId: string): Promise<boolean> {
    // Only while still in trash, so a note restored in another tab is not lost
    const { deletedCount } = await Note.deleteOne({
      ...ownedBy(id, userId),
      deletedAt: { $ne: null },
    }).exec();
    return deletedCount > 0;
  }
}

export const noteRepository = new NoteRepository();
