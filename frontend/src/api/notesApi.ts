import client from './client';
import type { ApiSuccessResponse } from '../types/api';
import type {
  CreateNotePayload,
  Note,
  NoteFilterParams,
  NotesListResponse,
  SingleNoteResponse,
  UpdateNotePayload,
} from '../types/note';

export const getNotesApi = (filters?: NoteFilterParams): Promise<Note[]> =>
  client
    .get<ApiSuccessResponse<NotesListResponse>>('/api/notes', {
      params: filters,
    })
    .then((response) => response.data.data.notes);

export const getNoteByIdApi = (id: string): Promise<Note> =>
  client
    .get<ApiSuccessResponse<SingleNoteResponse>>(`/api/notes/${id}`)
    .then((response) => response.data.data.note);

export const createNoteApi = (payload: CreateNotePayload): Promise<Note> =>
  client
    .post<ApiSuccessResponse<SingleNoteResponse>>('/api/notes', payload)
    .then((response) => response.data.data.note);

export const updateNoteApi = (note: Note, payload: UpdateNotePayload): Promise<Note> =>
  client
    .put<ApiSuccessResponse<SingleNoteResponse>>(`/api/notes/${note.id}`, payload, {
      params: { updatedAt: note.updatedAt },
    })
    .then((response) => response.data.data.note);

export const softDeleteNoteApi = (note: Note): Promise<Note> =>
  client
    .delete<ApiSuccessResponse<SingleNoteResponse>>(`/api/notes/${note.id}`, {
      params: { updatedAt: note.updatedAt },
    })
    .then((response) => response.data.data.note);

export const getTrashNotesApi = (): Promise<Note[]> =>
  client
    .get<ApiSuccessResponse<NotesListResponse>>('/api/notes/trash')
    .then((response) => response.data.data.notes);

export const restoreNoteApi = (note: Note): Promise<Note> =>
  client
    .post<ApiSuccessResponse<SingleNoteResponse>>(`/api/notes/${note.id}/restore`, null, {
      params: { deletedAt: note.deletedAt },
    })
    .then((response) => response.data.data.note);

export const permanentDeleteNoteApi = (note: Note): Promise<void> =>
  client
    .delete(`/api/notes/${note.id}/permanent`, { params: { deletedAt: note.deletedAt } })
    .then(() => undefined);
