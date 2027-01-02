import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { createNoteApi } from '../api/notesApi';
import noteLabelDark from '../assets/figma/note-label-dark.svg';
import noteLabelLight from '../assets/figma/note-label-light.svg';
import NoteEditor from '../components/NoteEditor';
import { useTheme } from '../hooks/useTheme';
import { ApiError } from '../types/api';

const NewNotePage = (): React.JSX.Element => {
  const navigate = useNavigate();
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // A create that finishes after the user left must not pull them back to the dashboard
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const handleCreate = async (title: string, content: string): Promise<void> => {
    setSubmitting(true);
    setError(null);
    try {
      await createNoteApi({ title, content });
      if (mounted.current) navigate('/', { replace: true });
    } catch (err: unknown) {
      if (!mounted.current) return;
      setError(err instanceof ApiError ? err.message : 'Failed to create note.');
      setSubmitting(false);
    }
  };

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
            New Note
          </h1>
          <p className="text-[14px] leading-[21px] text-[#5e5144] dark:text-[#c3b9a8]">
            Capture ideas and format them cleanly in your notebook.
          </p>
        </div>
        <Link
          to="/"
          className="rounded-[8px] border border-[#d9ccbb] px-3.5 py-2 text-[13px] font-semibold text-[#5e5144] transition hover:bg-[#f1ebe1] dark:border-[#413a30] dark:text-[#c3b9a8] dark:hover:bg-[#2a2620]"
        >
          ← Back to Notes
        </Link>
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
