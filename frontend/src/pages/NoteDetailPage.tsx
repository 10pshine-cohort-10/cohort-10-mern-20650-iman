import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getNoteByIdApi, updateNoteApi } from '../api/notesApi';
import alertIcon from '../assets/figma/alert-icon.svg';
import noteLabelDark from '../assets/figma/note-label-dark.svg';
import noteLabelLight from '../assets/figma/note-label-light.svg';
import NoteEditor from '../components/NoteEditor';
import { useTheme } from '../hooks/useTheme';
import { ApiError } from '../types/api';
import type { Note } from '../types/note';

interface NoteDetailProps {
  id: string | undefined;
}

const NoteDetail = ({ id }: NoteDetailProps): React.JSX.Element => {
  const navigate = useNavigate();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  // Cleared when the route moves to another note, so a late save or reload changes nothing
  const mounted = useRef(true);

  // Tagged with the id it was loaded for, so a previous route's note is never shown or saved
  const [loaded, setLoaded] = useState<{
    id: string;
    note: Note | null;
    error: string | null;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  // Edits refused because the note changed elsewhere; kept until the user picks a version
  const [draft, setDraft] = useState<{ title: string; content: string } | null>(null);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (!id) {
      return;
    }

    let active = true;

    const loadNote = async (): Promise<void> => {
      try {
        const fetched = await getNoteByIdApi(id);
        if (active) setLoaded({ id, note: fetched, error: null });
      } catch (err: unknown) {
        if (active) {
          const error = err instanceof ApiError ? err.message : 'Failed to load note.';
          setLoaded({ id, note: null, error });
        }
      }
    };

    void loadNote();

    return () => {
      active = false;
    };
  }, [id]);

  const current = loaded?.id === id ? loaded : null;
  const loading = !current;
  const note = current?.note ?? null;
  const loadError = current?.error ?? null;

  const save = async (base: Note, title: string, content: string): Promise<void> => {
    setSaving(true);
    setSaveError(null);
    try {
      await updateNoteApi(base, { title, content });
      if (mounted.current) navigate('/', { replace: true });
    } catch (err: unknown) {
      if (!mounted.current) return;
      if (err instanceof ApiError && err.code === 'NOTE_CHANGED') setDraft({ title, content });
      setSaveError(err instanceof ApiError ? err.message : 'Failed to save changes.');
      setSaving(false);
    }
  };

  const handleUpdate = (title: string, content: string): Promise<void> =>
    note ? save(note, title, content) : Promise.resolve();

  // Shows the latest saved version in the editor and drops the refused edits
  const handleLoadLatest = async (): Promise<void> => {
    if (!note || saving) return;
    setSaving(true);
    try {
      const latest = await getNoteByIdApi(note.id);
      if (!mounted.current) return;
      setLoaded({ id: note.id, note: latest, error: null });
      setDraft(null);
      setSaveError(null);
    } catch (err: unknown) {
      if (mounted.current) {
        setSaveError(err instanceof ApiError ? err.message : 'Failed to load the latest version.');
      }
    } finally {
      if (mounted.current) setSaving(false);
    }
  };

  // Replaces the latest saved version with the refused edits, as the user chose to.
  // The editor stays locked during a conflict, so the draft is exactly what the user sees.
  const handleKeepMine = async (): Promise<void> => {
    if (!note || !draft || saving) return;
    setSaving(true);
    try {
      const latest = await getNoteByIdApi(note.id);
      if (mounted.current) await save(latest, draft.title, draft.content);
    } catch (err: unknown) {
      if (mounted.current) {
        setSaveError(err instanceof ApiError ? err.message : 'Failed to load the latest version.');
        setSaving(false);
      }
    }
  };

  if (!id) {
    return (
      <section className="mx-auto max-w-3xl py-12 text-center">
        <p className="text-[14px] text-[#8f382f] dark:text-[#f1aca3]">Invalid note ID.</p>
        <Link
          to="/"
          className="mt-4 inline-block text-[13px] font-semibold text-[#805626] dark:text-[#d6b886]"
        >
          ← Back to Dashboard
        </Link>
      </section>
    );
  }

  if (loading) {
    return (
      <section className="mx-auto max-w-3xl space-y-4" aria-busy="true">
        <div className="h-10 w-48 animate-pulse rounded-[8px] bg-[#f1ebe1] dark:bg-[#22201d]" />
        <div className="h-12 w-full animate-pulse rounded-[8px] bg-[#f1ebe1] dark:bg-[#22201d]" />
        <div className="h-80 w-full animate-pulse rounded-[13px] bg-[#f1ebe1] dark:bg-[#22201d]" />
      </section>
    );
  }

  if (loadError || !note) {
    return (
      <section className="mx-auto max-w-lg rounded-[13px] border border-[#b16960]/50 bg-[#fcedea] p-8 text-center dark:bg-[#352321]">
        <img
          src={alertIcon}
          alt=""
          width={24}
          height={24}
          className="mx-auto block h-6 w-6"
        />
        <h1 className="font-display mt-3 text-[26px] font-normal text-[#8f382f] dark:text-[#f1aca3]">
          Could not open note
        </h1>
        <p className="mt-2 text-[13px] text-[#8f382f] dark:text-[#f1aca3]">
          {loadError || 'This note was not found or you do not have access to it.'}
        </p>
        <Link
          to="/"
          className="mt-5 inline-block rounded-[8px] bg-[#d9b680] px-4 py-2 text-[13px] font-semibold text-[#2b2015] transition hover:bg-[#cca66c] dark:bg-[#d6b886] dark:text-[#241b11]"
        >
          Back to Dashboard
        </Link>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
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
              NOTE EDITOR
            </span>
          </div>
          <h1 className="font-display text-[36px] font-normal leading-[42px] tracking-[-0.5px] text-[#2c241b] sm:text-[44px] sm:leading-[50px] dark:text-[#f0e8db]">
            Edit Note
          </h1>
          <p className="text-[14px] leading-[21px] text-[#5e5144] dark:text-[#c3b9a8]">
            Update your note and click Save Changes when finished.
          </p>
        </div>
        <Link
          to="/"
          className="rounded-[8px] border border-[#d9ccbb] px-3.5 py-2 text-[13px] font-semibold text-[#5e5144] transition hover:bg-[#f1ebe1] dark:border-[#413a30] dark:text-[#c3b9a8] dark:hover:bg-[#2a2620]"
        >
          ← Back to Notes
        </Link>
      </div>

      {draft && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <span>This note was changed somewhere else. Your edits are still in the editor.</span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleLoadLatest()}
              className="cursor-pointer rounded-md border border-amber-400 px-3 py-1 font-medium disabled:opacity-60"
            >
              Load latest and discard my edits
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleKeepMine()}
              className="cursor-pointer rounded-md bg-amber-600 px-3 py-1 font-medium text-white disabled:opacity-60"
            >
              Save my edits over it
            </button>
          </div>
        </div>
      )}

      <NoteEditor
        key={`${note.id}-${note.updatedAt}`}
        initialTitle={note.title}
        initialContent={note.content}
        submitLabel="Save Changes"
        submitting={saving}
        locked={draft !== null}
        error={saveError}
        onSubmit={handleUpdate}
        onCancel={() => navigate('/')}
      />
    </section>
  );
};

// A new note id remounts the page, so save state and drafts never carry over between notes
const NoteDetailPage = (): React.JSX.Element => {
  const { id } = useParams<{ id: string }>();
  return <NoteDetail key={id} id={id} />;
};

export default NoteDetailPage;
