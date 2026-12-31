import type { Note } from '../types/note';
import NoteCard from './NoteCard';

interface NoteListProps {
  notes: Note[];
  pendingIds: ReadonlySet<string>;
  onDelete: (note: Note) => void;
}

const NoteList = ({ notes, pendingIds, onDelete }: NoteListProps): React.JSX.Element => (
  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
    {notes.map((note) => (
      <NoteCard key={note.id} note={note} deleting={pendingIds.has(note.id)} onDelete={onDelete} />
    ))}
  </div>
);

export default NoteList;
