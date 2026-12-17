import React, { useState, useRef, useEffect } from 'react'
import {
  ChevronRight,
  Plus,
  MoreHorizontal,
  Trash2,
  Edit2,
  Smile,
  Copy,
} from 'lucide-react'
import type { DocumentTreeNode } from '../../types'
import { Popover } from '@base-ui/react'
import { EmojiPicker } from '../EmojiPicker'
import { getDocUrl } from '../../utils/route'

interface DocumentTreeItemProps {
  node: DocumentTreeNode
  level: number
  activeDocId: string | null
  expandedIds: Set<string>
  onToggleExpand: (id: string) => void
  onSelectDoc: (id: string) => void
  onCreateChild: (parentId: string) => void
  onDeleteDoc: (id: string, title: string) => void
  onRenameDoc: (id: string, currentTitle: string) => void
  onChangeIcon: (id: string, emoji: string) => void
  onDropMove: (sourceId: string, targetId: string, position: 'before' | 'inside' | 'after') => void
  disallowedTargetIds: Set<string>
}

export const DocumentTreeItem: React.FC<DocumentTreeItemProps> = ({
  node,
  level,
  activeDocId,
  expandedIds,
  onToggleExpand,
  onSelectDoc,
  onCreateChild,
  onDeleteDoc,
  onRenameDoc,
  onChangeIcon,
  onDropMove,
  disallowedTargetIds,
}) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [isEmojiPickerOpen, setIsEmojiPickerOpen] = useState(false)
  const [dropPosition, setDropPosition] = useState<'before' | 'inside' | 'after' | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [editTitle, setEditTitle] = useState(node.title)
  const menuRef = useRef<HTMLDivElement>(null)
  const editInputRef = useRef<HTMLInputElement>(null)

  const isExpanded = expandedIds.has(node.id)
  const isActive = activeDocId === node.id
  const hasChildren = node.children.length > 0

  useEffect(() => {
    setEditTitle(node.title)
  }, [node.title])

  useEffect(() => {
    if (isEditing && editInputRef.current) {
      editInputRef.current.focus()
      editInputRef.current.select()
    }
  }, [isEditing])

  const handleSaveRename = () => {
    setIsEditing(false)
    if (editTitle.trim() && editTitle.trim() !== node.title) {
      onRenameDoc(node.id, editTitle.trim())
    } else {
      setEditTitle(node.title)
    }
  }

  const handleDragStart = (e: React.DragEvent) => {
    e.dataTransfer.setData('text/plain', node.id)
    e.dataTransfer.effectAllowed = 'move'
    setIsDragging(true)
  }

  const handleDragEnd = () => {
    setIsDragging(false)
    setDropPosition(null)
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()

    const sourceId = e.dataTransfer.getData('text/plain')
    if (sourceId === node.id || disallowedTargetIds.has(node.id)) {
      e.dataTransfer.dropEffect = 'none'
      setDropPosition(null)
      return
    }

    e.dataTransfer.dropEffect = 'move'
    const rect = e.currentTarget.getBoundingClientRect()
    const offsetY = e.clientY - rect.top
    const height = rect.height

    if (offsetY < height * 0.25) {
      setDropPosition('before')
    } else if (offsetY > height * 0.75) {
      setDropPosition('after')
    } else {
      setDropPosition('inside')
    }
  }

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    setDropPosition(null)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    const sourceId = e.dataTransfer.getData('text/plain')
    if (sourceId && sourceId !== node.id && dropPosition) {
      onDropMove(sourceId, node.id, dropPosition)
    }
    setDropPosition(null)
  }

  const handleCopyLink = (e: React.MouseEvent) => {
    e.stopPropagation()
    const url = getDocUrl(node.id)
    navigator.clipboard.writeText(url)
    setIsMenuOpen(false)
  }

  return (
    <div className="select-none text-[13px]">
      {/* Drop indicator: Before */}
      {dropPosition === 'before' && (
        <div className="h-0.5 bg-slate-900 rounded-full mx-2 my-0.5" />
      )}

      <div
        draggable={!isEditing}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => !isEditing && onSelectDoc(node.id)}
        onDoubleClick={(e) => {
          e.stopPropagation()
          setIsEditing(true)
        }}
        style={{ paddingLeft: `${Math.max(8, level * 16 + 8)}px` }}
        className={`group relative flex items-center gap-1.5 py-1.5 pr-2 rounded-md cursor-pointer transition-colors ${
          isActive
            ? 'bg-slate-200/70 text-slate-900 font-medium'
            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
        } ${isDragging ? 'opacity-40' : ''} ${
          dropPosition === 'inside' ? 'ring-2 ring-slate-900 ring-inset bg-slate-100' : ''
        }`}
      >
        {/* Expand / Collapse Chevron */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onToggleExpand(node.id)
          }}
          className={`w-4 h-4 flex items-center justify-center rounded-sm hover:bg-slate-200/60 text-slate-400 hover:text-slate-700 transition-transform ${
            hasChildren ? 'opacity-100' : 'opacity-0 pointer-events-none'
          } ${isExpanded ? 'rotate-90' : ''}`}
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>

        {/* Document Icon / Emoji */}
        <div
          className="relative shrink-0"
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
        >
          <Popover.Root open={isEmojiPickerOpen} onOpenChange={setIsEmojiPickerOpen}>
            <Popover.Trigger
              type="button"
              draggable={false}
              onClick={(e) => e.stopPropagation()}
              title="更换图标"
              className="w-5 h-5 flex items-center justify-center rounded-sm hover:bg-slate-200/50 transition-colors text-xs cursor-pointer select-none"
            >
              {node.icon || '📄'}
            </Popover.Trigger>

            <Popover.Portal>
              <Popover.Positioner side="bottom" align="start" sideOffset={4} className="z-[60]">
                <Popover.Popup className="focus:outline-none animate-in fade-in zoom-in-95 duration-100">
                  <EmojiPicker
                    currentEmoji={node.icon}
                    onSelect={(emoji) => {
                      onChangeIcon(node.id, emoji)
                      setIsEmojiPickerOpen(false)
                    }}
                    onClose={() => setIsEmojiPickerOpen(false)}
                  />
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </div>

        {/* Title or Inline Input */}
        {isEditing ? (
          <input
            ref={editInputRef}
            type="text"
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSaveRename()
              if (e.key === 'Escape') setIsEditing(false)
            }}
            onBlur={handleSaveRename}
            onClick={(e) => e.stopPropagation()}
            className="flex-1 px-1.5 py-0.5 text-xs bg-white border border-indigo-500 rounded outline-none text-slate-900 leading-tight"
          />
        ) : (
          <span className="flex-1 truncate leading-5" title="双击重命名">
            {node.title || '未命名文档'}
          </span>
        )}

        {/* Hover Quick Actions */}
        {!isEditing && (
          <div className="opacity-0 group-hover:opacity-100 flex items-center gap-0.5 shrink-0 transition-opacity">
            {/* Add Sub-Page */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onCreateChild(node.id)
              }}
              title="新建子页面"
              className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>

            {/* More actions menu */}
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  setIsMenuOpen(!isMenuOpen)
                }}
                title="更多操作"
                className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors"
              >
                <MoreHorizontal className="w-3.5 h-3.5" />
              </button>

              {isMenuOpen && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute right-0 top-full mt-1 w-36 bg-white rounded-xl shadow-xl border border-slate-200/90 py-1 z-50 text-xs text-slate-700 animate-in fade-in zoom-in-95 duration-100"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false)
                      setIsEditing(true)
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 text-slate-700 hover:bg-slate-50 transition-colors text-left cursor-pointer"
                  >
                    <Edit2 className="w-3.5 h-3.5 text-slate-400" />
                    <span>重命名</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false)
                      setIsEmojiPickerOpen(true)
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 text-slate-700 hover:bg-slate-50 transition-colors text-left cursor-pointer"
                  >
                    <Smile className="w-3.5 h-3.5 text-slate-400" />
                    <span>更换图标</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 text-slate-700 hover:bg-slate-50 transition-colors text-left cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5 text-slate-400" />
                    <span>复制链接</span>
                  </button>
                  <div className="my-1 border-t border-slate-100" />
                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false)
                      onDeleteDoc(node.id, node.title)
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 text-rose-600 hover:bg-rose-50 transition-colors text-left font-medium cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                    <span>删除</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Drop indicator: After */}
      {dropPosition === 'after' && (
        <div className="h-0.5 bg-slate-900 rounded-full mx-2 my-0.5" />
      )}

      {/* Child Nodes */}
      {isExpanded && hasChildren && (
        <div>
          {node.children.map((child) => (
            <DocumentTreeItem
              key={child.id}
              node={child}
              level={level + 1}
              activeDocId={activeDocId}
              expandedIds={expandedIds}
              onToggleExpand={onToggleExpand}
              onSelectDoc={onSelectDoc}
              onCreateChild={onCreateChild}
              onDeleteDoc={onDeleteDoc}
              onRenameDoc={onRenameDoc}
              onChangeIcon={onChangeIcon}
              onDropMove={onDropMove}
              disallowedTargetIds={disallowedTargetIds}
            />
          ))}
        </div>
      )}
    </div>
  )
}
