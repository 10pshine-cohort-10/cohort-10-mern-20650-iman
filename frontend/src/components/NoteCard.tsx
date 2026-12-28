import { Link } from 'react-router-dom';
import type { Note } from '../types/note';
import { formatRelativeDate, sanitizeHtml } from '../utils/sanitize';

interface NoteCardProps {
  note: Note;
  onDelete: (note: Note) => void;
  deleting?: boolean;
}

const NoteCard = ({ note, onDelete, deleting = false }: NoteCardProps): React.JSX.Element => {
  const safeHtml = sanitizeHtml(note.content || '');
  const updatedLabel = formatRelativeDate(note.updatedAt);

  return (
    <article className="group flex flex-col justify-between rounded-xl border border-gray-200 bg-white p-5 shadow-xs transition hover:border-indigo-300 hover:shadow-md dark:border-gray-800 dark:bg-gray-900 dark:hover:border-indigo-700">
      <div>
        <div className="flex items-start justify-between gap-2">
          <Link
            to={`/notes/${note.id}`}
            className="line-clamp-2 text-base font-semibold text-gray-900 transition-colors hover:text-indigo-600 dark:text-gray-100 dark:hover:text-indigo-400"
          >
            {note.title}
          </Link>
          {note.pinned && (
            <span
              title="Pinned note"
              className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
            >
              Pinned
            </span>
          )}
        </div>

        <Link to={`/notes/${note.id}`} className="mt-2.5 block">
          {safeHtml ? (
            <div
              className="line-clamp-4 text-sm leading-relaxed text-gray-600 dark:text-gray-300 [&_h1]:text-sm [&_h1]:font-semibold [&_h2]:text-sm [&_h2]:font-semibold [&_p]:mb-1 [&_ul]:list-disc [&_ul]:pl-4"
              dangerouslySetInnerHTML={{ __html: safeHtml }}
            />
          ) : (
            <p className="text-sm italic text-gray-400 dark:text-gray-500">No content</p>
          )}
        </Link>

        {note.tags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {[...new Set(note.tags)].slice(0, 4).map((tag) => (
              <span
                key={tag}
                className="rounded-md bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600 dark:bg-gray-800 dark:text-gray-300"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-3 dark:border-gray-800">
        <span className="text-xs text-gray-400 dark:text-gray-500">
          {updatedLabel ? `Updated ${updatedLabel}` : ''}
        </span>
        <div className="flex items-center gap-2">
          <Link
            to={`/notes/${note.id}`}
            className="rounded-md px-2.5 py-1 text-xs font-medium text-indigo-600 transition hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/50"
          >
            Edit
          </Link>
          <button
            type="button"
            disabled={deleting}
            onClick={() => onDelete(note)}
            className="cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50 dark:text-red-400 dark:hover:bg-red-950/40"
          >
            {deleting ? 'Moving...' : 'Trash'}
          </button>
        </div>
      </div>
    </article>
  );
};

export default NoteCard;
