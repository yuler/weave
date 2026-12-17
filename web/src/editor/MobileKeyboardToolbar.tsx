import React, { useEffect, useState, useRef } from 'react'
import type { Editor } from '@tiptap/react'
import {
  Bold,
  Italic,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  CheckSquare,
  Quote,
  Code2,
  Image as ImageIcon,
  Minus,
  Undo2,
  Redo2,
} from 'lucide-react'
import { uploadAndInsertImage } from './upload'

interface MobileKeyboardToolbarProps {
  editor: Editor | null
}

export const MobileKeyboardToolbar: React.FC<MobileKeyboardToolbarProps> = ({ editor }) => {
  const [, setTick] = useState(0)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!editor) return

    const handleUpdate = () => {
      setTick((t) => t + 1)
    }

    editor.on('transaction', handleUpdate)
    editor.on('selectionUpdate', handleUpdate)

    return () => {
      editor.off('transaction', handleUpdate)
      editor.off('selectionUpdate', handleUpdate)
    }
  }, [editor])

  if (!editor || editor.isDestroyed) return null

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    try {
      await uploadAndInsertImage(editor, file)
    } catch (err) {
      console.error('Mobile upload failed:', err)
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const commands = editor.commands as unknown as Record<string, unknown>
  const hasUndo = typeof commands.undo === 'function'
  const hasRedo = typeof commands.redo === 'function'
  const canUndo = Boolean(hasUndo && typeof editor.can().undo === 'function' && editor.can().undo())
  const canRedo = Boolean(hasRedo && typeof editor.can().redo === 'function' && editor.can().redo())

  const items = [
    {
      id: 'undo',
      icon: Undo2,
      label: '撤销',
      action: () => {
        if (hasUndo) editor.chain().focus().undo().run()
      },
      disabled: !canUndo,
      isActive: false,
    },
    {
      id: 'redo',
      icon: Redo2,
      label: '重做',
      action: () => {
        if (hasRedo) editor.chain().focus().redo().run()
      },
      disabled: !canRedo,
      isActive: false,
    },
    { divider: true },
    {
      id: 'bold',
      icon: Bold,
      label: '加粗',
      action: () => editor.chain().focus().toggleBold().run(),
      isActive: editor.isActive('bold'),
    },
    {
      id: 'italic',
      icon: Italic,
      label: '斜体',
      action: () => editor.chain().focus().toggleItalic().run(),
      isActive: editor.isActive('italic'),
    },
    {
      id: 'h1',
      icon: Heading1,
      label: '一级标题',
      action: () => editor.chain().focus().toggleHeading({ level: 1 }).run(),
      isActive: editor.isActive('heading', { level: 1 }),
    },
    {
      id: 'h2',
      icon: Heading2,
      label: '二级标题',
      action: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
      isActive: editor.isActive('heading', { level: 2 }),
    },
    {
      id: 'h3',
      icon: Heading3,
      label: '三级标题',
      action: () => editor.chain().focus().toggleHeading({ level: 3 }).run(),
      isActive: editor.isActive('heading', { level: 3 }),
    },
    { divider: true },
    {
      id: 'bulletList',
      icon: List,
      label: '无序列表',
      action: () => editor.chain().focus().toggleBulletList().run(),
      isActive: editor.isActive('bulletList'),
    },
    {
      id: 'orderedList',
      icon: ListOrdered,
      label: '有序列表',
      action: () => editor.chain().focus().toggleOrderedList().run(),
      isActive: editor.isActive('orderedList'),
    },
    {
      id: 'taskList',
      icon: CheckSquare,
      label: '待办清单',
      action: () => editor.chain().focus().toggleTaskList().run(),
      isActive: editor.isActive('taskList'),
    },
    {
      id: 'blockquote',
      icon: Quote,
      label: '引用',
      action: () => editor.chain().focus().toggleBlockquote().run(),
      isActive: editor.isActive('blockquote'),
    },
    {
      id: 'codeBlock',
      icon: Code2,
      label: '代码块',
      action: () => editor.chain().focus().toggleCodeBlock().run(),
      isActive: editor.isActive('codeBlock'),
    },
    {
      id: 'divider',
      icon: Minus,
      label: '分割线',
      action: () => editor.chain().focus().setHorizontalRule().run(),
      isActive: false,
    },
  ]

  return (
    <div className="sticky bottom-0 z-30 md:hidden bg-white/95 backdrop-blur-md border-t border-slate-200/90 px-2 py-1.5 flex items-center gap-1 overflow-x-auto no-scrollbar pb-[calc(0.375rem+env(safe-area-inset-bottom,0px))] select-none shadow-sm">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleImageFileChange}
      />

      {items.map((item, idx) => {
        if ('divider' in item && item.divider) {
          return <div key={`divider-${idx}`} className="h-4 w-px bg-slate-200 mx-1 shrink-0" />
        }

        const Icon = item.icon!
        return (
          <button
            key={item.id}
            type="button"
            disabled={item.disabled}
            onMouseDown={(e) => {
              e.preventDefault()
              item.action?.()
            }}
            title={item.label}
            aria-label={item.label}
            className={`h-9 w-9 min-w-[36px] rounded-lg flex items-center justify-center transition-all shrink-0 cursor-pointer touch-manipulation ${
              item.disabled
                ? 'opacity-30 cursor-not-allowed text-slate-400'
                : item.isActive
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 active:bg-slate-200'
            }`}
          >
            <Icon className="w-4 h-4" />
          </button>
        )
      })}

      {/* Insert image button */}
      <button
        type="button"
        onMouseDown={(e) => {
          e.preventDefault()
          fileInputRef.current?.click()
        }}
        title="插入图片"
        aria-label="插入图片"
        className="h-9 w-9 min-w-[36px] rounded-lg flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 active:bg-slate-200 transition-colors shrink-0 cursor-pointer touch-manipulation"
      >
        <ImageIcon className="w-4 h-4" />
      </button>
    </div>
  )
}
