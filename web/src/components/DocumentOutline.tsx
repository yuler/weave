import React, { useEffect, useState, useRef, useMemo } from 'react'
import type { Editor } from '@tiptap/react'
import { getDocHash, replaceDocHash } from '../utils/route'
import { outlineDepth } from './outlineActive'
import { RailToc, type RailTocItem } from './ui/rail-toc'

export interface OutlineHeading {
  id: string
  text: string
  level: number
  pos: number
}

interface DocumentOutlineProps {
  editor: Editor | null
  title?: string
  containerRef?: React.RefObject<HTMLElement | null>
  onSelectHeading?: (item: RailTocItem) => void
  showSectionHeader?: boolean
}

export const DocumentOutline: React.FC<DocumentOutlineProps> = ({
  editor,
  title = '',
  containerRef,
  onSelectHeading,
  showSectionHeader = true,
}) => {
  const [headings, setHeadings] = useState<OutlineHeading[]>([])
  const appliedHash = useRef<string | null>(null)

  // 1. Extract headings from TipTap doc in real time
  useEffect(() => {
    if (!editor) return

    const extractHeadings = () => {
      const items: OutlineHeading[] = []
      editor.state.doc.descendants((node, pos) => {
        if (node.type.name === 'heading') {
          const text = node.textContent.trim()
          if (text) {
            const blockId = node.attrs.blockId
            const id = blockId ? `block-${blockId}` : `heading-${pos}`

            try {
              const dom = editor.view.nodeDOM(pos)
              if (dom instanceof HTMLElement && !dom.id) {
                dom.id = id
              }
            } catch {
              // Node DOM not yet rendered
            }

            items.push({
              id,
              text,
              level: node.attrs.level || 1,
              pos,
            })
          }
        }
      })
      setHeadings(items)
    }

    extractHeadings()
    editor.on('update', extractHeadings)
    editor.on('selectionUpdate', extractHeadings)

    return () => {
      editor.off('update', extractHeadings)
      editor.off('selectionUpdate', extractHeadings)
    }
  }, [editor])

  // 2. Prepare items for RailToc (Document Title + Headings with normalized depth)
  const tocItems = useMemo<RailTocItem[]>(() => {
    const rawItems: { id: string; label: string; rawDepth: number; pos?: number }[] = []

    if (title && title.trim()) {
      rawItems.push({
        id: 'doc-title',
        label: title.trim(),
        rawDepth: 0,
      })
    }

    for (const h of headings) {
      const depth = outlineDepth(h.level) ?? (h.level <= 1 ? 0 : h.level - 1)
      rawItems.push({
        id: h.id,
        label: h.text,
        rawDepth: depth,
        pos: h.pos,
      })
    }

    if (rawItems.length === 0) return []

    // Normalize depth so topmost items start at depth 0
    const minDepth = Math.min(...rawItems.map((item) => item.rawDepth))
    return rawItems.map((item) => ({
      id: item.id,
      label: item.label,
      depth: Math.max(0, item.rawDepth - minDepth),
    }))
  }, [title, headings])

  // 3. Open shared #heading link once outline items exist
  useEffect(() => {
    const hash = getDocHash()
    if (!hash || !editor || appliedHash.current === hash) return
    const match = tocItems.find((it) => it.id !== 'doc-title' && it.label === hash)
    if (!match) return

    appliedHash.current = hash
    const el = document.getElementById(match.id)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' })
      el.classList.add('heading-focus-highlight')
      setTimeout(() => el.classList.remove('heading-focus-highlight'), 1200)
    }
  }, [editor, tocItems])

  const handleItemClick = (item: RailTocItem) => {
    if (item.id === 'doc-title') {
      appliedHash.current = null
      replaceDocHash(null)
    } else {
      appliedHash.current = item.label
      replaceDocHash(item.label)
    }
    onSelectHeading?.(item)
  }

  return (
    <div className="w-full">
      <RailToc
        items={tocItems}
        containerRef={containerRef}
        title={showSectionHeader ? '大纲' : ''}
        offset={80}
        indent={12}
        onItemClick={handleItemClick}
      />
    </div>
  )
}
