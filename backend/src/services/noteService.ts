import mongoose from "mongoose";
import { noteRepository, type NoteRepository } from "../repositories/noteRepository.js";
import type { INote } from "../models/Note.js";
import { AppError } from "../utils/AppError.js";
import { logger } from "../logger/index.js";
import { htmlToText } from "../utils/htmlToText.js";
import { isSearchReady, isTrashReady } from "../config/indexes.js";
import type { CreateNoteDTO, UpdateNoteDTO, NoteFilterQuery, NoteResponse } from "../types/note.js";

const assertValidId = (id: string): void => {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(`Invalid note ID: ${id}`, 400, "INVALID_ID");
  }
};

const notFound = (): AppError => new AppError("Note not found", 404, "NOTE_NOT_FOUND");

const noteChanged = (): AppError =>
  new AppError(
    "This note changed since you opened it. Refresh and try again.",
    409,
    "NOTE_CHANGED",
  );

const toResponse = (note: INote): NoteResponse => ({
  id: note._id.toString(),
  title: note.title,
  content: note.content,
  plainText: note.plainText,
  pinned: note.pinned,
  color: note.color,
  tags: note.tags,
  isShared: note.isShared,
  shareToken: note.shareToken,
  deletedAt: note.deletedAt?.toISOString() ?? null,
  createdAt: note.createdAt.toISOString(),
  updatedAt: note.updatedAt.toISOString(),
});

export class NoteService {
  constructor(private readonly repo: NoteRepository = noteRepository) {}

  public async createNote(userId: string, dto: CreateNoteDTO): Promise<NoteResponse> {
    const content = dto.content ?? "";
    const note = await this.repo.create(userId, {
      ...dto,
      content,
      plainText: htmlToText(content),
    });

    logger.info({ noteId: note._id.toString(), userId, event: "note.created" }, "Note created");
    return toResponse(note);
  }

  public async getNotes(userId: string, filters?: NoteFilterQuery): Promise<NoteResponse[]> {
    if (filters?.search && !isSearchReady()) {
      throw new AppError(
        "Search is temporarily unavailable. Please try again shortly.",
        503,
        "SERVICE_UNAVAILABLE",
      );
    }
    const notes = await this.repo.findActiveByUser(userId, filters);
    return notes.map(toResponse);
  }

  public async getNoteById(id: string, userId: string): Promise<NoteResponse> {
    assertValidId(id);
    const note = await this.repo.findActiveById(id, userId);
    if (!note) throw notFound();
    return toResponse(note);
  }

  public async updateNote(
    id: string,
    userId: string,
    updatedAt: Date,
    dto: UpdateNoteDTO,
  ): Promise<NoteResponse> {
    assertValidId(id);
    const update: Record<string, unknown> = { ...dto };
    if (dto.content !== undefined) {
      update.plainText = htmlToText(dto.content);
    }

    const note = await this.repo.updateActive(id, userId, updatedAt, update);
    if (!note) {
      if (await this.repo.findActiveById(id, userId)) throw noteChanged();
      throw notFound();
    }

    logger.info({ noteId: id, userId, event: "note.updated" }, "Note updated");
    return toResponse(note);
  }

  public async softDeleteNote(id: string, userId: string, updatedAt: Date): Promise<NoteResponse> {
    assertValidId(id);
    if (!isTrashReady()) {
      throw new AppError(
        "Trash is temporarily unavailable. Please try again shortly.",
        503,
        "SERVICE_UNAVAILABLE",
      );
    }
    const note = await this.repo.softDelete(id, userId, updatedAt);
    if (!note) {
      // Still active but edited or restored since the client loaded it, e.g. a delayed retry
      if (await this.repo.findActiveById(id, userId)) throw noteChanged();
      throw notFound();
    }

    logger.info({ noteId: id, userId, event: "note.trashed" }, "Note moved to trash");
    return toResponse(note);
  }

  public async getTrashNotes(userId: string): Promise<NoteResponse[]> {
    const notes = await this.repo.findTrashByUser(userId);
    return notes.map(toResponse);
  }

  public async restoreNote(id: string, userId: string, deletedAt: Date): Promise<NoteResponse> {
    assertValidId(id);
    const note = await this.repo.restore(id, userId, deletedAt);
    if (!note) {
      throw new AppError("Note not found in trash", 404, "NOTE_NOT_IN_TRASH");
    }

    logger.info({ noteId: id, userId, event: "note.restored" }, "Note restored from trash");
    return toResponse(note);
  }

  public async permanentlyDeleteNote(id: string, userId: string, deletedAt: Date): Promise<void> {
    assertValidId(id);
    const deleted = await this.repo.permanentlyDelete(id, userId, deletedAt);
    if (!deleted) throw notFound();

    logger.info(
      { noteId: id, userId, event: "note.deleted_permanently" },
      "Note deleted permanently",
    );
  }
}

export const noteService = new NoteService();
