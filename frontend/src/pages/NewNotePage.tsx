import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createNoteApi } from '../api/notesApi';
import NoteEditor from '../components/NoteEditor';
import { ApiError } from '../types/api';

const NewNotePage = (): React.JSX.Element => {
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async (title: string, content: string): Promise<void> => {
    setSubmitting(true);
    setError(null);
    try {
      await createNoteApi({ title, content });
      navigate('/', { replace: true });
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Failed to create note.');
      setSubmitting(false);
    }
  };

  return (
    <section className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100">
          New Note
        </h1>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          Write and format your note with the rich text editor.
        </p>
      </div>

      <NoteEditor
        submitLabel="Create Note"
        submitting={submitting}
        error={error}
        onSubmit={handleCreate}
        onCancel={() => navigate('/')}
      />
    </section>
  );
};

export default NewNotePage;
