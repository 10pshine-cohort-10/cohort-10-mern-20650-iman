import type { Editor } from '@tiptap/react';

interface EditorToolbarProps {
  editor: Editor | null;
  disabled?: boolean;
}

interface ToolbarAction {
  label: string;
  title: string;
  isActive: () => boolean;
  isDisabled?: () => boolean;
  onClick: () => void;
}

const EditorToolbar = ({
  editor,
  disabled = false,
}: EditorToolbarProps): React.JSX.Element | null => {
  if (!editor) {
    return null;
  }

  const actions: ToolbarAction[] = [
    {
      label: 'B',
      title: 'Bold',
      isActive: () => editor.isActive('bold'),
      onClick: () => editor.chain().focus().toggleBold().run(),
    },
    {
      label: 'I',
      title: 'Italic',
      isActive: () => editor.isActive('italic'),
      onClick: () => editor.chain().focus().toggleItalic().run(),
    },
    {
      label: 'H1',
      title: 'Heading 1',
      isActive: () => editor.isActive('heading', { level: 1 }),
      onClick: () => editor.chain().focus().toggleHeading({ level: 1 }).run(),
    },
    {
      label: 'H2',
      title: 'Heading 2',
      isActive: () => editor.isActive('heading', { level: 2 }),
      onClick: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
    },
    {
      label: '• List',
      title: 'Bullet list',
      isActive: () => editor.isActive('bulletList'),
      onClick: () => editor.chain().focus().toggleBulletList().run(),
    },
    {
      label: '1. List',
      title: 'Ordered list',
      isActive: () => editor.isActive('orderedList'),
      onClick: () => editor.chain().focus().toggleOrderedList().run(),
    },
    {
      label: '<> Code',
      title: 'Inline code',
      isActive: () => editor.isActive('code'),
      onClick: () => editor.chain().focus().toggleCode().run(),
    },
    {
      label: '{ } Block',
      title: 'Code block',
      isActive: () => editor.isActive('codeBlock'),
      onClick: () => editor.chain().focus().toggleCodeBlock().run(),
    },
    {
      label: 'Undo',
      title: 'Undo',
      isActive: () => false,
      isDisabled: () => !editor.can().chain().focus().undo().run(),
      onClick: () => editor.chain().focus().undo().run(),
    },
    {
      label: 'Redo',
      title: 'Redo',
      isActive: () => false,
      isDisabled: () => !editor.can().chain().focus().redo().run(),
      onClick: () => editor.chain().focus().redo().run(),
    },
  ];

  return (
    <div
      role="toolbar"
      aria-label="Formatting options"
      className="flex flex-wrap items-center gap-1.5 border-b border-gray-200 bg-gray-50 px-3 py-2 dark:border-gray-800 dark:bg-gray-900/80"
    >
      {actions.map((action) => {
        const active = action.isActive();
        const actionDisabled = disabled || (action.isDisabled ? action.isDisabled() : false);

        return (
          <button
            key={action.title}
            type="button"
            title={action.title}
            aria-label={action.title}
            aria-pressed={active}
            disabled={actionDisabled}
            onClick={action.onClick}
            className={[
              'cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40',
              active
                ? 'bg-indigo-600 text-white'
                : 'text-gray-700 hover:bg-gray-200 dark:text-gray-300 dark:hover:bg-gray-800',
            ].join(' ')}
          >
            {action.label}
          </button>
        );
      })}
    </div>
  );
};

export default EditorToolbar;
