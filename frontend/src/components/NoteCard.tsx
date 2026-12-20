import { Link } from 'react-router-dom';
import editDarkIcon from '../assets/figma/edit-dark.svg';
import editLightIcon from '../assets/figma/edit-light.svg';
import pinDarkIcon from '../assets/figma/pin-dark.svg';
import pinLightIcon from '../assets/figma/pin-light.svg';
import trashDarkIcon from '../assets/figma/trash-dark.svg';
import trashLightIcon from '../assets/figma/trash-light.svg';
import { useTheme } from '../hooks/useTheme';
import type { Note } from '../types/note';
import { formatRelativeDate, sanitizeHtml } from '../utils/sanitize';

interface NoteCardProps {
  note: Note;
  onDelete: (note: Note) => void;
  onTogglePin?: (note: Note) => void;
  deleting?: boolean;
}

const NoteCard = ({
  note,
  onDelete,
  onTogglePin,
  deleting = false,
}: NoteCardProps): React.JSX.Element => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const safeHtml = sanitizeHtml(note.content || '');
  const hasContent = (note.plainText && note.plainText.trim().length > 0) || safeHtml.replace(/<[^>]+>/g, '').trim().length > 0;
  const updatedLabel = formatRelativeDate(note.updatedAt);

  return (
    <article className="group flex min-h-[214px] flex-col rounded-[13px] border border-[#d9ccbb] bg-[#fffdf9] p-[18px] transition hover:border-[#b79d7b] dark:border-[#413a30] dark:bg-[#22201d] dark:hover:border-[#695948]">
      <div className="flex items-start justify-between gap-2">
        <Link
          to={`/notes/${note.id}`}
          className="line-clamp-1 flex-1 text-[16px] font-semibold leading-[23px] text-[#2c241b] transition-colors hover:text-[#805626] dark:text-[#f0e8db] dark:hover:text-[#d6b886]"
        >
          {note.title}
        </Link>
        {note.pinned && (
          <span
            title="Pinned note"
            className="inline-flex shrink-0 items-center gap-1 rounded-[6px] bg-[#f1e4d3] px-[7px] py-[3px] text-[11px] font-semibold leading-[15px] text-[#805626] dark:bg-[#352b20] dark:text-[#d6b886]"
          >
            <img
              src={isDark ? pinDarkIcon : pinLightIcon}
              alt=""
              width={13}
              height={13}
              className="block h-[13px] w-[13px]"
            />
            <span>Pinned</span>
          </span>
        )}
      </div>

      <Link to={`/notes/${note.id}`} className="flex flex-1 flex-col gap-2.5 py-[9px]">
        {hasContent ? (
          <div
            className="line-clamp-3 text-[13px] leading-[19px] text-[#5e5144] dark:text-[#c3b9a8] [&_h1]:font-semibold [&_h2]:font-semibold [&_p]:mb-1 [&_strong]:font-semibold [&_ul]:list-disc [&_ul]:pl-4 [&_li]:marker:text-[#805626] dark:[&_li]:marker:text-[#d6b886]"
            dangerouslySetInnerHTML={{ __html: safeHtml }}
          />
        ) : (
          <p className="text-[13px] leading-[19px] text-[#6b5b4b] dark:text-[#aa9f8e]">
            No content
          </p>
        )}

        {(note.tags.length > 0 || note.voiceNote) && (
          <div className="mt-auto flex flex-wrap gap-[5px] pt-1">
            {note.voiceNote && (
              <span className="rounded-[5px] bg-[#f1e4d3] px-[7px] py-[3px] text-[11px] font-semibold leading-[15px] text-[#805626] dark:bg-[#352b20] dark:text-[#d6b886]">
                Voice memo
              </span>
            )}
            {note.tags.slice(0, 4).map((tag) => (
              <span
                key={tag}
                className="rounded-[5px] bg-[#f1ebe1] px-[7px] py-[3px] text-[11px] font-medium leading-[15px] text-[#5e5144] dark:bg-[#302a22] dark:text-[#c3b9a8]"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}
      </Link>

      <div className="h-px w-full bg-[#e6dcd0] dark:bg-[#373229]" />

      <div className="flex items-center gap-1.5 pt-[9px]">
        <span className="flex-1 text-[11px] font-medium leading-[18px] text-[#6b5b4b] dark:text-[#aa9f8e]">
          {updatedLabel ? `Updated ${updatedLabel}` : ''}
        </span>
        {onTogglePin && (
          <button
            type="button"
            aria-label={note.pinned ? `Unpin ${note.title}` : `Pin ${note.title}`}
            title={note.pinned ? 'Unpin note' : 'Pin note'}
            onClick={() => onTogglePin(note)}
            className="inline-flex min-h-[36px] min-w-[36px] cursor-pointer items-center justify-center rounded-[8px] px-1.5 py-1 transition-colors hover:bg-[#f1e4d3] dark:hover:bg-[#352b20]"
          >
            <img
              src={isDark ? pinDarkIcon : pinLightIcon}
              alt=""
              width={14}
              height={14}
              className="block h-[14px] w-[14px]"
            />
          </button>
        )}
        <Link
          to={`/notes/${note.id}`}
          className="inline-flex min-h-[36px] items-center gap-1 rounded-[8px] px-2 py-1 text-[12px] font-semibold leading-[17px] text-[#805626] transition-colors hover:bg-[#f1e4d3] dark:text-[#d6b886] dark:hover:bg-[#352b20]"
        >
          <img
            src={isDark ? editDarkIcon : editLightIcon}
            alt=""
            width={14}
            height={14}
            className="block h-[14px] w-[14px]"
          />
          <span>Edit</span>
        </Link>
        <button
          type="button"
          disabled={deleting}
          aria-label={`Move ${note.title} to trash`}
          title="Move to Trash"
          onClick={() => onDelete(note)}
          className="inline-flex min-h-[36px] min-w-[36px] cursor-pointer items-center justify-center rounded-[8px] px-1.5 py-1 transition-colors hover:bg-[#fcedea] disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-[#352321]"
        >
          <img
            src={isDark ? trashDarkIcon : trashLightIcon}
            alt=""
            width={15}
            height={15}
            className="block h-[15px] w-[15px]"
          />
        </button>
      </div>
    </article>
  );
};

export default NoteCard;
