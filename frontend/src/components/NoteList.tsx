import type { Note } from '../types/note';
import NoteCard from './NoteCard';

interface NoteListProps {
  notes: Note[];
  deletingId: string | null;
  onDelete: (note: Note) => void;
  onTogglePin?: (note: Note) => void;
}

const NoteList = ({
  notes,
  deletingId,
  onDelete,
  onTogglePin,
}: NoteListProps): React.JSX.Element => (
  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
    {notes.map((note) => (
      <NoteCard
        key={note.id}
        note={note}
        deleting={deletingId === note.id}
        onDelete={onDelete}
        onTogglePin={onTogglePin}
      />
    ))}
  </div>
);

export default NoteList;
