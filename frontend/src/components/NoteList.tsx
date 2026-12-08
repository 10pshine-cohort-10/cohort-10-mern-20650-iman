import type { Note } from '../types/note';
import NoteCard from './NoteCard';

interface NoteListProps {
  notes: Note[];
  deletingId: string | null;
  onDelete: (note: Note) => void;
}

const NoteList = ({ notes, deletingId, onDelete }: NoteListProps): React.JSX.Element => (
  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
    {notes.map((note) => (
      <NoteCard
        key={note._id}
        note={note}
        deleting={deletingId === note._id}
        onDelete={onDelete}
      />
    ))}
  </div>
);

export default NoteList;
