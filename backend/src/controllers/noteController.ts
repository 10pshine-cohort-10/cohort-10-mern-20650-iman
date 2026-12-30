import type { Request, Response } from "express";
import { noteService, type NoteService } from "../services/noteService.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import type {
  CreateNoteDTO,
  UpdateNoteDTO,
  NoteFilterQuery,
  NoteVersionQuery,
  TrashEntryQuery,
} from "../types/note.js";

const userIdOf = (req: Request): string => {
  if (!req.user) {
    throw new AppError("Authentication required", 401, "UNAUTHORIZED");
  }
  return req.user.id;
};

const noteIdOf = (req: Request): string => String(req.params.id);

export class NoteController {
  constructor(private readonly service: NoteService = noteService) {}

  public create = asyncHandler(async (req: Request, res: Response) => {
    const note = await this.service.createNote(userIdOf(req), req.body as CreateNoteDTO);
    res.status(201).json({ success: true, message: "Note created successfully", data: { note } });
  });

  public list = asyncHandler(async (req: Request, res: Response) => {
    // validateQuery stores the parsed (typed) query on res.locals
    const filters = res.locals.query as NoteFilterQuery | undefined;
    const notes = await this.service.getNotes(userIdOf(req), filters);
    res.json({ success: true, count: notes.length, data: { notes } });
  });

  public getById = asyncHandler(async (req: Request, res: Response) => {
    const note = await this.service.getNoteById(noteIdOf(req), userIdOf(req));
    res.json({ success: true, data: { note } });
  });

  public update = asyncHandler(async (req: Request, res: Response) => {
    const { updatedAt } = res.locals.query as NoteVersionQuery;
    const note = await this.service.updateNote(
      noteIdOf(req),
      userIdOf(req),
      updatedAt,
      req.body as UpdateNoteDTO,
    );
    res.json({ success: true, message: "Note updated successfully", data: { note } });
  });

  public softDelete = asyncHandler(async (req: Request, res: Response) => {
    const { updatedAt } = res.locals.query as NoteVersionQuery;
    const note = await this.service.softDeleteNote(noteIdOf(req), userIdOf(req), updatedAt);
    res.json({ success: true, message: "Note moved to trash successfully", data: { note } });
  });

  public listTrash = asyncHandler(async (req: Request, res: Response) => {
    const notes = await this.service.getTrashNotes(userIdOf(req));
    res.json({ success: true, count: notes.length, data: { notes } });
  });

  public restore = asyncHandler(async (req: Request, res: Response) => {
    const { deletedAt } = res.locals.query as TrashEntryQuery;
    const note = await this.service.restoreNote(noteIdOf(req), userIdOf(req), deletedAt);
    res.json({ success: true, message: "Note restored successfully", data: { note } });
  });

  public permanentDelete = asyncHandler(async (req: Request, res: Response) => {
    const { deletedAt } = res.locals.query as TrashEntryQuery;
    await this.service.permanentlyDeleteNote(noteIdOf(req), userIdOf(req), deletedAt);
    res.json({ success: true, message: "Note permanently deleted" });
  });
}

export const noteController = new NoteController();
