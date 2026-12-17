import React from 'react'
import {
  Folder,
  ChevronRight,
  EyeOff,
  Eye,
  FileText,
} from 'lucide-react'
import type { Document } from '../types'

interface SubpagesModuleProps {
  parentDoc: Document
  subpages: Document[]
  allDocuments: Document[]
  isVisible: boolean
  isReadOnly?: boolean
  hasParentContent?: boolean
  onToggleVisible: () => void
  onSelectDoc: (id: string) => void
  onCreateSubpage?: () => void
}

export const SubpagesModule: React.FC<SubpagesModuleProps> = ({
  parentDoc: _parentDoc,
  subpages,
  allDocuments,
  isVisible,
  isReadOnly = false,
  hasParentContent = false,
  onToggleVisible,
  onSelectDoc,
  onCreateSubpage: _onCreateSubpage,
}) => {
  // If there are no subpages, don't render the module at all
  if (subpages.length === 0) {
    return null
  }

  // If hidden:
  // In read mode: render nothing (no controls)
  // In edit mode: render a compact inline toggle to unhide
  if (!isVisible) {
    if (isReadOnly) return null

    return (
      <div
        className={`${
          hasParentContent ? 'mt-8 pt-2' : 'mt-1 pt-1'
        } border-t border-slate-100 flex items-center justify-between text-xs text-slate-400`}
      >
        <button
          type="button"
          onClick={onToggleVisible}
          className="inline-flex items-center gap-1.5 py-1 px-2 rounded text-xs text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          title="点击重新显示子页面"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>显示子页面 ({subpages.length})</span>
        </button>
      </div>
    )
  }

  return (
    <section
      aria-label="子页面目录"
      className={
        hasParentContent
          ? 'mt-8 pt-4 border-t border-slate-200/80'
          : 'mt-1 pt-2 border-t border-slate-100'
      }
    >
      {/* Header: only show actions in edit mode */}
      <div className="flex items-center justify-between py-1 select-none text-xs text-slate-400 font-medium mb-1">
        <span className="flex items-center gap-1 text-slate-500">
          <span>子页面</span>
          <span className="text-slate-400">({subpages.length})</span>
        </span>

        {!isReadOnly && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleVisible}
              className="text-xs text-slate-400 hover:text-slate-600 flex items-center gap-0.5 cursor-pointer py-0.5 px-1 rounded hover:bg-slate-100 transition-colors"
              title="隐藏子页面列表"
            >
              <EyeOff className="w-3.5 h-3.5" />
              <span>隐藏</span>
            </button>
          </div>
        )}
      </div>

      {/* Subpages Linear List (Notion standard page links) */}
      <div className="space-y-0.5">
        {subpages.map((child) => {
          const childSubCount = allDocuments.filter((d) => d.parentId === child.id).length
          const isChildDirectory = childSubCount > 0

          return (
            <div
              key={child.id}
              onClick={() => onSelectDoc(child.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onSelectDoc(child.id)
                }
              }}
              className="group flex items-center gap-2 py-1 px-1.5 -mx-1.5 rounded hover:bg-slate-100 transition-colors cursor-pointer select-none text-sm text-slate-700 hover:text-slate-900"
              title={
                isChildDirectory
                  ? `进入目录「${child.title || '未命名文档'}」（含 ${childSubCount} 个子页面）`
                  : `打开文档「${child.title || '未命名文档'}」`
              }
            >
              {/* Icon */}
              <span className="text-base shrink-0 w-5 flex items-center justify-center text-slate-500">
                {child.icon ? (
                  child.icon
                ) : isChildDirectory ? (
                  <Folder className="w-4 h-4 text-slate-400 group-hover:text-amber-600 transition-colors" />
                ) : (
                  <FileText className="w-4 h-4 text-slate-400 group-hover:text-slate-600 transition-colors" />
                )}
              </span>

              {/* Title */}
              <span className="truncate border-b border-transparent group-hover:border-slate-300">
                {child.title || '未命名文档'}
              </span>

              {/* Directory arrow / count */}
              {isChildDirectory && (
                <span className="text-xs text-slate-400 ml-auto shrink-0 flex items-center gap-0.5">
                  <span>{childSubCount}</span>
                  <ChevronRight className="w-3 h-3 text-slate-300 group-hover:text-slate-400" />
                </span>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}
