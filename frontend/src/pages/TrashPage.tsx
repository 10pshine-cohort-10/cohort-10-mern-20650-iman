import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  getTrashNotesApi,
  permanentDeleteNoteApi,
  restoreNoteApi,
} from '../api/notesApi';
import { ApiError } from '../types/api';
import type { Note } from '../types/note';
import { sanitizeHtml } from '../utils/sanitize';

const RETENTION_DAYS = 30;
const MS_PER_DAY = 1000 * 60 * 60 * 24;

const getTrashRetentionText = (deletedAt: string | null): string => {
  if (!deletedAt) {
    return `Removed in ${RETENTION_DAYS} days`;
  }

  const deletedTime = new Date(deletedAt).getTime();
  if (Number.isNaN(deletedTime)) {
    return `Removed in ${RETENTION_DAYS} days`;
  }

  const elapsedDays = Math.max(0, Math.floor((Date.now() - deletedTime) / MS_PER_DAY));
  const remainingDays = Math.max(0, RETENTION_DAYS - elapsedDays);

  const deletedLabel =
    elapsedDays === 0
      ? 'Deleted today'
      : `Deleted ${elapsedDays} ${elapsedDays === 1 ? 'day' : 'days'} ago`;
  const remainingLabel =
    remainingDays === 0
      ? 'scheduled for permanent removal today'
      : `removed in ${remainingDays} ${remainingDays === 1 ? 'day' : 'days'}`;

  return `${deletedLabel}, ${remainingLabel}`;
};

const TrashPage = (): React.JSX.Element => {
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pendingIds, setPendingIds] = useState<ReadonlySet<string>>(new Set());
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const loadTrash = useCallback(async (): Promise<void> => {
    try {
      const trashed = await getTrashNotesApi();
      setNotes(trashed);
      setError(null);
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Failed to load trashed notes.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    const loadInitialTrash = async (): Promise<void> => {
      try {
        const trashed = await getTrashNotesApi();
        if (active) {
          setNotes(trashed);
          setError(null);
        }
      } catch (err: unknown) {
        if (active) {
          setError(err instanceof ApiError ? err.message : 'Failed to load trashed notes.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void loadInitialTrash();

    return () => {
      active = false;
    };
  }, []);

  const handleRetry = (): void => {
    setLoading(true);
    setError(null);
    void loadTrash();
  };

  const handleRestore = async (note: Note): Promise<void> => {
    if (pendingIds.has(note.id)) return;
    setPendingIds((prev) => new Set(prev).add(note.id));
    setError(null);
    try {
      await restoreNoteApi(note);
      setNotes((prev) => prev.filter((item) => item.id !== note.id));
      setStatusMessage(`Restored "${note.title}" back to your dashboard.`);
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Could not restore note.');
    } finally {
      setPendingIds((prev) => {
        const next = new Set(prev);
        next.delete(note.id);
        return next;
      });
    }
  };

  const handlePermanentDelete = async (note: Note): Promise<void> => {
    if (pendingIds.has(note.id)) return;
    setPendingIds((prev) => new Set(prev).add(note.id));
    setError(null);
    try {
      await permanentDeleteNoteApi(note);
      setNotes((prev) => prev.filter((item) => item.id !== note.id));
      setConfirmDeleteId(null);
      setStatusMessage(`Permanently deleted "${note.title}".`);
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Could not permanently delete note.');
    } finally {
      setPendingIds((prev) => {
        const next = new Set(prev);
        next.delete(note.id);
        return next;
      });
    }
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100">
            Trash
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Deleted notes stay here for {RETENTION_DAYS} days before automatic permanent removal.
          </p>
        </div>
        <Link
          to="/"
          className="inline-flex items-center justify-center rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-100 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
        >
          ← Back to Dashboard
        </Link>
      </div>

      {statusMessage && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
        >
          <span>{statusMessage}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="cursor-pointer text-xs font-medium underline"
          >
            Dismiss
          </button>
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
        <div className="space-y-3" aria-busy="true">
          {[1, 2].map((item) => (
            <div
              key={item}
              className="h-28 animate-pulse rounded-xl border border-gray-200 bg-gray-100 dark:border-gray-800 dark:bg-gray-900"
            />
          ))}
        </div>
      ) : notes.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-gray-300 bg-gray-50/70 px-6 py-16 text-center dark:border-gray-800 dark:bg-gray-900/40">
          <span className="text-4xl" aria-hidden="true">
            🗑️
          </span>
          <h2 className="mt-4 text-lg font-semibold text-gray-900 dark:text-gray-100">
            Trash is empty
          </h2>
          <p className="mt-1.5 max-w-sm text-sm text-gray-500 dark:text-gray-400">
            Notes you delete from your dashboard will appear here so you can restore them if needed.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {notes.map((note) => {
            const safeHtml = sanitizeHtml(note.content || '');
            const isBusy = pendingIds.has(note.id);
            const isConfirming = confirmDeleteId === note.id;

            return (
              <article
                key={note.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-gray-200 bg-white p-5 shadow-xs dark:border-gray-800 dark:bg-gray-900 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-base font-semibold text-gray-900 dark:text-gray-100">
                    {note.title}
                  </h2>
                  <p className="mt-1 text-xs font-medium text-amber-700 dark:text-amber-400">
                    {getTrashRetentionText(note.deletedAt)}
                  </p>
                  {safeHtml && (
                    <div
                      className="mt-2 line-clamp-2 text-sm text-gray-500 dark:text-gray-400"
                      dangerouslySetInnerHTML={{ __html: safeHtml }}
                    />
                  )}
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleRestore(note)}
                    className="cursor-pointer rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
                  >
                    {isBusy ? 'Working...' : 'Restore'}
                  </button>

                  {isConfirming ? (
                    <div className="flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 dark:border-red-900/60 dark:bg-red-950/40">
                      <span className="text-xs font-medium text-red-700 dark:text-red-300">
                        Delete forever?
                      </span>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handlePermanentDelete(note)}
                        className="cursor-pointer rounded bg-red-600 px-2 py-1 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteId(null)}
                        className="cursor-pointer px-1.5 py-1 text-xs font-medium text-gray-600 hover:text-gray-900 dark:text-gray-300"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setConfirmDeleteId(note.id)}
                      className="cursor-pointer rounded-lg border border-red-300 px-3.5 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50 dark:border-red-900/70 dark:text-red-400 dark:hover:bg-red-950/40"
                    >
                      Delete Forever
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};

export default TrashPage;
