import React, { useMemo, useState } from 'react'
import { Search, X, FilePlus } from 'lucide-react'
import type { Document, DocumentTreeNode } from '../../types'
import { buildDocumentTree, getDescendantIds } from '../../utils/tree'
import { DocumentTreeItem } from './DocumentTreeItem'

interface DocumentTreeProps {
  documents: Document[]
  activeDocId: string | null
  onSelectDoc: (id: string) => void
  onCreateChild: (parentId: string | null) => void
  onDeleteDoc: (id: string, title: string) => void
  onRenameDoc: (id: string, currentTitle: string) => void
  onChangeIcon: (id: string, emoji: string) => void
  onReorder: (items: { id: string; parentId?: string | null; sortOrder: number }[]) => void
}

export const DocumentTree: React.FC<DocumentTreeProps> = ({
  documents,
  activeDocId,
  onSelectDoc,
  onCreateChild,
  onDeleteDoc,
  onRenameDoc,
  onChangeIcon,
  onReorder,
}) => {
  const [searchQuery, setSearchQuery] = useState('')
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => {
    // Default: expand all initially or when active doc changes
    const set = new Set<string>()
    for (const d of documents) {
      if (d.parentId) set.add(d.parentId)
    }
    return set
  })

  // Build tree from documents
  const treeNodes = useMemo(() => buildDocumentTree(documents), [documents])

  // Filter tree nodes when searching
  const filteredTreeNodes = useMemo(() => {
    if (!searchQuery.trim()) return treeNodes

    const query = searchQuery.trim().toLowerCase()

    function filterNode(node: DocumentTreeNode): DocumentTreeNode | null {
      const matchSelf = node.title.toLowerCase().includes(query)
      const filteredChildren: DocumentTreeNode[] = []

      for (const child of node.children) {
        const matchingChild = filterNode(child)
        if (matchingChild) {
          filteredChildren.push(matchingChild)
        }
      }

      if (matchSelf || filteredChildren.length > 0) {
        return {
          ...node,
          children: filteredChildren,
        }
      }
      return null
    }

    const result: DocumentTreeNode[] = []
    for (const root of treeNodes) {
      const filtered = filterNode(root)
      if (filtered) result.push(filtered)
    }
    return result
  }, [treeNodes, searchQuery])

  const handleToggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  // Handle Drag & Drop move
  const handleDropMove = (
    sourceId: string,
    targetId: string,
    position: 'before' | 'inside' | 'after'
  ) => {
    if (sourceId === targetId) return

    // Prevent cycles
    const descendants = getDescendantIds(treeNodes, sourceId)
    if (descendants.has(targetId)) return

    const sourceDoc = documents.find((d) => d.id === sourceId)
    const targetDoc = documents.find((d) => d.id === targetId)
    if (!sourceDoc || !targetDoc) return

    let newParentId: string | null = null
    let targetSiblings: Document[] = []

    if (position === 'inside') {
      newParentId = targetId
      // Expand target node
      setExpandedIds((prev) => new Set(prev).add(targetId))
      targetSiblings = documents
        .filter((d) => d.parentId === newParentId && d.id !== sourceId)
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
      targetSiblings.push(sourceDoc)
    } else {
      newParentId = targetDoc.parentId || null
      targetSiblings = documents
        .filter((d) => (d.parentId || null) === newParentId && d.id !== sourceId)
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))

      const targetIndex = targetSiblings.findIndex((d) => d.id === targetId)
      const insertIndex = position === 'before' ? targetIndex : targetIndex + 1
      targetSiblings.splice(insertIndex >= 0 ? insertIndex : targetSiblings.length, 0, sourceDoc)
    }

    // Reassign sortOrder sequentially
    const reorderedItems = targetSiblings.map((doc, index) => ({
      id: doc.id,
      parentId: newParentId,
      sortOrder: index,
    }))

    onReorder(reorderedItems)
  }

  // Collect disallowed target IDs (source itself and its descendants)
  const disallowedTargetIds = useMemo(() => {
    return new Set<string>()
  }, [])

  return (
    <div className="flex flex-col h-full select-none">
      {/* Search Input */}
      <div className="px-3 pt-2 pb-2">
        <div className="relative flex items-center">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="搜索文档..."
            className="w-full h-8 text-xs pl-8 pr-7 bg-white rounded-md border border-slate-200 focus:outline-none focus:border-slate-400 transition-colors placeholder:text-slate-400 text-slate-800"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2 p-0.5 text-slate-400 hover:text-slate-600 rounded"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Tree Item List */}
      <div className="flex-1 overflow-y-auto px-2 py-1 space-y-0.5 no-scrollbar">
        {filteredTreeNodes.length === 0 ? (
          <div className="text-center py-8 text-xs text-slate-400">
            {searchQuery ? '未找到相关文档' : '暂无文档，点击下方新建'}
          </div>
        ) : (
          filteredTreeNodes.map((node) => (
            <DocumentTreeItem
              key={node.id}
              node={node}
              level={0}
              activeDocId={activeDocId}
              expandedIds={expandedIds}
              onToggleExpand={handleToggleExpand}
              onSelectDoc={onSelectDoc}
              onCreateChild={onCreateChild}
              onDeleteDoc={onDeleteDoc}
              onRenameDoc={onRenameDoc}
              onChangeIcon={onChangeIcon}
              onDropMove={handleDropMove}
              disallowedTargetIds={disallowedTargetIds}
            />
          ))
        )}
      </div>

      {/* New Root Page Button */}
      <div className="p-2 border-t border-slate-200/80">
        <button
          type="button"
          onClick={() => onCreateChild(null)}
          className="w-full h-8 flex items-center justify-center gap-1.5 px-3 text-xs text-slate-700 hover:bg-slate-200/60 hover:text-slate-900 border border-slate-200 bg-white rounded-md transition-colors font-medium cursor-pointer"
        >
          <FilePlus className="w-3.5 h-3.5 text-slate-500" />
          <span>新建根文档</span>
        </button>
      </div>
    </div>
  )
}
