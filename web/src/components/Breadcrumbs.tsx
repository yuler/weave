import React from 'react'
import { ChevronRight } from 'lucide-react'
import type { Document } from '../types'

interface BreadcrumbsProps {
  path: Document[]
  onSelectDoc: (id: string) => void
  className?: string
}

export const Breadcrumbs: React.FC<BreadcrumbsProps> = ({ path, onSelectDoc, className = '' }) => {
  if (path.length === 0) return null

  return (
    <nav
      aria-label="Breadcrumb"
      className={`flex items-center gap-0.5 text-xs text-slate-500 overflow-x-auto no-scrollbar py-0.5 min-w-0 ${className}`}
    >
      <div className="flex items-center gap-0.5 flex-nowrap">
        {path.map((item, index) => {
          const isLast = index === path.length - 1
          return (
            <React.Fragment key={item.id}>
              {index > 0 && (
                <ChevronRight className="w-3.5 h-3.5 text-slate-300 shrink-0" />
              )}
              <button
                type="button"
                onClick={() => onSelectDoc(item.id)}
                className={`flex items-center gap-1.5 px-1.5 sm:px-2 py-1 -ml-0.5 rounded-md transition-colors truncate max-w-[120px] sm:max-w-[200px] cursor-pointer shrink-0 ${
                  isLast
                    ? 'text-slate-800 font-medium'
                    : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
                }`}
                title={item.title}
              >
                <span className="shrink-0 text-xs">{item.icon || '📄'}</span>
                <span className="truncate">{item.title || '未命名文档'}</span>
              </button>
            </React.Fragment>
          )
        })}
      </div>
    </nav>
  )
}
