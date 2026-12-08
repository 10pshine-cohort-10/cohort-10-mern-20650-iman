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
  _id: string;
  user: string;
  title: string;
  content: string;
  plainText: string;
  pinned: boolean;
  color: NoteColor;
  tags: string[];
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
}

export interface UpdateNotePayload {
  title?: string;
  content?: string;
  pinned?: boolean;
  color?: NoteColor;
  tags?: string[];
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
