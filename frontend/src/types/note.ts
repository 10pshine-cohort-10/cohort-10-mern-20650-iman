export const NOTE_COLORS = [
  'default',
  'red',
  'orange',
  'yellow',
  'green',
  'teal',
  'blue',
  'purple',
  'pink',
  'brown',
  'gray',
] as const;

export type NoteColor = (typeof NOTE_COLORS)[number];

export interface Note {
  id: string;
  title: string;
  content: string;
  plainText: string;
  pinned: boolean;
  color: NoteColor;
  tags: string[];
  voiceNote?: string | null;
  shareToken?: string;
  isShared: boolean;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateNotePayload {
  title: string;
  content?: string;
  pinned?: boolean;
  color?: NoteColor;
  tags?: string[];
  voiceNote?: string | null;
}

export interface UpdateNotePayload {
  title?: string;
  content?: string;
  pinned?: boolean;
  color?: NoteColor;
  tags?: string[];
  voiceNote?: string | null;
}

export interface NoteFilterParams {
  tag?: string;
  color?: NoteColor;
  pinned?: boolean;
  search?: string;
}

export interface NotesListResponse {
  notes: Note[];
}

export interface SingleNoteResponse {
  note: Note;
}
