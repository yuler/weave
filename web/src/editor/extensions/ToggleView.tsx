import React from 'react'
import { NodeViewWrapper, NodeViewContent } from '@tiptap/react'
import type { NodeViewProps } from '@tiptap/react'
import { ChevronRight } from 'lucide-react'

export const ToggleView: React.FC<NodeViewProps> = ({ node, updateAttributes }) => {
  const isOpen = node.attrs.open !== false

  const handleToggle = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    updateAttributes({ open: !isOpen })
  }

  return (
    <NodeViewWrapper
      className="notion-toggle my-1.5 group/toggle"
      data-type="toggle"
      data-open={isOpen ? 'true' : 'false'}
    >
      <div className="flex items-start gap-1.5">
        <button
          type="button"
          onClick={handleToggle}
          contentEditable={false}
          className="p-0.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded transition-colors cursor-pointer select-none shrink-0 mt-1"
          title={isOpen ? '点击折叠' : '点击展开'}
        >
          <ChevronRight
            className={`w-3.5 h-3.5 transition-transform duration-150 ${isOpen ? 'rotate-90 text-slate-600' : 'rotate-0'}`}
          />
        </button>

        <div className="flex-1 min-w-0">
          <div className={isOpen ? 'block' : 'hidden'}>
            <NodeViewContent className="toggle-content pl-2.5 border-l border-slate-200/80 ml-0.5 my-0.5 space-y-1" />
          </div>
          {!isOpen && (
            <div
              contentEditable={false}
              onClick={handleToggle}
              className="text-xs text-slate-400 italic py-1 cursor-pointer hover:text-slate-600 select-none"
            >
              已折叠内容 (点击展开)
            </div>
          )}
        </div>
      </div>
    </NodeViewWrapper>
  )
}
