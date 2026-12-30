import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import alertIcon from '../assets/figma/alert-icon.svg';
import btnSpinner from '../assets/figma/btn-spinner.svg';
import {
  deriveAutoTitle,
  exportNoteAsMarkdown,
  summarizeNoteText,
  type NoteSummaryResult,
} from '../utils/noteHelpers';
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

export interface NoteEditorSubmitOptions {
  tags: string[];
  voiceNote: string | null;
}

interface NoteEditorProps {
  initialTitle?: string;
  initialContent?: string;
  initialTags?: string[];
  initialVoiceNote?: string | null;
  submitLabel?: string;
  submitting?: boolean;
  error?: string | null;
  onSubmit: (
    title: string,
    content: string,
    options?: NoteEditorSubmitOptions,
  ) => Promise<void> | void;
  onCancel: () => void;
}

const NoteEditor = ({
  initialTitle = '',
  initialContent = '',
  initialTags = [],
  initialVoiceNote = null,
  submitLabel = 'Save Note',
  submitting = false,
  error = null,
  onSubmit,
  onCancel,
}: NoteEditorProps): React.JSX.Element => {
  const [title, setTitle] = useState(initialTitle);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [confirmEmptyTitle, setConfirmEmptyTitle] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [summaryResult, setSummaryResult] = useState<NoteSummaryResult | null>(null);
  const [listening, setListening] = useState(false);
  const [recordingAudio, setRecordingAudio] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(initialVoiceNote);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [tags, setTags] = useState<string[]>(initialTags);
  const [tagInput, setTagInput] = useState('');

  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);

  const editor = useEditor({
    extensions: [StarterKit],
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
    return () => {
      recognitionRef.current?.stop();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const getCleanHtml = (): string => {
    const rawHtml = editor ? editor.getHTML() : initialContent;
    return sanitizeHtml(rawHtml);
  };

  const performSubmit = async (finalTitle: string, cleanHtml: string): Promise<void> => {
    setTitleError(null);
    setConfirmEmptyTitle(false);
    setSubmitError(null);
    try {
      await onSubmit(finalTitle, cleanHtml, { tags, voiceNote });
    } catch (err: unknown) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to save note.');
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

    await performSubmit(trimmedTitle, getCleanHtml());
  };

  const handleContinueWithoutTitle = async (): Promise<void> => {
    const cleanHtml = getCleanHtml();
    const autoTitle = deriveAutoTitle(cleanHtml, 5);
    setTitle(autoTitle);
    await performSubmit(autoTitle, cleanHtml);
  };

  const handleSummarize = (): void => {
    setSummaryResult(summarizeNoteText(getCleanHtml()));
  };

  const handleInsertSummary = (): void => {
    if (!summaryResult || summaryResult.wordCount === 0 || !editor) return;
    editor
      .chain()
      .focus()
      .insertContent(`<p><strong>AI Summary:</strong> ${summaryResult.summary}</p>`)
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
      if (transcript.trim() && editor) {
        editor.chain().focus().insertContent(`${transcript.trim()} `).run();
      }
    };

    recognition.onerror = () => {
      setListening(false);
      setVoiceNotice('Microphone access was blocked or interrupted.');
    };

    recognition.onend = () => {
      setListening(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  };

  const handleToggleAudioRecording = async (): Promise<void> => {
    setVoiceNotice(null);

    if (recordingAudio && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecordingAudio(false);
      return;
    }

    if (
      typeof MediaRecorder === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setVoiceNotice('Audio recording is not supported in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      const chunks: BlobPart[] = [];

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data.size > 0) {
          chunks.push(event.data);
        }
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        const mimeType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunks, { type: mimeType });
        const reader = new FileReader();
        reader.onloadend = () => {
          if (typeof reader.result === 'string') {
            setVoiceNote(reader.result);
          }
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecordingAudio(true);
    } catch {
      setVoiceNotice('Could not access your microphone for voice recording.');
    }
  };

  const handleAddTag = (): void => {
    const cleaned = tagInput.trim().replace(/^#/, '').toLowerCase();
    if (!cleaned) return;
    if (!tags.includes(cleaned)) {
      setTags((prev) => [...prev, cleaned]);
    }
    setTagInput('');
  };

  const handleTagKeyDown = (e: KeyboardEvent<HTMLInputElement>): void => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      handleAddTag();
    }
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
          onChange={(e) => {
            setTitle(e.target.value);
            if (titleError) setTitleError(null);
            if (confirmEmptyTitle) setConfirmEmptyTitle(false);
          }}
          placeholder="Untitled note..."
          aria-invalid={Boolean(titleError)}
          className={[
            'h-[46px] w-full rounded-[8px] border bg-[#fffcf7] px-3.5 text-[16px] font-semibold text-[#2c241b] placeholder-[#8c7d6b] transition focus:outline-none dark:bg-[#191816] dark:text-[#f0e8db] dark:placeholder-[#aa9f8e]',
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
                disabled={submitting}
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
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleToggleVoice}
              className={[
                'cursor-pointer rounded-[6px] border px-2.5 py-1 text-[12px] font-semibold transition',
                listening
                  ? 'border-[#b16960] bg-[#fcedea] text-[#8f382f] dark:bg-[#352321] dark:text-[#f1aca3]'
                  : 'border-[#d9ccbb] bg-[#fffcf7] text-[#5e5144] hover:bg-[#f1ebe1] dark:border-[#413a30] dark:bg-[#191816] dark:text-[#c3b9a8] dark:hover:bg-[#2a2620]',
              ].join(' ')}
            >
              {listening ? 'Stop Dictation' : 'Voice Note'}
            </button>
            <button
              type="button"
              onClick={() => void handleToggleAudioRecording()}
              className={[
                'cursor-pointer rounded-[6px] border px-2.5 py-1 text-[12px] font-semibold transition',
                recordingAudio
                  ? 'border-[#b16960] bg-[#fcedea] text-[#8f382f] dark:bg-[#352321] dark:text-[#f1aca3]'
                  : 'border-[#d9ccbb] bg-[#fffcf7] text-[#5e5144] hover:bg-[#f1ebe1] dark:border-[#413a30] dark:bg-[#191816] dark:text-[#c3b9a8] dark:hover:bg-[#2a2620]',
              ].join(' ')}
            >
              {recordingAudio ? 'Stop Recording' : 'Record Audio'}
            </button>
            <button
              type="button"
              onClick={handleSummarize}
              className="cursor-pointer rounded-[6px] border border-[#d9ccbb] bg-[#fffcf7] px-2.5 py-1 text-[12px] font-semibold text-[#805626] transition hover:bg-[#f1e4d3] dark:border-[#413a30] dark:bg-[#191816] dark:text-[#d6b886] dark:hover:bg-[#352b20]"
            >
              AI Summary
            </button>
            <button
              type="button"
              onClick={() => exportNoteAsMarkdown(title, getCleanHtml(), tags)}
              className="cursor-pointer rounded-[6px] border border-[#d9ccbb] bg-[#fffcf7] px-2.5 py-1 text-[12px] font-semibold text-[#5e5144] transition hover:bg-[#f1ebe1] dark:border-[#413a30] dark:bg-[#191816] dark:text-[#c3b9a8] dark:hover:bg-[#2a2620]"
            >
              Export .md
            </button>
          </div>
        </div>

        {voiceNotice && (
          <p className="text-[12px] text-[#805626] dark:text-[#d6b886]">{voiceNotice}</p>
        )}

        {voiceNote && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[#d9ccbb] bg-[#f7f3ec] px-3 py-2 dark:border-[#413a30] dark:bg-[#191816]">
            <div className="flex flex-1 items-center gap-3">
              <span className="text-[12px] font-semibold text-[#805626] dark:text-[#d6b886]">
                Saved Voice Memo
              </span>
              <audio controls src={voiceNote} className="h-8 max-w-full flex-1" />
            </div>
            <button
              type="button"
              onClick={() => setVoiceNote(null)}
              className="cursor-pointer text-[12px] font-medium text-[#8f382f] hover:underline dark:text-[#f1aca3]"
            >
              Remove audio
            </button>
          </div>
        )}

        <div className="overflow-hidden rounded-[10px] border border-[#d9ccbb] bg-[#fffcf7] transition focus-within:border-[#805626] dark:border-[#79705f] dark:bg-[#191816] dark:focus-within:border-[#d6b886]">
          <EditorToolbar editor={editor} />
          <EditorContent editor={editor} />
        </div>

        {summaryResult && (
          <div className="mt-2 rounded-[10px] border border-[#d9ccbb] bg-[#f7f3ec] p-3.5 text-[13px] text-[#2c241b] dark:border-[#413a30] dark:bg-[#191816] dark:text-[#f0e8db]">
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold tracking-[0.8px] text-[#805626] uppercase dark:text-[#d6b886]">
                AI Summary ({summaryResult.wordCount}{' '}
                {summaryResult.wordCount === 1 ? 'word' : 'words'}
                {summaryResult.readingTimeMin > 0
                  ? ` · ${summaryResult.readingTimeMin} min read`
                  : ''}
                )
              </span>
              <div className="flex items-center gap-2">
                {summaryResult.wordCount > 0 && (
                  <button
                    type="button"
                    onClick={handleInsertSummary}
                    className="cursor-pointer text-[12px] font-semibold text-[#805626] hover:underline dark:text-[#d6b886]"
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
            {summaryResult.keyPoints.length > 1 ? (
              <ul className="list-disc space-y-1 pl-4 text-[#5e5144] dark:text-[#c3b9a8]">
                {summaryResult.keyPoints.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            ) : (
              <p className="leading-[19px] text-[#5e5144] dark:text-[#c3b9a8]">
                {summaryResult.summary}
              </p>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-col gap-[6px]">
        <label
          htmlFor="note-tag-input"
          className="text-[13px] font-semibold leading-[18px] text-[#2c241b] dark:text-[#f0e8db]"
        >
          Tags
        </label>
        <div className="flex items-center gap-2">
          <input
            id="note-tag-input"
            type="text"
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={handleTagKeyDown}
            placeholder="Add a tag and press Enter (e.g. work, ideas)"
            className="h-[38px] flex-1 rounded-[8px] border border-[#d9ccbb] bg-[#fffcf7] px-3 text-[13px] text-[#2c241b] placeholder-[#8c7d6b] focus:border-[#805626] focus:outline-none dark:border-[#79705f] dark:bg-[#191816] dark:text-[#f0e8db] dark:placeholder-[#aa9f8e] dark:focus:border-[#d6b886]"
          />
          <button
            type="button"
            onClick={handleAddTag}
            className="cursor-pointer rounded-[8px] border border-[#d9ccbb] px-3 py-2 text-[12px] font-semibold text-[#5e5144] transition hover:bg-[#f1ebe1] dark:border-[#413a30] dark:text-[#c3b9a8] dark:hover:bg-[#2a2620]"
          >
            Add tag
          </button>
        </div>
        {tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded-[6px] bg-[#f1ebe1] px-2 py-1 text-[12px] font-medium text-[#5e5144] dark:bg-[#302a22] dark:text-[#c3b9a8]"
              >
                #{tag}
                <button
                  type="button"
                  aria-label={`Remove tag ${tag}`}
                  onClick={() => setTags((prev) => prev.filter((t) => t !== tag))}
                  className="cursor-pointer pl-0.5 text-[#8f382f] hover:opacity-80 dark:text-[#f1aca3]"
                >
                  ×
                </button>
              </span>
            ))}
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
          disabled={submitting}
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
