import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  getTrashNotesApi,
  permanentDeleteNoteApi,
  restoreNoteApi,
} from '../api/notesApi';
import alertIcon from '../assets/figma/alert-icon.svg';
import checkToastIcon from '../assets/figma/check-toast.svg';
import closeToastIcon from '../assets/figma/close-toast.svg';
import trashDarkIcon from '../assets/figma/trash-dark.svg';
import trashLightIcon from '../assets/figma/trash-light.svg';
import { useTheme } from '../hooks/useTheme';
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

// A note trashed again is a new entry and needs its own confirmation
const trashKey = (note: Note): string => `${note.id}:${note.deletedAt}`;

const TrashPage = (): React.JSX.Element => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pendingIds, setPendingIds] = useState<ReadonlySet<string>>(new Set());
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const listVersion = useRef(0);
  const loadPending = useRef(true);

  // Only the latest load may write the list, so an older response cannot bring back a
  // note that was restored or deleted while it was out
  const loadTrash = useCallback(async (): Promise<void> => {
    const version = ++listVersion.current;
    loadPending.current = true;
    try {
      const trashed = await getTrashNotesApi();
      if (version !== listVersion.current) return;
      setNotes(trashed);
      setLoaded(true);
      setError(null);
    } catch (err: unknown) {
      if (version !== listVersion.current) return;
      setLoaded(false);
      setError(err instanceof ApiError ? err.message : 'Failed to load trashed notes.');
    }
    loadPending.current = false;
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadTrash();
  }, [loadTrash]);

  const handleRetry = (): void => {
    setLoading(true);
    setError(null);
    setActionError(null);
    void loadTrash();
  };

  const handleRestore = async (note: Note): Promise<void> => {
    if (pendingIds.has(note.id)) return;
    setPendingIds((prev) => new Set(prev).add(note.id));
    setActionError(null);
    try {
      await restoreNoteApi(note);
      if (loadPending.current) void loadTrash();
      // A newer trash entry for the same note (another deletedAt) stays listed
      setNotes((prev) =>
        prev.filter((item) => !(item.id === note.id && item.deletedAt === note.deletedAt)),
      );
      setStatusMessage(`Restored "${note.title}" back to your dashboard.`);
    } catch (err: unknown) {
      setActionError(err instanceof ApiError ? err.message : 'Could not restore note.');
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
    setActionError(null);
    try {
      await permanentDeleteNoteApi(note);
      if (loadPending.current) void loadTrash();
      setNotes((prev) => prev.filter((item) => item.id !== note.id));
      setConfirmDeleteKey((current) => (current === trashKey(note) ? null : current));
      setStatusMessage(`Permanently deleted "${note.title}".`);
    } catch (err: unknown) {
      setActionError(err instanceof ApiError ? err.message : 'Could not permanently delete note.');
    } finally {
      setPendingIds((prev) => {
        const next = new Set(prev);
        next.delete(note.id);
        return next;
      });
    }
  };

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-[7px]">
            <img
              src={isDark ? trashDarkIcon : trashLightIcon}
              alt=""
              width={15}
              height={15}
              className="block h-[15px] w-[15px]"
            />
            <span className="text-[11px] font-semibold leading-[16px] tracking-[1.1px] text-[#805626] dark:text-[#d6b886]">
              RECENTLY DELETED
            </span>
          </div>
          <h1 className="font-display text-[43px] font-normal leading-[49px] tracking-[-0.7px] text-[#2c241b] sm:text-[52px] sm:leading-[58px] dark:text-[#f0e8db]">
            Trash
          </h1>
          <p className="text-[14px] leading-[22px] text-[#5e5144] dark:text-[#c3b9a8]">
            Deleted notes stay here for {RETENTION_DAYS} days before automatic permanent removal.
          </p>
        </div>

        <Link
          to="/"
          className="inline-flex shrink-0 items-center justify-center rounded-[8px] border border-[#d9ccbb] px-4 py-2 text-[13px] font-semibold text-[#5e5144] transition hover:bg-[#f1ebe1] dark:border-[#413a30] dark:text-[#c3b9a8] dark:hover:bg-[#2a2620]"
        >
          ← Back to Dashboard
        </Link>
      </div>

      <div className="h-px w-full bg-[#e6dcd0] dark:bg-[#373229]" />

      {statusMessage && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-[12px] border border-[#d9ccbb] bg-[#fffdf9] px-4 py-3 text-[13px] text-[#2c241b] dark:border-[#695948] dark:bg-[#22201d] dark:text-[#f0e8db]"
        >
          <div className="flex items-center gap-2.5">
            <span className="flex items-center justify-center rounded-[20px] bg-[#e6efe0] p-1.5 dark:bg-[#2b3325]">
              <img src={checkToastIcon} alt="" width={15} height={15} className="block h-[15px] w-[15px]" />
            </span>
            <span>{statusMessage}</span>
          </div>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setStatusMessage(null)}
            className="cursor-pointer p-1 opacity-75 hover:opacity-100"
          >
            <img
              src={closeToastIcon}
              alt=""
              width={15}
              height={15}
              className="block h-[15px] w-[15px] invert dark:invert-0"
            />
          </button>
        </div>
      )}

      {(actionError || error) && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] bg-[#fcedea] px-4 py-3 text-[13px] text-[#8f382f] dark:bg-[#352321] dark:text-[#f1aca3]"
        >
          <div className="flex items-center gap-2">
            <img src={alertIcon} alt="" width={17} height={17} className="block h-[17px] w-[17px]" />
            <span>{actionError || error}</span>
          </div>
          <button
            type="button"
            onClick={handleRetry}
            className="cursor-pointer rounded-[8px] border border-[#b16960]/40 bg-white/70 px-3 py-1 text-[12px] font-semibold text-[#8f382f] dark:bg-[#22201d] dark:text-[#f1aca3]"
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
              className="h-28 animate-pulse rounded-[13px] border border-[#d9ccbb] bg-[#f1ebe1] dark:border-[#413a30] dark:bg-[#22201d]"
            />
          ))}
        </div>
      ) : notes.length === 0 && !loaded ? null : notes.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-[13px] border border-dashed border-[#d9ccbb] bg-[#fffdf9] px-6 py-16 text-center dark:border-[#413a30] dark:bg-[#22201d]">
          <img
            src={isDark ? trashDarkIcon : trashLightIcon}
            alt=""
            width={28}
            height={28}
            className="block h-7 w-7 opacity-80"
          />
          <h2 className="font-display mt-4 text-[26px] font-normal text-[#2c241b] dark:text-[#f0e8db]">
            Trash is empty
          </h2>
          <p className="mt-1.5 max-w-sm text-[13px] leading-[19px] text-[#5e5144] dark:text-[#c3b9a8]">
            Notes you delete from your dashboard will appear here so you can restore them if needed.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {notes.map((note) => {
            const safeHtml = sanitizeHtml(note.content || '');
            const isBusy = pendingIds.has(note.id);
            const isConfirming = confirmDeleteKey === trashKey(note);

            return (
              <article
                key={note.id}
                className="flex flex-col justify-between gap-4 rounded-[13px] border border-[#d9ccbb] bg-[#fffdf9] p-[18px] sm:flex-row sm:items-center dark:border-[#413a30] dark:bg-[#22201d]"
              >
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-[16px] font-semibold leading-[23px] text-[#2c241b] dark:text-[#f0e8db]">
                    {note.title}
                  </h2>
                  <p className="mt-1 inline-block rounded-[6px] bg-[#f1e4d3] px-2 py-0.5 text-[11px] font-semibold text-[#805626] dark:bg-[#352b20] dark:text-[#d6b886]">
                    {getTrashRetentionText(note.deletedAt)}
                  </p>
                  {safeHtml && (
                    <div
                      className="mt-2 line-clamp-2 text-[13px] leading-[19px] text-[#5e5144] dark:text-[#c3b9a8]"
                      dangerouslySetInnerHTML={{ __html: safeHtml }}
                    />
                  )}
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleRestore(note)}
                    className="cursor-pointer rounded-[8px] bg-[#d9b680] px-3.5 py-2 text-[12px] font-semibold text-[#2b2015] transition hover:bg-[#cca66c] disabled:opacity-50 dark:bg-[#d6b886] dark:text-[#241b11]"
                  >
                    {isBusy ? 'Working...' : 'Restore'}
                  </button>

                  {isConfirming ? (
                    <div className="flex items-center gap-1.5 rounded-[8px] border border-[#b16960]/50 bg-[#fcedea] px-2.5 py-1 dark:bg-[#352321]">
                      <span className="text-[12px] font-medium text-[#8f382f] dark:text-[#f1aca3]">
                        Delete forever?
                      </span>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handlePermanentDelete(note)}
                        className="cursor-pointer rounded-[6px] bg-[#b16960] px-2.5 py-1 text-[12px] font-semibold text-white hover:opacity-90 disabled:opacity-50"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteKey(null)}
                        className="cursor-pointer px-1.5 py-1 text-[12px] font-medium text-[#5e5144] hover:text-[#2c241b] dark:text-[#c3b9a8] dark:hover:text-[#f0e8db]"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setConfirmDeleteKey(trashKey(note))}
                      className="cursor-pointer rounded-[8px] border border-[#b16960]/50 px-3.5 py-2 text-[12px] font-semibold text-[#8f382f] transition hover:bg-[#fcedea] disabled:opacity-50 dark:text-[#f1aca3] dark:hover:bg-[#352321]"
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
