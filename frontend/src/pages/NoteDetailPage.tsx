import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getNoteByIdApi, updateNoteApi } from '../api/notesApi';
import NoteEditor from '../components/NoteEditor';
import { ApiError } from '../types/api';
import type { Note } from '../types/note';

const NoteDetailPage = (): React.JSX.Element => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  // Tagged with the id it was loaded for, so a previous route's note is never shown or saved
  const [loaded, setLoaded] = useState<{
    id: string;
    note: Note | null;
    error: string | null;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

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

  const handleUpdate = async (title: string, content: string): Promise<void> => {
    if (!note) return;
    setSaving(true);
    setSaveError(null);
    try {
      await updateNoteApi(note, { title, content });
      navigate('/', { replace: true });
    } catch (err: unknown) {
      setSaveError(err instanceof ApiError ? err.message : 'Failed to save changes.');
      setSaving(false);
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

      <NoteEditor
        key={note.id}
        initialTitle={note.title}
        initialContent={note.content}
        submitLabel="Save Changes"
        submitting={saving}
        error={saveError}
        onSubmit={handleUpdate}
        onCancel={() => navigate('/')}
      />
    </section>
  );
};

export default NoteDetailPage;
