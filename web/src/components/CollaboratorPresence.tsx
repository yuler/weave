import React, { useState, useRef, useEffect } from 'react'
import { Users, X, Edit3, BookOpen, Loader2 } from 'lucide-react'
import type { CollaboratorUser } from '../types'
import { UserAvatar } from './UserAvatar'

interface CollaboratorPresenceProps {
  collaborators: CollaboratorUser[]
  maxVisible?: number
  isLoading?: boolean
  className?: string
}

export const CollaboratorPresence: React.FC<CollaboratorPresenceProps> = ({
  collaborators,
  maxVisible = 5,
  isLoading = false,
  className = '',
}) => {
  const [isListOpen, setIsListOpen] = useState(false)
  const [hoveredClientId, setHoveredClientId] = useState<number | null>(null)
  const [isOverflowHovered, setIsOverflowHovered] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  // Close popover when clicking outside or pressing Escape
  useEffect(() => {
    if (!isListOpen) return

    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsListOpen(false)
      }
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsListOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isListOpen])

  // Loading state placeholder before awareness connects
  if (isLoading && (!collaborators || collaborators.length === 0)) {
    return (
      <div className={`flex items-center ${className}`} title="正在同步在线人员...">
        <div className="w-7 h-7 rounded-full bg-slate-100 ring-2 ring-white border border-slate-200/80 shadow-xs flex items-center justify-center animate-pulse">
          <Loader2 className="w-3.5 h-3.5 text-indigo-500 animate-spin" />
        </div>
      </div>
    )
  }

  if (!collaborators || collaborators.length === 0) {
    return null
  }

  const visible = collaborators.slice(0, maxVisible)
  const overflowCount = Math.max(0, collaborators.length - maxVisible)

  return (
    <div ref={containerRef} className={`relative flex items-center ${className}`}>
      {/* Avatar stack */}
      <div
        className="flex items-center -space-x-1.5 focus-within:ring-2 focus-within:ring-indigo-500 rounded-full"
        role="group"
        aria-label="当前文档在线协作者"
      >
        {visible.map((collab) => {
          const isHovered = hoveredClientId === collab.clientId
          const isEditing = collab.mode === 'edit'

          return (
            <div
              key={`${collab.id}-${collab.clientId}`}
              className="relative group"
              onMouseEnter={() => setHoveredClientId(collab.clientId)}
              onMouseLeave={() => setHoveredClientId(null)}
            >
              <button
                type="button"
                onClick={() => setIsListOpen((prev) => !prev)}
                className="relative block rounded-full ring-2 ring-white hover:z-20 hover:scale-105 active:scale-95 transition-transform duration-150 cursor-pointer focus:outline-none"
                aria-label={`${collab.name} (${collab.isCurrentUser ? '本人, ' : ''}${isEditing ? '正在编辑' : '正在阅读'})`}
              >
                <UserAvatar
                  user={collab}
                  className="w-7 h-7 text-[11px] font-semibold"
                />
              </button>

              {/* Compact hover tooltip (desktop only, pops down below header) */}
              {isHovered && !isListOpen && (
                <div
                  className="hidden sm:flex absolute top-full left-1/2 -translate-x-1/2 mt-2 z-50 pointer-events-none animate-in fade-in zoom-in-95 duration-150"
                  role="tooltip"
                >
                  <div className="bg-slate-900/90 text-white backdrop-blur-xs rounded-md shadow-md px-2 py-1 text-[11px] whitespace-nowrap flex items-center gap-1.5 border border-slate-800 select-none">
                    <span className="font-medium max-w-[110px] truncate text-slate-100">
                      {collab.name}
                      {collab.isCurrentUser ? ' (我)' : ''}
                    </span>
                    <span className="text-slate-500">·</span>
                    <span
                      className={`flex items-center gap-1 font-normal ${
                        isEditing ? 'text-emerald-400' : 'text-slate-400'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isEditing ? 'bg-emerald-400 animate-pulse' : 'bg-slate-400'
                        }`}
                      />
                      <span>{isEditing ? '编辑中' : '阅读中'}</span>
                    </span>
                  </div>
                </div>
              )}
            </div>
          )
        })}

        {/* Overflow pill (+N) */}
        {overflowCount > 0 && (
          <div
            className="relative"
            onMouseEnter={() => setIsOverflowHovered(true)}
            onMouseLeave={() => setIsOverflowHovered(false)}
          >
            <button
              type="button"
              onClick={() => setIsListOpen((prev) => !prev)}
              title={`还有 ${overflowCount} 位在线，点击或悬浮查看完整列表`}
              className="relative z-10 flex items-center justify-center h-7 px-1.5 min-w-[28px] rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold ring-2 ring-white transition-colors cursor-pointer select-none"
            >
              +{overflowCount}
            </button>

            {/* Hover tooltip for +N */}
            {isOverflowHovered && !isListOpen && (
              <div
                className="hidden sm:block absolute top-full right-0 mt-2 z-50 pointer-events-none animate-in fade-in zoom-in-95 duration-150"
                role="tooltip"
              >
                <div className="bg-slate-900/90 text-white backdrop-blur-xs rounded-md shadow-md px-2.5 py-1.5 text-[11px] whitespace-nowrap border border-slate-800">
                  <p className="font-medium text-slate-200 mb-1">还有 {overflowCount} 位在线：</p>
                  <div className="space-y-0.5 text-slate-300 max-h-40 overflow-hidden">
                    {collaborators.slice(maxVisible, maxVisible + 8).map((c) => (
                      <div key={c.id} className="flex items-center gap-1.5">
                        <span className="w-1 h-1 rounded-full bg-slate-400" />
                        <span className="truncate max-w-[120px]">{c.name}</span>
                        {c.isCurrentUser && <span className="text-[10px] text-indigo-300">(我)</span>}
                      </div>
                    ))}
                    {collaborators.length > maxVisible + 8 && (
                      <p className="text-[10px] text-slate-400 pt-0.5">...点击查看全部</p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Online collaborators full list popover */}
      {isListOpen && (
        <>
          {/* Mobile backdrop */}
          <div
            className="fixed inset-0 z-40 bg-black/20 backdrop-blur-xs sm:hidden"
            onClick={() => setIsListOpen(false)}
          />

          <div
            className="fixed sm:absolute right-3 left-3 sm:left-auto sm:right-0 top-16 sm:top-full sm:mt-2 w-auto sm:w-72 max-w-sm bg-white rounded-xl shadow-xl border border-slate-200/90 p-3 z-50 animate-in fade-in zoom-in-95 duration-150"
            role="dialog"
            aria-label="在线协作者列表"
          >
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                <Users className="w-3.5 h-3.5 text-indigo-600" />
                <span>当前在线 ({collaborators.length})</span>
              </div>
              <button
                type="button"
                onClick={() => setIsListOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-md hover:bg-slate-100 transition-colors cursor-pointer"
                aria-label="关闭列表"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="max-h-64 overflow-y-auto space-y-1 pr-0.5">
              {collaborators.map((c) => {
                const isEditing = c.mode === 'edit'
                return (
                  <div
                    key={`${c.id}-${c.clientId}`}
                    className="flex items-center justify-between p-1.5 rounded-lg hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <UserAvatar
                        user={c}
                        className="w-7 h-7 text-xs font-medium shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-medium text-slate-800 truncate max-w-[120px]">
                            {c.name}
                          </span>
                          {c.isCurrentUser && (
                            <span className="text-[10px] px-1 py-0.2 bg-indigo-50 text-indigo-600 border border-indigo-100 rounded">
                              我
                            </span>
                          )}
                          {c.isGuest && !c.isCurrentUser && (
                            <span className="text-[10px] px-1 py-0.2 bg-amber-50 text-amber-700 border border-amber-200/60 rounded">
                              访客
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <span
                      className={`text-[11px] px-1.5 py-0.5 rounded-md font-medium shrink-0 flex items-center gap-1 ${
                        isEditing
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-100'
                          : 'bg-slate-100 text-slate-600 border border-slate-200/60'
                      }`}
                    >
                      {isEditing ? (
                        <>
                          <Edit3 className="w-3 h-3 text-emerald-600" />
                          <span>编辑中</span>
                        </>
                      ) : (
                        <>
                          <BookOpen className="w-3 h-3 text-slate-400" />
                          <span>阅读中</span>
                        </>
                      )}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
