import type { NoteColor } from "../models/Note.js";

export interface CreateNoteDTO {
  title: string;
  content?: string;
  pinned?: boolean;
  color?: NoteColor;
  tags?: string[];
  voiceNote?: string | null;
}

export type UpdateNoteDTO = Partial<CreateNoteDTO>;

export interface NoteFilterQuery {
  tag?: string;
  color?: NoteColor;
  pinned?: boolean;
  search?: string;
}

export interface TrashEntryQuery {
  deletedAt: Date;
}

export interface SoftDeleteQuery {
  updatedAt: Date;
}

export interface NoteResponse {
  id: string;
  title: string;
  content: string;
  plainText: string;
  pinned: boolean;
  color: NoteColor;
  tags: string[];
  voiceNote: string | null;
  isShared: boolean;
  shareToken?: string;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}
