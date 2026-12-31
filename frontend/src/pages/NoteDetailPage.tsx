import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getNoteByIdApi, updateNoteApi } from '../api/notesApi';
import NoteEditor from '../components/NoteEditor';
import { ApiError } from '../types/api';
import type { Note } from '../types/note';

interface NoteDetailProps {
  id: string | undefined;
}

const NoteDetail = ({ id }: NoteDetailProps): React.JSX.Element => {
  const navigate = useNavigate();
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

  const handleUpdate = async (title: string, content: string): Promise<void> => {
    if (note) await save(note, title, content);
  };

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
        <p className="text-sm text-red-600 dark:text-red-400">Invalid note ID.</p>
        <Link
          to="/"
          className="mt-4 inline-block text-sm font-medium text-indigo-600 dark:text-indigo-400"
        >
          ← Back to Dashboard
        </Link>
      </section>
    );
  }

  if (loading) {
    return (
      <section className="mx-auto max-w-3xl space-y-4" aria-busy="true">
        <div className="h-8 w-48 animate-pulse rounded-md bg-gray-200 dark:bg-gray-800" />
        <div className="h-11 w-full animate-pulse rounded-lg bg-gray-200 dark:bg-gray-800" />
        <div className="h-72 w-full animate-pulse rounded-xl bg-gray-200 dark:bg-gray-800" />
      </section>
    );
  }

  if (loadError || !note) {
    return (
      <section className="mx-auto max-w-lg rounded-2xl border border-red-200 bg-red-50 p-8 text-center dark:border-red-900/60 dark:bg-red-950/40">
        <h1 className="text-lg font-semibold text-red-800 dark:text-red-200">
          Could not open note
        </h1>
        <p className="mt-2 text-sm text-red-700 dark:text-red-300">
          {loadError || 'This note was not found or you do not have access to it.'}
        </p>
        <Link
          to="/"
          className="mt-5 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
        >
          Back to Dashboard
        </Link>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100">
          Edit Note
        </h1>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          Update your note and click Save Changes when finished.
        </p>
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
