import { useEffect, useRef, useState, type FormEvent } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import alertIcon from '../assets/figma/alert-icon.svg';
import btnSpinner from '../assets/figma/btn-spinner.svg';
import { deriveAutoTitle, summarizeNoteText, type NoteSummaryResult } from '../utils/noteHelpers';
import { sanitizeHtml } from '../utils/sanitize';
import EditorToolbar from './EditorToolbar';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

interface WindowWithSpeech extends Window {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
}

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
  const [confirmEmptyTitle, setConfirmEmptyTitle] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [summaryResult, setSummaryResult] = useState<NoteSummaryResult | null>(null);
  const [listening, setListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [finishing, setFinishing] = useState(false);

  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const dictationEndRef = useRef<Promise<void> | null>(null);
  const savingRef = useRef(false);
  const unmountedRef = useRef(false);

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

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
      recognitionRef.current?.stop();
    };
  }, []);

  // Lock the content while saving; a failed save unlocks it for another try
  useEffect(() => {
    editor?.setEditable(!readOnly);
    if (readOnly) recognitionRef.current?.stop();
  }, [editor, readOnly]);

  const getCleanHtml = (): string => {
    const rawHtml = editor ? editor.getHTML() : initialContent;
    return sanitizeHtml(rawHtml);
  };

  const performSubmit = async (finalTitle: string, cleanHtml: string): Promise<void> => {
    setTitleError(null);
    setConfirmEmptyTitle(false);
    setSubmitError(null);
    try {
      await onSubmit(finalTitle, cleanHtml);
    } catch (err: unknown) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to save note.');
    }
  };

  // Stops dictation and waits for its last result, so a save includes everything said.
  // Falls back after a short wait in case the browser never reports the end.
  const finishDictation = (): Promise<void> => {
    const recognition = recognitionRef.current;
    const ended = dictationEndRef.current;
    if (!recognition || !ended) return Promise.resolve();
    recognition.stop();
    return Promise.race([ended, new Promise<void>((resolve) => setTimeout(resolve, 2000))]);
  };

  const submitAfterDictation = async (titleFor: (cleanHtml: string) => string): Promise<void> => {
    if (savingRef.current) return;
    savingRef.current = true;
    setFinishing(true);
    try {
      await finishDictation();
      if (unmountedRef.current) return;
      const cleanHtml = getCleanHtml();
      await performSubmit(titleFor(cleanHtml), cleanHtml);
    } finally {
      savingRef.current = false;
      setFinishing(false);
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    const trimmedTitle = title.trim();

    if (!trimmedTitle) {
      setConfirmEmptyTitle(true);
      setTitleError(null);
      return;
    }

    if (trimmedTitle.length > 200) {
      setTitleError('Title cannot exceed 200 characters.');
      return;
    }

    await submitAfterDictation(() => trimmedTitle);
  };

  const handleContinueWithoutTitle = (): Promise<void> =>
    submitAfterDictation((cleanHtml) => {
      const autoTitle = deriveAutoTitle(cleanHtml, 5);
      setTitle(autoTitle);
      return autoTitle;
    });

  const handleSummarize = (): void => {
    setSummaryResult(summarizeNoteText(getCleanHtml()));
  };

  const handleInsertSummary = (): void => {
    if (!summaryResult || summaryResult.wordCount === 0 || !editor?.isEditable) return;
    // Built as nodes so the summary text is inserted as text, never parsed as HTML
    editor
      .chain()
      .focus()
      .insertContent({
        type: 'paragraph',
        content: [
          { type: 'text', marks: [{ type: 'bold' }], text: 'Summary:' },
          { type: 'text', text: ` ${summaryResult.summary}` },
        ],
      })
      .run();
  };

  const handleToggleVoice = (): void => {
    setVoiceNotice(null);

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const win = window as WindowWithSpeech;
    const SpeechRec = win.SpeechRecognition ?? win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceNotice('Voice dictation is not supported in this browser. Try Chrome or Edge.');
      return;
    }

    const recognition = new SpeechRec();
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      let transcript = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        if (result?.isFinal && result[0]?.transcript) {
          transcript += `${result[0].transcript.trim()} `;
        }
      }
      if (transcript.trim() && editor?.isEditable) {
        editor
          .chain()
          .focus()
          .insertContent({ type: 'text', text: `${transcript.trim()} ` })
          .run();
      }
    };

    // Stays active until onend, so a save after Stop still waits for the last result
    let markEnded = (): void => {};
    const ended = new Promise<void>((resolve) => {
      markEnded = resolve;
    });
    const finish = (): boolean => {
      markEnded();
      // A recognizer that was replaced must not change the current one's state
      if (recognitionRef.current !== recognition) return false;
      recognitionRef.current = null;
      dictationEndRef.current = null;
      setListening(false);
      return true;
    };

    recognition.onerror = () => {
      if (finish()) setVoiceNotice('Microphone access was blocked or interrupted.');
    };

    recognition.onend = () => {
      finish();
    };

    recognitionRef.current = recognition;
    dictationEndRef.current = ended;
    recognition.start();
    setListening(true);
  };

  const displayError = error || submitError;
  const autoTitlePreview = deriveAutoTitle(getCleanHtml(), 5);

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
          ref={titleInputRef}
          id="note-title"
          type="text"
          value={title}
          maxLength={200}
          disabled={readOnly || finishing}
          onChange={(e) => {
            setTitle(e.target.value);
            if (titleError) setTitleError(null);
            if (confirmEmptyTitle) setConfirmEmptyTitle(false);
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
        {confirmEmptyTitle && (
          <div
            role="status"
            className="mt-1.5 flex flex-wrap items-center justify-between gap-2.5 rounded-[8px] border border-[#d9b680] bg-[#f7efe2] px-3.5 py-2.5 text-[12px] text-[#2c241b] dark:border-[#695948] dark:bg-[#2a241c] dark:text-[#f0e8db]"
          >
            <span>
              No title entered. Continue without a title? It will save as{' '}
              <strong className="font-semibold">"{autoTitlePreview}"</strong>.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={readOnly || finishing}
                onClick={() => void handleContinueWithoutTitle()}
                className="cursor-pointer rounded-[6px] bg-[#d9b680] px-3 py-1.5 text-[12px] font-semibold text-[#2b2015] transition hover:bg-[#cca66c] disabled:opacity-60 dark:bg-[#d6b886] dark:text-[#241b11]"
              >
                Continue without title
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmEmptyTitle(false);
                  titleInputRef.current?.focus();
                }}
                className="cursor-pointer rounded-[6px] border border-[#d9ccbb] px-2.5 py-1.5 text-[12px] font-medium text-[#5e5144] transition hover:bg-[#f1ebe1] dark:border-[#413a30] dark:text-[#c3b9a8] dark:hover:bg-[#352f27]"
              >
                Add title
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-[5px]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[13px] font-semibold leading-[18px] text-[#2c241b] dark:text-[#f0e8db]">
            Content
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={readOnly || finishing}
              onClick={handleToggleVoice}
              className={[
                'cursor-pointer rounded-[6px] border px-2.5 py-1 text-[12px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-60',
                listening
                  ? 'border-[#b16960] bg-[#fcedea] text-[#8f382f] dark:bg-[#352321] dark:text-[#f1aca3]'
                  : 'border-[#d9ccbb] bg-[#fffcf7] text-[#5e5144] hover:bg-[#f1ebe1] dark:border-[#413a30] dark:bg-[#191816] dark:text-[#c3b9a8] dark:hover:bg-[#2a2620]',
              ].join(' ')}
            >
              {listening ? 'Stop Voice' : 'Voice Note'}
            </button>
            <button
              type="button"
              onClick={handleSummarize}
              className="cursor-pointer rounded-[6px] border border-[#d9ccbb] bg-[#fffcf7] px-2.5 py-1 text-[12px] font-semibold text-[#805626] transition hover:bg-[#f1e4d3] dark:border-[#413a30] dark:bg-[#191816] dark:text-[#d6b886] dark:hover:bg-[#352b20]"
            >
              Summarize
            </button>
          </div>
        </div>

        {voiceNotice && (
          <p className="text-[12px] text-[#805626] dark:text-[#d6b886]">{voiceNotice}</p>
        )}

        <div className="overflow-hidden rounded-[10px] border border-[#d9ccbb] bg-[#fffcf7] transition focus-within:border-[#805626] dark:border-[#79705f] dark:bg-[#191816] dark:focus-within:border-[#d6b886]">
          <EditorToolbar editor={editor} disabled={readOnly} />
          <EditorContent editor={editor} />
        </div>

        {summaryResult && (
          <div className="mt-2 rounded-[10px] border border-[#d9ccbb] bg-[#f7f3ec] p-3.5 text-[13px] text-[#2c241b] dark:border-[#413a30] dark:bg-[#191816] dark:text-[#f0e8db]">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold tracking-[0.8px] text-[#805626] uppercase dark:text-[#d6b886]">
                Note Summary ({summaryResult.wordCount}{' '}
                {summaryResult.wordCount === 1 ? 'word' : 'words'})
              </span>
              <div className="flex items-center gap-2">
                {summaryResult.wordCount > 0 && (
                  <button
                    type="button"
                    disabled={readOnly}
                    onClick={handleInsertSummary}
                    className="cursor-pointer text-[12px] font-semibold text-[#805626] hover:underline disabled:cursor-not-allowed disabled:opacity-60 dark:text-[#d6b886]"
                  >
                    Insert into note
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSummaryResult(null)}
                  className="cursor-pointer text-[12px] text-[#5e5144] hover:underline dark:text-[#c3b9a8]"
                >
                  Close
                </button>
              </div>
            </div>
            <p className="leading-[19px] text-[#5e5144] dark:text-[#c3b9a8]">
              {summaryResult.summary}
            </p>
          </div>
        )}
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
          disabled={readOnly || finishing}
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
