import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { getNotesApi, restoreNoteApi, softDeleteNoteApi } from '../api/notesApi';
import NoteList from '../components/NoteList';
import { ApiError } from '../types/api';
import type { Note } from '../types/note';

// Same order as the API: pinned first, then most recently updated
const byPinnedThenUpdated = (a: Note, b: Note): number =>
  Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt);

const DashboardPage = (): React.JSX.Element => {
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pendingIds, setPendingIds] = useState<ReadonlySet<string>>(new Set());
  const [toast, setToast] = useState<Note | null>(null);
  const [restoring, setRestoring] = useState(false);
  // Bumped by every load and every trash, so a list request sent earlier cannot bring
  // back a note that was just moved to trash
  const listVersion = useRef(0);
  // A list request is on its way and nothing has settled the loading state yet
  const loadPending = useRef(true);

  const loadNotes = useCallback(async (): Promise<void> => {
    const version = ++listVersion.current;
    loadPending.current = true;
    try {
      const fetched = await getNotesApi();
      if (version !== listVersion.current) return;
      setNotes(fetched);
      setError(null);
    } catch (err: unknown) {
      if (version !== listVersion.current) return;
      setError(err instanceof ApiError ? err.message : 'Failed to load your notes.');
    }
    loadPending.current = false;
    setLoading(false);
  }, []);

  useEffect(() => {
    const version = ++listVersion.current;

    const loadInitialNotes = async (): Promise<void> => {
      try {
        const fetched = await getNotesApi();
        if (version !== listVersion.current) return;
        setNotes(fetched);
        setError(null);
      } catch (err: unknown) {
        if (version !== listVersion.current) return;
        setError(err instanceof ApiError ? err.message : 'Failed to load your notes.');
      }
      loadPending.current = false;
      setLoading(false);
    };

    void loadInitialNotes();

    return () => {
      listVersion.current += 1;
    };
  }, []);

  const handleRetry = (): void => {
    setLoading(true);
    setError(null);
    void loadNotes();
  };

  const handleMoveToTrash = async (note: Note): Promise<void> => {
    if (pendingIds.has(note.id)) return;
    setPendingIds((prev) => new Set(prev).add(note.id));
    setError(null);
    const sentVersion = listVersion.current;
    try {
      const trashed = await softDeleteNoteApi(note);
      // The list was loaded or changed while this request was out, so it may already show a
      // later state of the note (or still be loading): fetch again instead of trusting it
      if (loadPending.current || listVersion.current !== sentVersion) void loadNotes();
      else listVersion.current += 1;
      setNotes((prev) => prev.filter((item) => item.id !== note.id));
      setToast(trashed);
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Could not move note to trash.');
    } finally {
      setPendingIds((prev) => {
        const next = new Set(prev);
        next.delete(note.id);
        return next;
      });
    }
  };

  const handleUndoTrash = async (): Promise<void> => {
    const trashed = toast;
    if (!trashed || restoring) return;
    setRestoring(true);
    setError(null);
    try {
      const restored = await restoreNoteApi(trashed);
      setNotes((prev) =>
        [restored, ...prev.filter((item) => item.id !== restored.id)].sort(byPinnedThenUpdated),
      );
      // Another note may have been trashed meanwhile; keep its Undo available
      setToast((current) => (current === trashed ? null : current));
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
        <NoteList notes={notes} pendingIds={pendingIds} onDelete={handleMoveToTrash} />
      )}
    </section>
  );
};

export default DashboardPage;
