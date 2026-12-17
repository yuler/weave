import React from 'react'
import { PanelLeftClose } from 'lucide-react'
import { Logo } from '../Logo'
import { BUILD_TIME, GIT_HASH } from '../../version'
import type { Document } from '../../types'
import { api } from '../../api'
import { DocumentTree } from './DocumentTree'
import { navigateToHome } from '../../utils/route'

interface SidebarProps {
  isOpen: boolean
  onToggle: () => void
  documents: Document[]
  activeDocId: string | null
  onSelectDoc: (id: string) => void
  onRefreshDocs: () => Promise<void>
}

export const Sidebar: React.FC<SidebarProps> = ({
  isOpen,
  onToggle,
  documents,
  activeDocId,
  onSelectDoc,
  onRefreshDocs,
}) => {
  // Instant silent document creation (Notion-style)
  const handleQuickCreate = async (parentId: string | null) => {
    try {
      const doc = await api.createDocument({
        title: '未命名文档',
        icon: '📄',
        cover: '',
        parentId,
      })
      await onRefreshDocs()
      onSelectDoc(doc.id)
    } catch (err) {
      console.error('Failed to create doc:', err)
    }
  }

  // Inline rename
  const handleRename = async (id: string, newTitle: string) => {
    try {
      await api.updateDocument(id, { title: newTitle.trim() })
      await onRefreshDocs()
    } catch (err) {
      console.error('Failed to rename doc:', err)
    }
  }

  // Icon change
  const handleChangeIcon = async (id: string, emoji: string) => {
    try {
      await api.updateDocument(id, { icon: emoji })
      await onRefreshDocs()
    } catch (err) {
      console.error('Failed to update icon:', err)
    }
  }

  // Delete
  const handleDelete = async (id: string, title: string) => {
    if (!window.confirm(`确定要删除文档「${title || '未命名文档'}」吗？`)) return
    try {
      await api.deleteDocument(id)
      await onRefreshDocs()
      if (activeDocId === id) {
        const remaining = documents.filter((d) => d.id !== id)
        if (remaining.length > 0) {
          onSelectDoc(remaining[0].id)
        } else {
          onSelectDoc('')
        }
      }
    } catch (err) {
      console.error('Failed to delete doc:', err)
    }
  }

  const handleSelectDoc = (id: string) => {
    onSelectDoc(id)
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      onToggle()
    }
  }

  const handleReorder = async (
    items: { id: string; parentId?: string | null; sortOrder: number }[]
  ) => {
    try {
      await api.reorderDocuments(items)
      await onRefreshDocs()
    } catch (err) {
      console.error('Failed to reorder documents:', err)
    }
  }

  return (
    <>
      {/* Mobile Drawer Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-40 md:hidden animate-in fade-in duration-200"
          onClick={onToggle}
          aria-label="关闭侧边栏"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 md:z-30 flex flex-col bg-slate-50/95 backdrop-blur-md border-r border-slate-200 transition-all duration-200 ease-in-out select-none ${
          isOpen ? 'w-72 max-w-[85vw] md:w-64 translate-x-0 shadow-2xl md:shadow-none' : 'w-0 -translate-x-full overflow-hidden'
        }`}
      >
        {/* Workspace Brand Header */}
        <div className="h-14 px-4 flex items-center justify-between border-b border-slate-200 shrink-0">
          <a
            href="/"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey) return
              e.preventDefault()
              navigateToHome()
            }}
            className="flex items-center gap-2.5 group cursor-pointer select-none"
            title="返回 Weave 首页"
          >
            <Logo size={28} className="transition-transform group-hover:scale-110 active:scale-95 duration-200" />
            <div className="flex flex-col">
              <span className="font-semibold text-slate-900 text-sm tracking-tight leading-4 group-hover:text-indigo-600 transition-colors">
                Weave
              </span>
              <span className="text-[11px] text-slate-400 leading-3 mt-0.5">文档工作区</span>
            </div>
          </a>

          <button
            type="button"
            onClick={onToggle}
            title="收起侧边栏"
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors cursor-pointer md:hidden"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        </div>

        {/* Tree List */}
        <div className="flex-1 overflow-hidden">
          <DocumentTree
            documents={documents}
            activeDocId={activeDocId}
            onSelectDoc={handleSelectDoc}
            onCreateChild={handleQuickCreate}
            onDeleteDoc={handleDelete}
            onRenameDoc={handleRename}
            onChangeIcon={handleChangeIcon}
            onReorder={handleReorder}
          />
        </div>

        {/* Sidebar Footer with Version info */}
        <div className="px-3.5 py-2 border-t border-slate-200/80 bg-slate-50 flex items-center justify-between text-[11px] text-slate-400 font-mono shrink-0 select-none">
          <span className="truncate">v{GIT_HASH}</span>
          <span className="truncate text-[10px] text-slate-400">{BUILD_TIME}</span>
        </div>
      </aside>
    </>
  )
}
