import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getNoteByIdApi, updateNoteApi } from '../api/notesApi';
import alertIcon from '../assets/figma/alert-icon.svg';
import noteLabelDark from '../assets/figma/note-label-dark.svg';
import noteLabelLight from '../assets/figma/note-label-light.svg';
import NoteEditor, { type NoteEditorSubmitOptions } from '../components/NoteEditor';
import { useTheme } from '../hooks/useTheme';
import { ApiError } from '../types/api';
import type { Note } from '../types/note';

const NoteDetailPage = (): React.JSX.Element => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [note, setNote] = useState<Note | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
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
        if (active) {
          setNote(fetched);
          setLoadError(null);
        }
      } catch (err: unknown) {
        if (active) {
          setLoadError(err instanceof ApiError ? err.message : 'Failed to load note.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void loadNote();

    return () => {
      active = false;
    };
  }, [id]);

  const handleUpdate = async (
    title: string,
    content: string,
    options?: NoteEditorSubmitOptions,
  ): Promise<void> => {
    if (!id) return;
    setSaving(true);
    setSaveError(null);
    try {
      await updateNoteApi(id, {
        title,
        content,
        tags: options?.tags,
        voiceNote: options?.voiceNote,
      });
      navigate('/', { replace: true });
    } catch (err: unknown) {
      setSaveError(err instanceof ApiError ? err.message : 'Failed to save changes.');
      setSaving(false);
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

      <NoteEditor
        key={note.id}
        initialTitle={note.title}
        initialContent={note.content}
        initialTags={note.tags}
        initialVoiceNote={note.voiceNote ?? null}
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
