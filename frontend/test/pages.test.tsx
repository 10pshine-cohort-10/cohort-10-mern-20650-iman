import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import * as authApi from '../src/api/authApi';
import * as notesApi from '../src/api/notesApi';
import { AuthContext } from '../src/context/authContextDef';
import { ThemeProvider } from '../src/context/ThemeContext';
import DashboardPage from '../src/pages/DashboardPage';
import NewNotePage from '../src/pages/NewNotePage';
import NoteDetailPage from '../src/pages/NoteDetailPage';
import NotFoundPage from '../src/pages/NotFoundPage';
import ProfilePage from '../src/pages/ProfilePage';
import SharedNotePage from '../src/pages/SharedNotePage';
import { ApiError } from '../src/types/api';
import type { Note } from '../src/types/note';

jest.mock('../src/api/notesApi');
jest.mock('../src/api/authApi');
jest.mock('@tiptap/react', () => ({
  useEditor: () => ({
    getHTML: () => '<p>Saved body</p>',
    isActive: () => false,
    can: () => ({
      chain: () => ({
        focus: () => ({
          undo: () => ({ run: () => true }),
          redo: () => ({ run: () => true }),
        }),
      }),
    }),
    chain: () => ({
      focus: () => ({
        toggleBold: () => ({ run: jest.fn() }),
        toggleItalic: () => ({ run: jest.fn() }),
        toggleHeading: () => ({ run: jest.fn() }),
        toggleBulletList: () => ({ run: jest.fn() }),
        toggleOrderedList: () => ({ run: jest.fn() }),
        toggleBlockquote: () => ({ run: jest.fn() }),
        toggleCodeBlock: () => ({ run: jest.fn() }),
        undo: () => ({ run: jest.fn() }),
        redo: () => ({ run: jest.fn() }),
      }),
    }),
  }),
  EditorContent: () => <div data-testid="mock-editor-content" />,
}));

const mockedNotesApi = notesApi as jest.Mocked<typeof notesApi>;
const mockedAuthApi = authApi as jest.Mocked<typeof authApi>;

const sampleNote: Note = {
  id: 'n1',
  title: 'Architecture Notes',
  content: '<p>Details</p>',
  plainText: 'Details',
  pinned: false,
  color: 'default',
  tags: ['dev'],
  isShared: false,
  deletedAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
};

const sampleUser = {
  id: 'u1',
  name: 'Iman',
  email: 'iman@example.com',
  createdAt: '2026-01-01T00:00:00.000Z',
};

