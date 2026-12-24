import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  getNotesApi,
  restoreNoteApi,
  softDeleteNoteApi,
  updateNoteApi,
} from '../api/notesApi';
import alertIcon from '../assets/figma/alert-icon.svg';
import checkToastIcon from '../assets/figma/check-toast.svg';
import closeToastIcon from '../assets/figma/close-toast.svg';
import noteLabelDark from '../assets/figma/note-label-dark.svg';
import noteLabelLight from '../assets/figma/note-label-light.svg';
import plusDarkIcon from '../assets/figma/plus-icon.svg';
import plusLightIcon from '../assets/figma/plus-light.svg';
import NoteList from '../components/NoteList';
import { useTheme } from '../hooks/useTheme';
import { ApiError } from '../types/api';
import type { Note } from '../types/note';

interface TrashToast {
  noteId: string;
  title: string;
}

const DashboardPage = (): React.JSX.Element => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [toast, setToast] = useState<TrashToast | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [pinnedOnly, setPinnedOnly] = useState(false);

  const loadNotes = useCallback(async (): Promise<void> => {
    try {
      const fetched = await getNotesApi({
        search: searchQuery.trim() || undefined,
        pinned: pinnedOnly ? true : undefined,
      });
      setNotes(fetched);
      setError(null);
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Failed to load your notes.');
    } finally {
      setLoading(false);
    }
  }, [searchQuery, pinnedOnly]);

  useEffect(() => {
    let active = true;

    const loadInitialNotes = async (): Promise<void> => {
      try {
        const fetched = await getNotesApi({
          search: searchQuery.trim() || undefined,
          pinned: pinnedOnly ? true : undefined,
        });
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
  }, [searchQuery, pinnedOnly]);

  const handleRetry = (): void => {
    setLoading(true);
    setError(null);
    void loadNotes();
  };

  const handleMoveToTrash = async (note: Note): Promise<void> => {
    setDeletingId(note.id);
    setError(null);
    try {
      await softDeleteNoteApi(note.id);
      setNotes((prev) => prev.filter((item) => item.id !== note.id));
      setToast({ noteId: note.id, title: note.title });
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Could not move note to trash.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleTogglePin = async (note: Note): Promise<void> => {
    setError(null);
    try {
      await updateNoteApi(note.id, { pinned: !note.pinned });
      await loadNotes();
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Could not update pin state.');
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
    <section className="flex flex-col">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end sm:gap-5">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-[7px]">
            <img
              src={isDark ? noteLabelDark : noteLabelLight}
              alt=""
              width={15}
              height={15}
              className="block h-[15px] w-[15px]"
            />
            <span className="text-[11px] font-semibold leading-[16px] tracking-[1.1px] text-[#805626] dark:text-[#d6b886]">
              PERSONAL WORKSPACE
            </span>
          </div>
          <h1 className="font-display text-[43px] font-normal leading-[49px] tracking-[-0.7px] text-[#2c241b] sm:text-[59px] sm:leading-[66px] dark:text-[#f0e8db]">
            My Notes
          </h1>
          <p className="text-[14px] leading-[22px] text-[#5e5144] dark:text-[#c3b9a8]">
            {loading
              ? 'Loading your workspace...'
              : `${notes.length} active ${notes.length === 1 ? 'note' : 'notes'}`}
          </p>
        </div>

        <Link
          to="/notes/new"
          className="inline-flex shrink-0 items-center gap-[7px] rounded-[8px] bg-[#d9b680] px-4 py-[11px] text-[14px] font-semibold leading-[20px] text-[#2b2015] transition hover:bg-[#cca66c] dark:bg-[#d6b886] dark:text-[#241b11] dark:hover:bg-[#c8a875]"
        >
          <img
            src={isDark ? plusDarkIcon : plusLightIcon}
            alt=""
            width={18}
            height={18}
            className="block h-[18px] w-[18px]"
          />
          <span>New Note</span>
        </Link>
      </div>

      <div className="mt-6 h-px w-full bg-[#e6dcd0] sm:mt-[30px] dark:bg-[#373229]" />

      {error && (
        <div
          role="alert"
          className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[10px] bg-[#fcedea] px-4 py-3 text-[13px] text-[#8f382f] dark:bg-[#352321] dark:text-[#f1aca3]"
        >
          <div className="flex items-center gap-2">
            <img src={alertIcon} alt="" width={17} height={17} className="block h-[17px] w-[17px]" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={handleRetry}
            className="cursor-pointer rounded-[8px] border border-[#b16960]/40 bg-white/70 px-3 py-1 text-[12px] font-semibold text-[#8f382f] transition hover:bg-white dark:bg-[#22201d] dark:text-[#f1aca3]"
          >
            Retry
          </button>
        </div>
      )}

      <div className="mt-4 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h2 className="text-[15px] font-semibold leading-[23px] text-[#2c241b] dark:text-[#f0e8db]">
              All notes
            </h2>
            <span className="text-[12px] font-medium leading-[17px] text-[#6b5b4b] dark:text-[#aa9f8e]">
              Pinned first
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              aria-label="Search notes"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search notes..."
              className="h-[36px] w-48 rounded-[8px] border border-[#d9ccbb] bg-[#fffcf7] px-3 text-[13px] text-[#2c241b] placeholder-[#8c7d6b] focus:border-[#805626] focus:outline-none sm:w-60 dark:border-[#413a30] dark:bg-[#191816] dark:text-[#f0e8db] dark:placeholder-[#aa9f8e] dark:focus:border-[#d6b886]"
            />
            <button
              type="button"
              aria-pressed={pinnedOnly}
              onClick={() => setPinnedOnly((prev) => !prev)}
              className={[
                'h-[36px] cursor-pointer rounded-[8px] border px-3 text-[12px] font-semibold transition',
                pinnedOnly
                  ? 'border-[#805626] bg-[#f1e4d3] text-[#805626] dark:border-[#d6b886] dark:bg-[#352b20] dark:text-[#d6b886]'
                  : 'border-[#d9ccbb] bg-[#fffcf7] text-[#5e5144] hover:bg-[#f1ebe1] dark:border-[#413a30] dark:bg-[#191816] dark:text-[#c3b9a8] dark:hover:bg-[#2a2620]',
              ].join(' ')}
            >
              Pinned only
            </button>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3" aria-busy="true">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-[214px] animate-pulse rounded-[13px] border border-[#d9ccbb] bg-[#f1ebe1] dark:border-[#413a30] dark:bg-[#22201d]"
              />
            ))}
          </div>
        ) : notes.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-[13px] border border-dashed border-[#d9ccbb] bg-[#fffdf9] px-6 py-16 text-center dark:border-[#413a30] dark:bg-[#22201d]">
            <img
              src={isDark ? noteLabelDark : noteLabelLight}
              alt=""
              width={28}
              height={28}
              className="block h-7 w-7 opacity-80"
            />
            <h3 className="font-display mt-4 text-[26px] font-normal text-[#2c241b] dark:text-[#f0e8db]">
              No notes yet
            </h3>
            <p className="mt-1.5 max-w-sm text-[13px] leading-[19px] text-[#5e5144] dark:text-[#c3b9a8]">
              Start with a daily jot. Make it feel as easy as opening a paper notebook.
            </p>
            <Link
              to="/notes/new"
              className="mt-5 inline-flex items-center gap-[7px] rounded-[8px] bg-[#d9b680] px-4 py-2.5 text-[13px] font-semibold text-[#2b2015] transition hover:bg-[#cca66c] dark:bg-[#d6b886] dark:text-[#241b11]"
            >
              <img
                src={isDark ? plusDarkIcon : plusLightIcon}
                alt=""
                width={16}
                height={16}
                className="block h-4 w-4"
              />
              <span>Create your first note</span>
            </Link>
          </div>
        ) : (
          <NoteList
            notes={notes}
            deletingId={deletingId}
            onDelete={handleMoveToTrash}
            onTogglePin={(note) => void handleTogglePin(note)}
          />
        )}
      </div>

      {toast && (
        <div
          role="status"
          className="fixed right-5 bottom-6 z-50 flex items-center gap-3.5 rounded-[12px] border border-[#d9ccbb] bg-[#fffdf9] px-4 py-3 shadow-[0px_12px_32px_rgba(9,8,6,0.16)] sm:right-[60px] sm:bottom-[34px] dark:border-[#695948] dark:bg-[#22201d]"
        >
          <span className="flex items-center justify-center rounded-[20px] bg-[#e6efe0] p-1.5 dark:bg-[#2b3325]">
            <img src={checkToastIcon} alt="" width={16} height={16} className="block h-4 w-4" />
          </span>
          <div className="flex flex-col gap-px">
            <p className="text-[14px] font-semibold leading-[20px] text-[#2c241b] dark:text-[#f0e8db]">
              Note moved to Trash
            </p>
            <p className="text-[12px] leading-[17px] text-[#5e5144] dark:text-[#c3b9a8]">
              You can restore it from Trash.
            </p>
          </div>
          <button
            type="button"
            disabled={restoring}
            onClick={handleUndoTrash}
            className="cursor-pointer rounded-[8px] px-2.5 py-2 text-[13px] font-semibold leading-[19px] text-[#805626] transition hover:bg-[#f1e4d3] disabled:opacity-50 dark:text-[#d6b886] dark:hover:bg-[#352b20]"
          >
            {restoring ? 'Undoing...' : 'Undo'}
          </button>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setToast(null)}
            className="cursor-pointer rounded-[8px] p-1 opacity-75 transition hover:opacity-100"
          >
            <img
              src={closeToastIcon}
              alt=""
              width={16}
              height={16}
              className="block h-4 w-4 invert dark:invert-0"
            />
          </button>
        </div>
      )}
    </section>
  );
};

export default DashboardPage;
