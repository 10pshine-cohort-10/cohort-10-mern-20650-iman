import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import * as notesApi from '../src/api/notesApi';
import NoteCard from '../src/components/NoteCard';
import NoteEditor from '../src/components/NoteEditor';
import NoteList from '../src/components/NoteList';
import { ThemeProvider } from '../src/context/ThemeContext';
import TrashPage from '../src/pages/TrashPage';
import { deriveAutoTitle, summarizeNoteText } from '../src/utils/noteHelpers';
import type { Note } from '../src/types/note';

jest.mock('../src/api/notesApi');
jest.mock('@tiptap/react', () => ({
  useEditor: () => ({
    getHTML: () => '<p>Rich note body</p>',
    isActive: () => false,
    can: () => ({
      chain: () => ({
        focus: () => ({
          undo: () => ({ run: () => false }),
          redo: () => ({ run: () => false }),
        }),
      }),
    }),
    chain: () => ({
      focus: () => ({
        toggleBold: () => ({ run: jest.fn() }),
        toggleItalic: () => ({ run: jest.fn() }),
        toggleStrike: () => ({ run: jest.fn() }),
        toggleHeading: () => ({ run: jest.fn() }),
        toggleBulletList: () => ({ run: jest.fn() }),
        toggleOrderedList: () => ({ run: jest.fn() }),
        toggleBlockquote: () => ({ run: jest.fn() }),
        toggleCodeBlock: () => ({ run: jest.fn() }),
        insertContent: () => ({ run: jest.fn() }),
        undo: () => ({ run: jest.fn() }),
        redo: () => ({ run: jest.fn() }),
      }),
    }),
  }),
  EditorContent: () => <div data-testid="mock-editor-content">Editor Area</div>,
}));

const mockedNotesApi = notesApi as jest.Mocked<typeof notesApi>;

const sampleNote: Note = {
  id: 'note-1',
  title: 'Sprint Plan',
  content: '<p>Finish unit tests</p>',
  plainText: 'Finish unit tests',
  pinned: true,
  color: 'default',
  tags: ['work', 'tests'],
  isShared: false,
  deletedAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
};

describe('Notes components & TrashPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders NoteCard with title, pinned badge, tags, and triggers delete callback', async () => {
    const user = userEvent.setup();
    const onDelete = jest.fn();

    render(
      <MemoryRouter>
        <ThemeProvider>
          <NoteCard note={sampleNote} onDelete={onDelete} />
        </ThemeProvider>
      </MemoryRouter>,
    );

    expect(screen.getByText('Sprint Plan')).toBeInTheDocument();
    expect(screen.getByText('Pinned')).toBeInTheDocument();
    expect(screen.getByText('#work')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Move Sprint Plan to trash' }));
    expect(onDelete).toHaveBeenCalledWith(sampleNote);
  });

  it('renders NoteList with multiple notes', () => {
    const secondNote: Note = { ...sampleNote, id: 'note-2', title: 'Groceries', pinned: false };
    render(
      <MemoryRouter>
        <ThemeProvider>
          <NoteList notes={[sampleNote, secondNote]} deletingId={null} onDelete={jest.fn()} />
        </ThemeProvider>
      </MemoryRouter>,
    );

    expect(screen.getByText('Sprint Plan')).toBeInTheDocument();
    expect(screen.getByText('Groceries')).toBeInTheDocument();
  });

  it('prompts on empty title, auto-saves with first words, summarizes, and handles voice fallback', async () => {
    const user = userEvent.setup();
    const onSubmit = jest.fn();
    const onCancel = jest.fn();

    render(
      <ThemeProvider>
        <NoteEditor onSubmit={onSubmit} onCancel={onCancel} />
      </ThemeProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Summarize' }));
    expect(screen.getByText(/Note Summary \(3 words\)/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Insert into note' }));

    await user.click(screen.getByRole('button', { name: 'Voice Note' }));
    expect(screen.getByText(/Voice dictation is not supported/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Save Note' }));
    expect(screen.getByText(/No title entered\. Continue without a title\?/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Continue without title' }));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith('Rich note body', '<p>Rich note body</p>');
    });

    expect(deriveAutoTitle('<p>One two three four five six</p>')).toBe('One two three four five');
    expect(deriveAutoTitle('')).toBe('Untitled Note');
    expect(summarizeNoteText('<p>First sentence. Second sentence. Third sentence.</p>').summary).toBe(
      'First sentence. Second sentence.',
    );
  });

  it('supports mocked SpeechRecognition voice dictation and Add title dismissal', async () => {
    const user = userEvent.setup();
    const stopSpy = jest.fn();
    const mockInstance = {
      continuous: false,
      interimResults: false,
      lang: '',
      onresult: null as
        | ((e: {
            resultIndex: number;
            results: Array<{ isFinal: boolean; 0: { transcript: string } }>;
          }) => void)
        | null,
      onerror: null as (() => void) | null,
      onend: null as (() => void) | null,
      start: jest.fn(),
      stop: stopSpy,
    };

    Object.defineProperty(window, 'SpeechRecognition', {
      configurable: true,
      writable: true,
      value: jest.fn(() => mockInstance),
    });

    render(
      <ThemeProvider>
        <NoteEditor onSubmit={jest.fn()} onCancel={jest.fn()} />
      </ThemeProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Voice Note' }));
    mockInstance.onresult?.({
      resultIndex: 0,
      results: [{ isFinal: true, 0: { transcript: 'Dictated idea' } }],
    });

    await user.click(screen.getByRole('button', { name: 'Stop Voice' }));
    expect(stopSpy).toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Save Note' }));
    await user.click(screen.getByRole('button', { name: 'Add title' }));
    expect(screen.queryByText(/Continue without a title\?/i)).not.toBeInTheDocument();

    delete (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition;
  });

  it('loads TrashPage and restores a trashed note', async () => {
    const user = userEvent.setup();
    const trashedNote: Note = {
      ...sampleNote,
      deletedAt: new Date().toISOString(),
    };
    mockedNotesApi.getTrashNotesApi.mockResolvedValueOnce([trashedNote]);
    mockedNotesApi.restoreNoteApi.mockResolvedValueOnce(sampleNote);

    render(
      <MemoryRouter>
        <ThemeProvider>
          <TrashPage />
        </ThemeProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Sprint Plan')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /restore/i }));

    await waitFor(() => {
      expect(mockedNotesApi.restoreNoteApi).toHaveBeenCalledWith('note-1');
    });
  });

  it('loads TrashPage and handles permanent delete confirmation', async () => {
    const user = userEvent.setup();
    const trashedNote: Note = {
      ...sampleNote,
      deletedAt: new Date().toISOString(),
    };
    mockedNotesApi.getTrashNotesApi.mockResolvedValueOnce([trashedNote]);
    mockedNotesApi.permanentDeleteNoteApi.mockResolvedValueOnce(undefined);

    render(
      <MemoryRouter>
        <ThemeProvider>
          <TrashPage />
        </ThemeProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Sprint Plan')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /delete forever/i }));
    await user.click(screen.getByRole('button', { name: /^confirm$/i }));

    await waitFor(() => {
      expect(mockedNotesApi.permanentDeleteNoteApi).toHaveBeenCalledWith(trashedNote);
    });
  });
});
