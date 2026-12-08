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

export const getNotesApi = async (filters?: NoteFilterParams): Promise<Note[]> => {
  const response = await client.get<ApiSuccessResponse<NotesListResponse>>('/api/notes', {
    params: filters,
  });
  return response.data.data.notes;
};

export const getNoteByIdApi = async (id: string): Promise<Note> => {
  const response = await client.get<ApiSuccessResponse<SingleNoteResponse>>(`/api/notes/${id}`);
  return response.data.data.note;
};

export const createNoteApi = async (payload: CreateNotePayload): Promise<Note> => {
  const response = await client.post<ApiSuccessResponse<SingleNoteResponse>>('/api/notes', payload);
  return response.data.data.note;
};

export const updateNoteApi = async (id: string, payload: UpdateNotePayload): Promise<Note> => {
  const response = await client.put<ApiSuccessResponse<SingleNoteResponse>>(
    `/api/notes/${id}`,
    payload,
  );
  return response.data.data.note;
};

export const softDeleteNoteApi = async (id: string): Promise<void> => {
  await client.delete(`/api/notes/${id}`);
};

export const getTrashNotesApi = async (): Promise<Note[]> => {
  const response = await client.get<ApiSuccessResponse<NotesListResponse>>('/api/notes/trash');
  return response.data.data.notes;
};

export const restoreNoteApi = async (id: string): Promise<Note> => {
  const response = await client.post<ApiSuccessResponse<SingleNoteResponse>>(
    `/api/notes/${id}/restore`,
  );
  return response.data.data.note;
};

export const permanentDeleteNoteApi = async (id: string): Promise<void> => {
  await client.delete(`/api/notes/${id}/permanent`);
};
