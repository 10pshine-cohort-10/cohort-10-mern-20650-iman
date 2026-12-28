import { useEffect, useState, type FormEvent } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import EditorToolbar from './EditorToolbar';
import { sanitizeHtml } from '../utils/sanitize';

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
          'tiptap-editor min-h-[280px] px-4 py-3 text-sm text-gray-900 focus:outline-none dark:text-gray-100',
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
      setTitleError('Title is required');
      return;
    }
    if (trimmedTitle.length > 200) {
      setTitleError('Title cannot exceed 200 characters');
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
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {displayError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
        >
          {displayError}
        </div>
      )}

      <div>
        <label
          htmlFor="note-title"
          className="block text-sm font-medium text-gray-700 dark:text-gray-300"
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
          className="mt-1.5 block w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-base font-semibold text-gray-900 placeholder-gray-400 transition disabled:opacity-60 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 dark:placeholder-gray-500"
        />
        {titleError && (
          <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">{titleError}</p>
        )}
      </div>

      <div>
        <span className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
          Content
        </span>
        <div className="overflow-hidden rounded-xl border border-gray-300 bg-white transition focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/20 dark:border-gray-700 dark:bg-gray-900">
          <EditorToolbar editor={editor} disabled={readOnly} />
          <EditorContent editor={editor} />
        </div>
      </div>

      <div className="flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={onCancel}
          disabled={submitting}
          className="cursor-pointer rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-100 disabled:opacity-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={readOnly}
          className="cursor-pointer rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? 'Saving...' : submitLabel}
        </button>
      </div>
    </form>
  );
};

export default NoteEditor;
