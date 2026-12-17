import React, { useState, useRef, useEffect } from 'react'
import {
  MoreHorizontal,
  Maximize2,
  Minimize2,
  Download,
  FileText,
  Clock,
  Trash2,
  FileCode,
  ListTree,
  Copy,
  Check,
  FolderTree,
  PanelLeft,
} from 'lucide-react'

interface PageMenuProps {
  isFullWidth: boolean
  onToggleFullWidth: () => void
  onExportMarkdown: () => void
  onExportText: () => void
  onExportHtml: () => void
  onDeleteDocument: () => void
  wordCount: number
  characterCount: number
  onToggleOutline?: () => void
  isOutlineOpen?: boolean
  onToggleSidebar?: () => void
  isSidebarOpen?: boolean
  onCopyLink?: () => void
  copied?: boolean
  saveStatus?: 'synced' | 'unsynced' | 'saving' | 'offline'
  isReadOnly?: boolean
  hasSubpages?: boolean
  isSubpagesVisible?: boolean
  onToggleSubpagesVisible?: () => void
}

export const PageMenu: React.FC<PageMenuProps> = ({
  isFullWidth,
  onToggleFullWidth,
  onExportMarkdown,
  onExportText,
  onExportHtml,
  onDeleteDocument,
  wordCount,
  characterCount,
  onToggleOutline,
  isOutlineOpen,
  onToggleSidebar,
  isSidebarOpen,
  onCopyLink,
  copied,
  saveStatus,
  isReadOnly = false,
  hasSubpages = true,
  isSubpagesVisible = true,
  onToggleSubpagesVisible,
}) => {
  const [isOpen, setIsOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsOpen(false)
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleOutside)
      return () => document.removeEventListener('mousedown', handleOutside)
    }
  }, [isOpen])

  // Approx reading time: 300 words per minute
  const readingTimeMinutes = Math.max(1, Math.ceil(wordCount / 300))

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        title="页面设置与导出"
        className="h-8 w-8 rounded-md text-slate-500 hover:text-slate-800 hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer"
      >
        <MoreHorizontal className="w-4 h-4" />
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full mt-1.5 w-60 max-w-[calc(100vw-2rem)] bg-white rounded-xl shadow-xl border border-slate-200/90 py-1.5 z-50 text-slate-700 animate-in fade-in zoom-in-95 duration-100">
          {/* Mobile-only primary actions: Sidebar, Outline, Copy link */}
          <div className="py-1 border-b border-slate-100 sm:hidden">
            {onToggleSidebar && (
              <button
                type="button"
                onClick={() => {
                  onToggleSidebar()
                  setIsOpen(false)
                }}
                className="w-full flex items-center justify-between px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer text-left"
              >
                <div className="flex items-center gap-2.5">
                  <PanelLeft className="w-3.5 h-3.5 text-sky-600" />
                  <span>文档目录</span>
                </div>
                <span className="text-[11px] text-slate-400">{isSidebarOpen ? '已展开' : '查看'}</span>
              </button>
            )}
            {onToggleOutline && (
              <button
                type="button"
                onClick={() => {
                  onToggleOutline()
                  setIsOpen(false)
                }}
                className="w-full flex items-center justify-between px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer text-left"
              >
                <div className="flex items-center gap-2.5">
                  <ListTree className="w-3.5 h-3.5 text-sky-600" />
                  <span>文档大纲</span>
                </div>
                <span className="text-[11px] text-slate-400">{isOutlineOpen ? '已展开' : '查看'}</span>
              </button>
            )}
            {onCopyLink && (
              <button
                type="button"
                onClick={() => {
                  onCopyLink()
                  setIsOpen(false)
                }}
                className="w-full flex items-center justify-between px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer text-left"
              >
                <div className="flex items-center gap-2.5">
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-slate-400" />
                  )}
                  <span>复制文档链接</span>
                </div>
                {copied && <span className="text-[11px] text-emerald-600">已复制</span>}
              </button>
            )}
          </div>

          {/* Subpages directory module toggle: only available in edit mode when document has subpages */}
          {!isReadOnly && hasSubpages && onToggleSubpagesVisible && (
            <div className="flex px-3 py-2 items-center justify-between border-b border-slate-100">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
                <FolderTree
                  className={`w-3.5 h-3.5 ${
                    isSubpagesVisible ? 'text-indigo-600' : 'text-slate-400'
                  }`}
                />
                <span>显示子页面目录</span>
              </div>
              <button
                type="button"
                onClick={onToggleSubpagesVisible}
                aria-label="切换子页面目录显示状态"
                className={`w-9 h-5 flex items-center rounded-full p-0.5 transition-colors cursor-pointer ${
                  isSubpagesVisible ? 'bg-indigo-600 justify-end' : 'bg-slate-200 justify-start'
                }`}
              >
                <span className="w-4 h-4 rounded-full bg-white shadow-xs" />
              </button>
            </div>
          )}

          {/* Layout width switch */}
          <div className="hidden sm:flex px-3 py-2 items-center justify-between border-b border-slate-100">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
              {isFullWidth ? (
                <Minimize2 className="w-3.5 h-3.5 text-indigo-600" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5 text-slate-400" />
              )}
              <span>全宽排版 (Full width)</span>
            </div>
            <button
              type="button"
              onClick={onToggleFullWidth}
              className={`w-9 h-5 flex items-center rounded-full p-0.5 transition-colors cursor-pointer ${
                isFullWidth ? 'bg-indigo-600 justify-end' : 'bg-slate-200 justify-start'
              }`}
            >
              <span className="w-4 h-4 rounded-full bg-white shadow-xs" />
            </button>
          </div>

          {/* Document Stats & Sync Status */}
          <div className="px-3 py-2 border-b border-slate-100 text-[11px] text-slate-500 space-y-1 bg-slate-50/50">
            {saveStatus && (
              <div className="flex items-center justify-between pb-1 mb-1 border-b border-slate-200/60">
                <span className="text-slate-400">同步状态</span>
                <span className="flex items-center gap-1.5 font-medium text-slate-700">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      saveStatus === 'synced'
                        ? 'bg-emerald-500'
                        : saveStatus === 'offline'
                          ? 'bg-rose-500'
                          : 'bg-amber-500'
                    }`}
                  />
                  <span>
                    {saveStatus === 'synced'
                      ? '已保存到服务端'
                      : saveStatus === 'unsynced'
                        ? '未同步到服务端'
                        : saveStatus === 'saving'
                          ? '正在保存中'
                          : '网络已断开'}
                  </span>
                </span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <FileText className="w-3 h-3 text-slate-400" />
                字数统计
              </span>
              <span className="font-mono tabular-nums text-slate-700">{characterCount} 字 / {wordCount} 词</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Clock className="w-3 h-3 text-slate-400" />
                预估阅读
              </span>
              <span className="font-mono tabular-nums text-slate-700">约 {readingTimeMinutes} 分钟</span>
            </div>
          </div>

          {/* Export Options */}
          <div className="py-1 border-b border-slate-100">
            <div className="px-3 py-1 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              导出文档
            </div>
            <button
              type="button"
              onClick={() => {
                onExportMarkdown()
                setIsOpen(false)
              }}
              className="w-full flex items-center gap-2.5 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer text-left"
            >
              <Download className="w-3.5 h-3.5 text-slate-400" />
              <span>导出为 Markdown (.md)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onExportText()
                setIsOpen(false)
              }}
              className="w-full flex items-center gap-2.5 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer text-left"
            >
              <FileText className="w-3.5 h-3.5 text-slate-400" />
              <span>导出为 纯文本 (.txt)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onExportHtml()
                setIsOpen(false)
              }}
              className="w-full flex items-center gap-2.5 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer text-left"
            >
              <FileCode className="w-3.5 h-3.5 text-slate-400" />
              <span>导出为 HTML 网页 (.html)</span>
            </button>
          </div>

          {/* Destructive actions */}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => {
                onDeleteDocument()
                setIsOpen(false)
              }}
              className="w-full flex items-center gap-2.5 px-3 py-1.5 text-xs text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer text-left"
            >
              <Trash2 className="w-3.5 h-3.5 text-rose-500" />
              <span>删除此文档</span>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
