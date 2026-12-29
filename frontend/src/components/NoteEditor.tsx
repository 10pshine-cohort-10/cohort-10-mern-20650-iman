import { useEffect, useState, type FormEvent } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import alertIcon from '../assets/figma/alert-icon.svg';
import btnSpinner from '../assets/figma/btn-spinner.svg';
import { sanitizeHtml } from '../utils/sanitize';
import EditorToolbar from './EditorToolbar';

interface NoteEditorProps {
  initialTitle?: string;
  initialContent?: string;
  submitLabel?: string;
  submitting?: boolean;
  // Read-only without saving, e.g. while a save conflict waits for the user's choice
  locked?: boolean;
  error?: string | null;
  onSubmit: (title: string, content: string) => Promise<void> | void;
  onCancel: () => void;
}

const NoteEditor = ({
  initialTitle = '',
  initialContent = '',
  submitLabel = 'Save Note',
  submitting = false,
  locked = false,
  error = null,
  onSubmit,
  onCancel,
}: NoteEditorProps): React.JSX.Element => {
  const readOnly = submitting || locked;
  const [title, setTitle] = useState(initialTitle);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const editor = useEditor({
    extensions: [StarterKit],
    shouldRerenderOnTransaction: true,
    content: sanitizeHtml(initialContent),
    editorProps: {
      attributes: {
        class:
          'tiptap-editor min-h-[300px] px-4 py-3.5 text-[14px] text-[#2c241b] focus:outline-none dark:text-[#f0e8db]',
        'aria-label': 'Note content',
      },
    },
  });

  // Lock the content while saving; a failed save unlocks it for another try
  useEffect(() => {
    editor?.setEditable(!readOnly);
  }, [editor, readOnly]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    const trimmedTitle = title.trim();

    if (!trimmedTitle) {
      setTitleError('Title is required.');
      return;
    }
    if (trimmedTitle.length > 200) {
      setTitleError('Title cannot exceed 200 characters.');
      return;
    }

    setTitleError(null);
    setSubmitError(null);
    const rawHtml = editor ? editor.getHTML() : initialContent;
    const cleanHtml = sanitizeHtml(rawHtml);

    try {
      await onSubmit(trimmedTitle, cleanHtml);
    } catch (err: unknown) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to save note.');
    }
  };

  const displayError = error || submitError;

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="flex flex-col gap-5 rounded-[13px] border border-[#d9ccbb] bg-[#fffdf9] p-5 sm:p-7 dark:border-[#413a30] dark:bg-[#22201d]"
    >
      {displayError && (
        <div
          role="alert"
          className="flex items-start gap-[9px] rounded-[8px] bg-[#fcedea] px-3 py-2.5 text-[12px] leading-[17px] text-[#8f382f] dark:bg-[#352321] dark:text-[#f1aca3]"
        >
          <img
            src={alertIcon}
            alt=""
            width={17}
            height={17}
            className="mt-0.5 block h-[17px] w-[17px] shrink-0"
          />
          <span>{displayError}</span>
        </div>
      )}

      <div className="flex flex-col gap-[5px]">
        <label
          htmlFor="note-title"
          className="text-[13px] font-semibold leading-[18px] text-[#2c241b] dark:text-[#f0e8db]"
        >
          Title
        </label>
        <input
          id="note-title"
          type="text"
          value={title}
          maxLength={200}
          disabled={readOnly}
          onChange={(e) => {
            setTitle(e.target.value);
            if (titleError) setTitleError(null);
          }}
          placeholder="Untitled note..."
          aria-invalid={Boolean(titleError)}
          className={[
            'h-[46px] w-full rounded-[8px] border bg-[#fffcf7] px-3.5 text-[16px] font-semibold text-[#2c241b] placeholder-[#8c7d6b] transition focus:outline-none disabled:opacity-60 dark:bg-[#191816] dark:text-[#f0e8db] dark:placeholder-[#aa9f8e]',
            titleError
              ? 'border-[#b16960] focus:border-[#b16960]'
              : 'border-[#d9ccbb] focus:border-[#805626] dark:border-[#79705f] dark:focus:border-[#d6b886]',
          ].join(' ')}
        />
        {titleError && (
          <p className="text-[12px] font-medium leading-[17px] text-[#8f382f] dark:text-[#f1aca3]">
            {titleError}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-[5px]">
        <span className="text-[13px] font-semibold leading-[18px] text-[#2c241b] dark:text-[#f0e8db]">
          Content
        </span>
        <div className="overflow-hidden rounded-[10px] border border-[#d9ccbb] bg-[#fffcf7] transition focus-within:border-[#805626] dark:border-[#79705f] dark:bg-[#191816] dark:focus-within:border-[#d6b886]">
          <EditorToolbar editor={editor} disabled={readOnly} />
          <EditorContent editor={editor} />
        </div>
      </div>

      <div className="flex items-center justify-end gap-3 border-t border-[#e6dcd0] pt-4 dark:border-[#373229]">
        <button
          type="button"
          onClick={onCancel}
          disabled={submitting}
          className="cursor-pointer rounded-[8px] border border-[#d9ccbb] px-4 py-2.5 text-[13px] font-semibold text-[#5e5144] transition hover:bg-[#f1ebe1] disabled:opacity-50 dark:border-[#413a30] dark:text-[#c3b9a8] dark:hover:bg-[#2a2620]"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={readOnly}
          className="inline-flex cursor-pointer items-center gap-2 rounded-[8px] bg-[#d9b680] px-5 py-2.5 text-[13px] font-semibold text-[#2b2015] transition hover:bg-[#cca66c] disabled:cursor-not-allowed disabled:opacity-70 dark:bg-[#d6b886] dark:text-[#241b11] dark:hover:bg-[#c8a875]"
        >
          {submitting && (
            <img
              src={btnSpinner}
              alt=""
              width={16}
              height={16}
              className="block h-4 w-4 animate-spin"
            />
          )}
          <span>{submitting ? 'Saving...' : submitLabel}</span>
        </button>
      </div>
    </form>
  );
};

export default NoteEditor;