describe('Application Pages', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('DashboardPage loads notes, handles error + retry, and supports trash + undo', async () => {
    const user = userEvent.setup();
    mockedNotesApi.getNotesApi
      .mockRejectedValueOnce(new ApiError('SERVER_ERROR', 'Failed to fetch notes', 500))
      .mockResolvedValueOnce([sampleNote])
      .mockResolvedValueOnce([sampleNote]);
    mockedNotesApi.softDeleteNoteApi.mockResolvedValueOnce(undefined);
    mockedNotesApi.restoreNoteApi.mockResolvedValueOnce(sampleNote);

    render(
      <MemoryRouter>
        <ThemeProvider>
          <DashboardPage />
        </ThemeProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Failed to fetch notes')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /retry/i }));
    await waitFor(() => {
      expect(screen.getByText('Architecture Notes')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Move Architecture Notes to trash' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /undo/i })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /undo/i }));
    await waitFor(() => {
      expect(mockedNotesApi.restoreNoteApi).toHaveBeenCalledWith('n1');
      expect(screen.getByText('Architecture Notes')).toBeInTheDocument();
    });

    mockedNotesApi.getNotesApi.mockResolvedValue([sampleNote]);
    mockedNotesApi.updateNoteApi.mockResolvedValueOnce({ ...sampleNote, pinned: true });
    await user.type(screen.getByLabelText('Search notes'), 'Arch');
    await user.click(screen.getByRole('button', { name: 'Pinned only' }));
    await user.click(screen.getByRole('button', { name: 'Pin Architecture Notes' }));
    await waitFor(() => {
      expect(mockedNotesApi.updateNoteApi).toHaveBeenCalledWith('n1', { pinned: true });
    });
  });

  it('NewNotePage creates a note and navigates back to dashboard, or displays API error', async () => {
    const user = userEvent.setup();
    mockedNotesApi.createNoteApi
      .mockRejectedValueOnce(new ApiError('BAD_REQUEST', 'Creation failed', 400))
      .mockResolvedValueOnce(sampleNote);

    render(
      <MemoryRouter initialEntries={['/notes/new']}>
        <ThemeProvider>
          <Routes>
            <Route path="/notes/new" element={<NewNotePage />} />
            <Route path="/" element={<div>Dashboard Home</div>} />
          </Routes>
        </ThemeProvider>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText('Title'), 'New Idea');
    await user.click(screen.getByRole('button', { name: 'Create Note' }));

    await waitFor(() => {
      expect(screen.getByText('Creation failed')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Create Note' }));
    await waitFor(() => {
      expect(screen.getByText('Dashboard Home')).toBeInTheDocument();
    });
  });

  it('NoteDetailPage loads note, saves updates, and renders error view on missing note', async () => {
    const user = userEvent.setup();
    mockedNotesApi.getNoteByIdApi
      .mockResolvedValueOnce(sampleNote)
      .mockRejectedValueOnce(new ApiError('NOTE_NOT_FOUND', 'Note not found', 404));
    mockedNotesApi.updateNoteApi.mockResolvedValueOnce({ ...sampleNote, title: 'Updated Title' });

    const { unmount } = render(
      <MemoryRouter initialEntries={['/notes/n1']}>
        <ThemeProvider>
          <Routes>
            <Route path="/notes/:id" element={<NoteDetailPage />} />
            <Route path="/" element={<div>Dashboard Home</div>} />
          </Routes>
        </ThemeProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByDisplayValue('Architecture Notes')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /save/i }));
    await waitFor(() => {
      expect(mockedNotesApi.updateNoteApi).toHaveBeenCalledWith('n1', {
        title: 'Architecture Notes',
        content: '<p>Saved body</p>',
        tags: ['dev'],
        voiceNote: null,
      });
      expect(screen.getByText('Dashboard Home')).toBeInTheDocument();
    });

    unmount();

    render(
      <MemoryRouter initialEntries={['/notes/missing']}>
        <ThemeProvider>
          <Routes>
            <Route path="/notes/:id" element={<NoteDetailPage />} />
          </Routes>
        </ThemeProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Note not found')).toBeInTheDocument();
    });
  });

  it('ProfilePage displays account info and stats and logs out', async () => {
    const user = userEvent.setup();
    const logoutMock = jest.fn().mockResolvedValueOnce(undefined);
    mockedAuthApi.getMeApi.mockResolvedValueOnce(sampleUser);
    mockedNotesApi.getNotesApi.mockResolvedValueOnce([sampleNote]);
    mockedNotesApi.getTrashNotesApi.mockResolvedValueOnce([]);

    render(
      <MemoryRouter initialEntries={['/profile']}>
        <ThemeProvider>
          <AuthContext.Provider
            value={{
              user: sampleUser,
              loading: false,
              login: jest.fn(),
              signup: jest.fn(),
              logout: logoutMock,
              refreshUser: jest.fn(),
            }}
          >
            <Routes>
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/login" element={<div>Login Screen</div>} />
            </Routes>
          </AuthContext.Provider>
        </ThemeProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('iman@example.com')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /logout/i }));
    await waitFor(() => {
      expect(logoutMock).toHaveBeenCalled();
      expect(screen.getByText('Login Screen')).toBeInTheDocument();
    });
  });

  it('renders SharedNotePage and NotFoundPage', () => {
    render(
      <MemoryRouter initialEntries={['/s/abc-token']}>
        <ThemeProvider>
          <Routes>
            <Route path="/s/:token" element={<SharedNotePage />} />
          </Routes>
        </ThemeProvider>
      </MemoryRouter>,
    );
    expect(screen.getByText(/Token: abc-token/)).toBeInTheDocument();

    render(
      <MemoryRouter>
        <NotFoundPage />
      </MemoryRouter>,
    );
    expect(screen.getByText('404')).toBeInTheDocument();
  });
});
