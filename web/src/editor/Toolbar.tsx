import React from 'react'
import { Editor } from '@tiptap/react'
import {
  Bold,
  Italic,
  Strikethrough,
  Code,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Quote,
  Minus,
  MessageSquarePlus,
  Undo,
  Redo,
} from 'lucide-react'

interface ToolbarProps {
  editor: Editor | null
}

export const Toolbar: React.FC<ToolbarProps> = ({ editor }) => {
  if (!editor) return null

  // undo/redo come from the Collaboration extension, which is only registered
  // once the Yjs room is ready — guard so the interim editor doesn't crash.
  const commands = editor.commands as unknown as Record<string, unknown>
  const hasUndo = typeof commands.undo === 'function'
  const hasRedo = typeof commands.redo === 'function'
  const canUndo = Boolean(hasUndo && typeof editor.can().undo === 'function' && editor.can().undo())
  const canRedo = Boolean(hasRedo && typeof editor.can().redo === 'function' && editor.can().redo())

  const items = [
    {
      label: 'Bold',
      icon: Bold,
      action: () => editor.chain().focus().toggleBold().run(),
      isActive: editor.isActive('bold'),
    },
    {
      label: 'Italic',
      icon: Italic,
      action: () => editor.chain().focus().toggleItalic().run(),
      isActive: editor.isActive('italic'),
    },
    {
      label: 'Strike',
      icon: Strikethrough,
      action: () => editor.chain().focus().toggleStrike().run(),
      isActive: editor.isActive('strike'),
    },
    {
      label: 'Code',
      icon: Code,
      action: () => editor.chain().focus().toggleCode().run(),
      isActive: editor.isActive('code'),
    },
    { type: 'separator' },
    {
      label: 'Heading 1',
      icon: Heading1,
      action: () => editor.chain().focus().toggleHeading({ level: 1 }).run(),
      isActive: editor.isActive('heading', { level: 1 }),
    },
    {
      label: 'Heading 2',
      icon: Heading2,
      action: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
      isActive: editor.isActive('heading', { level: 2 }),
    },
    {
      label: 'Heading 3',
      icon: Heading3,
      action: () => editor.chain().focus().toggleHeading({ level: 3 }).run(),
      isActive: editor.isActive('heading', { level: 3 }),
    },
    { type: 'separator' },
    {
      label: 'Bullet List',
      icon: List,
      action: () => editor.chain().focus().toggleBulletList().run(),
      isActive: editor.isActive('bulletList'),
    },
    {
      label: 'Ordered List',
      icon: ListOrdered,
      action: () => editor.chain().focus().toggleOrderedList().run(),
      isActive: editor.isActive('orderedList'),
    },
    {
      label: 'Quote',
      icon: Quote,
      action: () => editor.chain().focus().toggleBlockquote().run(),
      isActive: editor.isActive('blockquote'),
    },
    {
      label: 'Divider',
      icon: Minus,
      action: () => editor.chain().focus().setHorizontalRule().run(),
      isActive: false,
    },
    {
      label: 'Comment',
      icon: MessageSquarePlus,
      action: () => {
        window.dispatchEvent(new CustomEvent('weave:open-comment'))
      },
      isActive: false,
    },
    { type: 'separator' },
    {
      label: 'Undo',
      icon: Undo,
      action: () => {
        if (hasUndo) editor.chain().focus().undo().run()
      },
      disabled: !canUndo,
    },
    {
      label: 'Redo',
      icon: Redo,
      action: () => {
        if (hasRedo) editor.chain().focus().redo().run()
      },
      disabled: !canRedo,
    },
  ]

  return (
    <div className="flex items-center flex-wrap gap-0.5 p-1.5 bg-white border border-slate-200/80 rounded-xl shadow-xs">
      {items.map((item, index) => {
        if (item.type === 'separator') {
          return <div key={`sep-${index}`} className="w-[1px] h-5 bg-slate-200 mx-1" />
        }

        const Icon = item.icon!
        return (
          <button
            key={item.label}
            type="button"
            onClick={item.action}
            disabled={item.disabled}
            title={item.label}
            className={`p-1.5 rounded-lg text-slate-600 transition-colors cursor-pointer ${
              item.isActive
                ? 'bg-indigo-50 text-indigo-600 font-medium'
                : 'hover:bg-slate-100 hover:text-slate-900'
            } ${item.disabled ? 'opacity-30 cursor-not-allowed' : ''}`}
          >
            <Icon className="w-4 h-4" />
          </button>
        )
      })}
    </div>
  )
}
