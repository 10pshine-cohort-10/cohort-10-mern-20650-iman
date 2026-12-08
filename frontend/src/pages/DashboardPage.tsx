import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getNotesApi, restoreNoteApi, softDeleteNoteApi } from '../api/notesApi';
import NoteList from '../components/NoteList';
import { ApiError } from '../types/api';
import type { Note } from '../types/note';

interface TrashToast {
  noteId: string;
  title: string;
}

const DashboardPage = (): React.JSX.Element => {
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [toast, setToast] = useState<TrashToast | null>(null);
  const [restoring, setRestoring] = useState(false);

  const loadNotes = useCallback(async (): Promise<void> => {
    try {
      const fetched = await getNotesApi();
      setNotes(fetched);
      setError(null);
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Failed to load your notes.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    const loadInitialNotes = async (): Promise<void> => {
      try {
        const fetched = await getNotesApi();
        if (active) {
          setNotes(fetched);
          setError(null);
        }
      } catch (err: unknown) {
        if (active) {
          setError(err instanceof ApiError ? err.message : 'Failed to load your notes.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void loadInitialNotes();

    return () => {
      active = false;
    };
  }, []);

  const handleRetry = (): void => {
    setLoading(true);
    setError(null);
    void loadNotes();
  };

  const handleMoveToTrash = async (note: Note): Promise<void> => {
    setDeletingId(note._id);
    setError(null);
    try {
      await softDeleteNoteApi(note._id);
      setNotes((prev) => prev.filter((item) => item._id !== note._id));
      setToast({ noteId: note._id, title: note.title });
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Could not move note to trash.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleUndoTrash = async (): Promise<void> => {
    if (!toast || restoring) return;
    setRestoring(true);
    setError(null);
    try {
      await restoreNoteApi(toast.noteId);
      setToast(null);
      await loadNotes();
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Could not restore note.');
    } finally {
      setRestoring(false);
    }
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100">
            My Notes
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {loading
              ? 'Loading your workspace...'
              : `${notes.length} active ${notes.length === 1 ? 'note' : 'notes'}`}
          </p>
        </div>

        <Link
          to="/notes/new"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
        >
          <span aria-hidden="true">+</span>
          <span>New Note</span>
        </Link>
      </div>

      {toast && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-900 dark:border-indigo-900/60 dark:bg-indigo-950/50 dark:text-indigo-200"
        >
          <span>
            Moved <strong>{toast.title}</strong> to Trash.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={restoring}
              onClick={handleUndoTrash}
              className="cursor-pointer rounded-md bg-indigo-600 px-3 py-1 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
            >
              {restoring ? 'Restoring...' : 'Undo'}
            </button>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => setToast(null)}
              className="cursor-pointer px-2 py-1 text-xs font-medium text-indigo-700 hover:text-indigo-900 dark:text-indigo-300 dark:hover:text-white"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={handleRetry}
            className="cursor-pointer rounded-md border border-red-300 bg-white px-3 py-1 text-xs font-semibold text-red-700 transition hover:bg-red-50 dark:border-red-800 dark:bg-gray-900 dark:text-red-300"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-44 animate-pulse rounded-xl border border-gray-200 bg-gray-100 dark:border-gray-800 dark:bg-gray-900"
            />
          ))}
        </div>
      ) : notes.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-gray-300 bg-gray-50/70 px-6 py-16 text-center dark:border-gray-800 dark:bg-gray-900/40">
          <span className="text-4xl" aria-hidden="true">
            📝
          </span>
          <h2 className="mt-4 text-lg font-semibold text-gray-900 dark:text-gray-100">
            No notes yet
          </h2>
          <p className="mt-1.5 max-w-sm text-sm text-gray-500 dark:text-gray-400">
            Capture ideas, meeting notes, and tasks with rich text formatting.
          </p>
          <Link
            to="/notes/new"
            className="mt-5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
          >
            Create your first note
          </Link>
        </div>
      ) : (
        <NoteList notes={notes} deletingId={deletingId} onDelete={handleMoveToTrash} />
      )}
    </section>
  );
};

export default DashboardPage;
