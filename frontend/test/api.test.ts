import client from '../src/api/client';
import { getMeApi, loginApi, logoutApi, signupApi } from '../src/api/authApi';
import {
  createNoteApi,
  getNoteByIdApi,
  getNotesApi,
  getTrashNotesApi,
  permanentDeleteNoteApi,
  restoreNoteApi,
  softDeleteNoteApi,
  updateNoteApi,
} from '../src/api/notesApi';
import { formatRelativeDate, sanitizeHtml } from '../src/utils/sanitize';

const mockedClient = client as unknown as {
  get: jest.Mock;
  post: jest.Mock;
  put: jest.Mock;
  delete: jest.Mock;
};

describe('Frontend API & Sanitize utilities', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('sanitize utilities', () => {
    it('strips unsafe script tags and event handlers from HTML', () => {
      const dirty = '<p>Hello</p><script>alert("xss")</script><img src=x onerror="alert(1)" />';
      const clean = sanitizeHtml(dirty);
      expect(clean).toContain('<p>Hello</p>');
      expect(clean).not.toContain('<script>');
      expect(clean).not.toContain('onerror');
    });

    it('formats valid ISO dates and returns empty string for invalid dates', () => {
      expect(formatRelativeDate('invalid-date')).toBe('');
      expect(formatRelativeDate('2026-01-15T12:00:00.000Z')).not.toBe('');
    });
  });

  describe('authApi', () => {
    const sampleUser = { id: 'u1', name: 'Iman', email: 'iman@example.com' };

    it('signupApi posts payload and returns user', async () => {
      mockedClient.post.mockResolvedValueOnce({ data: { success: true, data: { user: sampleUser } } });
      const user = await signupApi({ name: 'Iman', email: 'iman@example.com', password: 'password123' });
      expect(mockedClient.post).toHaveBeenCalledWith('/api/auth/signup', {
        name: 'Iman',
        email: 'iman@example.com',
        password: 'password123',
      });
      expect(user).toEqual(sampleUser);
    });

    it('loginApi posts credentials and returns user', async () => {
      mockedClient.post.mockResolvedValueOnce({ data: { success: true, data: { user: sampleUser } } });
      const user = await loginApi({ email: 'iman@example.com', password: 'password123' });
      expect(mockedClient.post).toHaveBeenCalledWith('/api/auth/login', {
        email: 'iman@example.com',
        password: 'password123',
      });
      expect(user).toEqual(sampleUser);
    });

    it('logoutApi posts to /api/auth/logout', async () => {
      mockedClient.post.mockResolvedValueOnce({ data: { success: true } });
      await logoutApi();
      expect(mockedClient.post).toHaveBeenCalledWith('/api/auth/logout');
    });

    it('getMeApi fetches current user', async () => {
      mockedClient.get.mockResolvedValueOnce({ data: { success: true, data: { user: sampleUser } } });
      const user = await getMeApi();
      expect(mockedClient.get).toHaveBeenCalledWith('/api/users/me');
      expect(user).toEqual(sampleUser);
    });
  });

  describe('notesApi', () => {
    const sampleNote = {
      id: 'n1',
      title: 'Test Note',
      content: '<p>Body</p>',
      plainText: 'Body',
      pinned: false,
      color: 'default' as const,
      tags: ['work'],
      isShared: false,
      deletedAt: null,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    };

    it('getNotesApi forwards filter params and returns notes', async () => {
      mockedClient.get.mockResolvedValueOnce({ data: { success: true, data: { notes: [sampleNote] } } });
      const notes = await getNotesApi({ search: 'Test', pinned: false });
      expect(mockedClient.get).toHaveBeenCalledWith('/api/notes', {
        params: { search: 'Test', pinned: false },
      });
      expect(notes).toEqual([sampleNote]);
    });

    it('getNoteByIdApi, createNoteApi, and updateNoteApi return note', async () => {
      mockedClient.get.mockResolvedValueOnce({ data: { success: true, data: { note: sampleNote } } });
      expect(await getNoteByIdApi('n1')).toEqual(sampleNote);

      mockedClient.post.mockResolvedValueOnce({ data: { success: true, data: { note: sampleNote } } });
      expect(await createNoteApi({ title: 'Test Note' })).toEqual(sampleNote);

      mockedClient.put.mockResolvedValueOnce({ data: { success: true, data: { note: sampleNote } } });
      expect(await updateNoteApi('n1', { title: 'Updated' })).toEqual(sampleNote);
    });

    it('softDeleteNoteApi, getTrashNotesApi, restoreNoteApi, permanentDeleteNoteApi call expected endpoints', async () => {
      mockedClient.delete.mockResolvedValueOnce({});
      await softDeleteNoteApi('n1');
      expect(mockedClient.delete).toHaveBeenCalledWith('/api/notes/n1');

      mockedClient.get.mockResolvedValueOnce({ data: { success: true, data: { notes: [sampleNote] } } });
      expect(await getTrashNotesApi()).toEqual([sampleNote]);

      mockedClient.post.mockResolvedValueOnce({ data: { success: true, data: { note: sampleNote } } });
      expect(await restoreNoteApi('n1')).toEqual(sampleNote);

      mockedClient.delete.mockResolvedValueOnce({});
      await permanentDeleteNoteApi(sampleNote);
      expect(mockedClient.delete).toHaveBeenCalledWith('/api/notes/n1/permanent', {
        params: { deletedAt: null },
      });
    });
  });
});
