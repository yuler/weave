import React, { useEffect, useState, useRef, useCallback } from 'react'
import type { Editor } from '@tiptap/react'
import { getSafeResolvedPos } from './blockHandleUtils'
import {
  Plus,
  GripVertical,
  Repeat,
  Copy,
  ArrowUp,
  ArrowDown,
  Trash2,
  ChevronRight,
  Pilcrow,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  CheckSquare,
  Quote,
  Code2,
  Info,
} from 'lucide-react'

interface BlockHandleProps {
  editor: Editor | null
}

const TURN_INTO_OPTIONS = [
  { id: 'paragraph', title: 'Paragraph', hint: 'Text', icon: Pilcrow },
  { id: 'h1', title: 'Heading 1', hint: '#', icon: Heading1 },
  { id: 'h2', title: 'Heading 2', hint: '##', icon: Heading2 },
  { id: 'h3', title: 'Heading 3', hint: '###', icon: Heading3 },
  { id: 'bulletList', title: 'Bulleted list', hint: '-', icon: List },
  { id: 'orderedList', title: 'Numbered list', hint: '1.', icon: ListOrdered },
  { id: 'taskList', title: 'To-do list', hint: '[]', icon: CheckSquare },
  { id: 'quote', title: 'Quote', hint: '>', icon: Quote },
  { id: 'code', title: 'Code block', hint: '```', icon: Code2 },
  { id: 'callout', title: 'Callout', hint: '[!NOTE]', icon: Info },
  { id: 'toggle', title: 'Toggle', hint: '>', icon: ChevronRight },
]

interface BlockInfo {
  index: number
  startPos: number
  endPos: number
  dom: HTMLElement
  rect: DOMRect
}


const getTopLevelBlocks = (editor: Editor): BlockInfo[] => {
  const { doc } = editor.state
  const editorDom = editor.view.dom
  if (!editorDom) return []

  const blocks: BlockInfo[] = []
  let pos = 0

  for (let i = 0; i < doc.childCount; i++) {
    const node = doc.child(i)
    const nodeSize = node.nodeSize
    const startPos = pos
    const endPos = pos + nodeSize

    let el: HTMLElement | null = null
    try {
      const dom = editor.view.nodeDOM(startPos)
      if (dom instanceof HTMLElement) {
        el = dom
      }
    } catch {
      // fallback
    }

    if (!el && editorDom.children[i] instanceof HTMLElement) {
      el = editorDom.children[i] as HTMLElement
    }

    if (el) {
      const rect = el.getBoundingClientRect()
      if (rect.height > 0) {
        blocks.push({
          index: i,
          startPos,
          endPos,
          dom: el,
          rect,
        })
      }
    }

    pos = endPos
  }

  return blocks
}

interface DropTargetInfo {
  targetIndex: number
  lineTop: number
  lineLeft: number
  lineWidth: number
}

const getDropTarget = (
  blocks: BlockInfo[],
  clientY: number,
  editorRect: DOMRect
): DropTargetInfo => {
  if (blocks.length === 0) {
    return {
      targetIndex: 0,
      lineTop: editorRect.top,
      lineLeft: editorRect.left,
      lineWidth: editorRect.width,
    }
  }

  const defaultLeft = editorRect.left
  const defaultWidth = editorRect.width

  // Before first block
  const firstBlock = blocks[0]
  if (clientY < firstBlock.rect.top + firstBlock.rect.height / 2) {
    return {
      targetIndex: firstBlock.index,
      lineTop: firstBlock.rect.top,
      lineLeft: firstBlock.rect.left || defaultLeft,
      lineWidth: firstBlock.rect.width || defaultWidth,
    }
  }

  // After last block
  const lastBlock = blocks[blocks.length - 1]
  if (clientY > lastBlock.rect.bottom - lastBlock.rect.height / 2) {
    return {
      targetIndex: lastBlock.index + 1,
      lineTop: lastBlock.rect.bottom,
      lineLeft: lastBlock.rect.left || defaultLeft,
      lineWidth: lastBlock.rect.width || defaultWidth,
    }
  }

  // Inside or between blocks
  for (let i = 0; i < blocks.length; i++) {
    const curr = blocks[i]
    const next = blocks[i + 1]

    if (clientY >= curr.rect.top && clientY <= curr.rect.bottom) {
      const mid = curr.rect.top + curr.rect.height / 2
      if (clientY < mid) {
        return {
          targetIndex: curr.index,
          lineTop: curr.rect.top,
          lineLeft: curr.rect.left || defaultLeft,
          lineWidth: curr.rect.width || defaultWidth,
        }
      } else {
        return {
          targetIndex: curr.index + 1,
          lineTop: curr.rect.bottom,
          lineLeft: curr.rect.left || defaultLeft,
          lineWidth: curr.rect.width || defaultWidth,
        }
      }
    }

    if (next && clientY > curr.rect.bottom && clientY < next.rect.top) {
      return {
        targetIndex: next.index,
        lineTop: (curr.rect.bottom + next.rect.top) / 2,
        lineLeft: curr.rect.left || defaultLeft,
        lineWidth: curr.rect.width || defaultWidth,
      }
    }
  }

  return {
    targetIndex: lastBlock.index + 1,
    lineTop: lastBlock.rect.bottom,
    lineLeft: lastBlock.rect.left || defaultLeft,
    lineWidth: lastBlock.rect.width || defaultWidth,
  }
}

export const BlockHandle: React.FC<BlockHandleProps> = ({ editor }) => {
  const [handlePos, setHandlePos] = useState<{ top: number; left: number } | null>(null)
  const [activeNodePos, setActiveNodePos] = useState<number | null>(null)
  const [activeRowRect, setActiveRowRect] = useState<{ top: number; left: number; width: number; height: number } | null>(null)
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [isSubmenuOpen, setIsSubmenuOpen] = useState(false)
  const [menuActiveIndex, setMenuActiveIndex] = useState(0)
  const [submenuActiveIndex, setSubmenuActiveIndex] = useState(0)
  const [isDragging, setIsDragging] = useState(false)
  const [dropIndicator, setDropIndicator] = useState<DropTargetInfo | null>(null)
  const [sourceBlockRect, setSourceBlockRect] = useState<{
    top: number
    left: number
    width: number
    height: number
  } | null>(null)

  const dragSourceIndexRef = useRef<number | null>(null)
  const dropIndicatorRef = useRef<DropTargetInfo | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const submenuRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  // Find the block/row element corresponding to client coordinates
  const findRowElement = useCallback(
    (clientX: number, clientY: number): { row: HTMLElement; pos: number } | null => {
      if (!editor) return null

      const { doc } = editor.state
      // If document is empty or has only one default empty paragraph, do NOT float handle
      const isDefaultEmpty =
        doc.childCount === 0 ||
        (doc.childCount === 1 &&
          doc.child(0).textContent.trim() === '' &&
          doc.child(0).type.name === 'paragraph')
      if (isDefaultEmpty) {
        return null
      }

      const editorElement = editor.view.dom
      if (!editorElement) return null

      const editorRect = editorElement.getBoundingClientRect()
      // Mouse must be horizontally within editor or gutter
      if (clientX < editorRect.left - 60 || clientX > editorRect.right + 20) {
        return null
      }

      const children = Array.from(editorElement.children).filter(
        (c): c is HTMLElement => c instanceof HTMLElement && c.offsetHeight > 0
      )
      if (children.length === 0) return null

      // Vertical range: strictly between top of first block and bottom of last block
      const firstRect = children[0].getBoundingClientRect()
      const lastRect = children[children.length - 1].getBoundingClientRect()
      if (clientY < firstRect.top - 4 || clientY > lastRect.bottom + 4) {
        return null
      }

      for (const child of children) {
        // Ignore table elements: tables have dedicated table controls and grips
        if (
          child.tagName === 'TABLE' ||
          child.classList.contains('tableWrapper') ||
          child.querySelector('table')
        ) {
          continue
        }

        const rect = child.getBoundingClientRect()
        if (clientY >= rect.top && clientY <= rect.bottom) {
          if (child.tagName === 'UL' || child.tagName === 'OL') {
            const listItems = Array.from(child.children).filter(
              (li): li is HTMLElement => li instanceof HTMLElement
            )
            for (const li of listItems) {
              const liRect = li.getBoundingClientRect()
              if (clientY >= liRect.top && clientY <= liRect.bottom) {
                try {
                  const pos = editor.view.posAtDOM(li, 0)
                  return { row: li, pos }
                } catch {
                  return { row: li, pos: 0 }
                }
              }
            }
          }

          try {
            const pos = editor.view.posAtDOM(child, 0)
            return { row: child, pos }
          } catch {
            return { row: child, pos: 0 }
          }
        }
      }

      return null
    },
    [editor]
  )

  useEffect(() => {
    if (!editor) return

    const handleMouseMove = (e: MouseEvent) => {
      if (!editor.isEditable || isMenuOpen || isDragging) return
      if (containerRef.current?.contains(e.target as Node)) {
        return
      }

      // If hovering over a table, do not show block handle (tables have dedicated controls)
      const targetEl = e.target as HTMLElement | null
      if (targetEl?.closest?.('table, .tableWrapper')) {
        setHandlePos(null)
        setActiveNodePos(null)
        setActiveRowRect(null)
        return
      }

      const found = findRowElement(e.clientX, e.clientY)
      if (found) {
        const rowRect = found.row.getBoundingClientRect()
        let topOffset = 2
        if (found.row.tagName === 'H1') topOffset = 6
        else if (found.row.tagName === 'H2') topOffset = 4
        else if (found.row.tagName === 'H3') topOffset = 3

        setHandlePos({
          top: rowRect.top + topOffset,
          left: rowRect.left - 52,
        })
        setActiveNodePos(found.pos)
        setActiveRowRect({
          top: rowRect.top,
          left: rowRect.left,
          width: rowRect.width,
          height: rowRect.height,
        })
      } else {
        setHandlePos(null)
        setActiveNodePos(null)
        setActiveRowRect(null)
      }
    }

    const handleScroll = () => {
      setIsMenuOpen(false)
      setIsSubmenuOpen(false)
      setHandlePos(null)
      setActiveNodePos(null)
      setActiveRowRect(null)
    }

    const handleMouseLeave = () => {
      if (!isMenuOpen && !isDragging) {
        setHandlePos(null)
        setActiveNodePos(null)
        setActiveRowRect(null)
      }
    }

    window.addEventListener('mousemove', handleMouseMove, { passive: true })
    window.addEventListener('scroll', handleScroll, { capture: true, passive: true })
    document.addEventListener('mouseleave', handleMouseLeave)

    return () => {
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('scroll', handleScroll, { capture: true })
      document.removeEventListener('mouseleave', handleMouseLeave)
    }
  }, [editor, isMenuOpen, isDragging, findRowElement])

  // Clear or validate handle on document transactions (typing, deleting, formatting)
  useEffect(() => {
    if (!editor) return

    const handleTransaction = () => {
      if (!isMenuOpen && !isDragging) {
        setHandlePos(null)
        setActiveNodePos(null)
        setActiveRowRect(null)
      } else if (activeNodePos !== null) {
        const safe = getSafeResolvedPos(editor.state.doc, activeNodePos)
        if (!safe) {
          setIsMenuOpen(false)
          setIsSubmenuOpen(false)
          setHandlePos(null)
          setActiveNodePos(null)
          setActiveRowRect(null)
        }
      }
    }

    editor.on('transaction', handleTransaction)
    return () => {
      editor.off('transaction', handleTransaction)
    }
  }, [editor, isMenuOpen, isDragging, activeNodePos])

  // Close context menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        menuRef.current &&
        !menuRef.current.contains(e.target as Node) &&
        !containerRef.current?.contains(e.target as Node) &&
        !submenuRef.current?.contains(e.target as Node)
      ) {
        setIsMenuOpen(false)
        setIsSubmenuOpen(false)
      }
    }
    if (isMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside)
      return () => document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isMenuOpen])

  // Duplicate Block
  const handleDuplicate = useCallback(() => {
    if (!editor || activeNodePos === null) return
    const { doc, tr } = editor.state
    const safe = getSafeResolvedPos(doc, activeNodePos)
    if (!safe) return
    const { index } = safe
    let currentStart = 0
    for (let i = 0; i < index; i++) {
      currentStart += doc.child(i).nodeSize
    }
    const currentNode = doc.child(index)
    const currentEnd = currentStart + currentNode.nodeSize

    tr.insert(currentEnd, currentNode)
    editor.view.dispatch(tr)
    setIsMenuOpen(false)
  }, [editor, activeNodePos])

  // Reorder Block via ProseMirror transaction
  const reorderBlock = useCallback(
    (sourceIndex: number, targetIndex: number) => {
      if (!editor) return
      const { doc, tr } = editor.state
      if (sourceIndex < 0 || sourceIndex >= doc.childCount) return
      if (targetIndex < 0 || targetIndex > doc.childCount) return
      if (targetIndex === sourceIndex || targetIndex === sourceIndex + 1) return

      const sourceNode = doc.child(sourceIndex)

      let sourceStart = 0
      for (let i = 0; i < sourceIndex; i++) {
        sourceStart += doc.child(i).nodeSize
      }
      const sourceEnd = sourceStart + sourceNode.nodeSize

      let targetPos = 0
      for (let i = 0; i < targetIndex; i++) {
        targetPos += doc.child(i).nodeSize
      }

      if (targetPos > sourceEnd) {
        tr.delete(sourceStart, sourceEnd)
        tr.insert(targetPos - sourceNode.nodeSize, sourceNode)
      } else {
        tr.delete(sourceStart, sourceEnd)
        tr.insert(targetPos, sourceNode)
      }

      editor.view.dispatch(tr)
      editor.view.focus()
    },
    [editor]
  )

  // Move Up
  const handleMoveUp = useCallback(() => {
    if (!editor || activeNodePos === null) return
    const safe = getSafeResolvedPos(editor.state.doc, activeNodePos)
    if (!safe) return
    const { index } = safe
    if (index > 0) {
      reorderBlock(index, index - 1)
      setIsMenuOpen(false)
    }
  }, [editor, activeNodePos, reorderBlock])

  // Move Down
  const handleMoveDown = useCallback(() => {
    if (!editor || activeNodePos === null) return
    const safe = getSafeResolvedPos(editor.state.doc, activeNodePos)
    if (!safe) return
    const { index } = safe
    if (index < editor.state.doc.childCount - 1) {
      reorderBlock(index, index + 2)
      setIsMenuOpen(false)
    }
  }, [editor, activeNodePos, reorderBlock])

  // Delete Block
  const handleDelete = useCallback(() => {
    if (!editor || activeNodePos === null) return
    const { doc, tr } = editor.state
    const safe = getSafeResolvedPos(doc, activeNodePos)
    if (!safe) return
    const { index } = safe

    if (doc.childCount <= 1) {
      // If it's the sole block, replace with empty paragraph
      tr.replaceWith(0, doc.content.size, editor.schema.nodes.paragraph.create())
      editor.view.dispatch(tr)
      setIsMenuOpen(false)
      setIsSubmenuOpen(false)
      setHandlePos(null)
      setActiveNodePos(null)
      setActiveRowRect(null)
      return
    }

    let currentStart = 0
    for (let i = 0; i < index; i++) {
      currentStart += doc.child(i).nodeSize
    }
    const currentNode = doc.child(index)
    const currentEnd = currentStart + currentNode.nodeSize

    tr.delete(currentStart, currentEnd)
    editor.view.dispatch(tr)
    setIsMenuOpen(false)
    setIsSubmenuOpen(false)
    setHandlePos(null)
    setActiveNodePos(null)
    setActiveRowRect(null)
  }, [editor, activeNodePos])

  // Drag start handler for the 6-dots handle
  const handleDragStart = (e: React.DragEvent) => {
    if (activeNodePos === null || !editor) return
    const safe = getSafeResolvedPos(editor.state.doc, activeNodePos)
    if (!safe) return
    const sourceIndex = safe.index

    dragSourceIndexRef.current = sourceIndex
    dropIndicatorRef.current = null
    setDropIndicator(null)
    setSourceBlockRect(activeRowRect)
    setIsDragging(true)
    setIsMenuOpen(false)
    setIsSubmenuOpen(false)

    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move'
      e.dataTransfer.setData('text/plain', 'weave-block-drag')
    }
  }

  // Handle window dragover, drop, and dragend during active drag
  useEffect(() => {
    if (!isDragging || !editor) return

    const handleDragOver = (e: DragEvent) => {
      e.preventDefault()
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = 'move'
      }

      const editorDom = editor.view.dom
      if (!editorDom) return

      const blocks = getTopLevelBlocks(editor)
      const editorRect = editorDom.getBoundingClientRect()
      const target = getDropTarget(blocks, e.clientY, editorRect)

      const sourceIndex = dragSourceIndexRef.current
      if (sourceIndex !== null && (target.targetIndex === sourceIndex || target.targetIndex === sourceIndex + 1)) {
        dropIndicatorRef.current = null
        setDropIndicator(null)
      } else {
        dropIndicatorRef.current = target
        setDropIndicator(target)
      }
    }

    const handleDrop = (e: DragEvent) => {
      e.preventDefault()
      e.stopPropagation()

      const sourceIndex = dragSourceIndexRef.current
      const target = dropIndicatorRef.current

      if (sourceIndex !== null && target !== null) {
        reorderBlock(sourceIndex, target.targetIndex)
      }

      setIsDragging(false)
      setDropIndicator(null)
      setSourceBlockRect(null)
      dragSourceIndexRef.current = null
      dropIndicatorRef.current = null
      setHandlePos(null)
    }

    const handleDragEnd = () => {
      setIsDragging(false)
      setDropIndicator(null)
      setSourceBlockRect(null)
      dragSourceIndexRef.current = null
      dropIndicatorRef.current = null
    }

    window.addEventListener('dragover', handleDragOver, { capture: true })
    window.addEventListener('drop', handleDrop, { capture: true })
    window.addEventListener('dragend', handleDragEnd)

    return () => {
      window.removeEventListener('dragover', handleDragOver, { capture: true })
      window.removeEventListener('drop', handleDrop, { capture: true })
      window.removeEventListener('dragend', handleDragEnd)
    }
  }, [isDragging, editor, reorderBlock])

  // Check if current block can move up or down
  const safeInfo =
    activeNodePos !== null && editor ? getSafeResolvedPos(editor.state.doc, activeNodePos) : null
  const canMoveUp = safeInfo ? safeInfo.index > 0 : false
  const canMoveDown =
    safeInfo && editor ? safeInfo.index < editor.state.doc.childCount - 1 : false

  // Turn into handler with blockId preservation
  const handleTurnInto = useCallback(
    (type: string) => {
      if (!editor || activeNodePos === null) return
      const { state } = editor
      if (activeNodePos < 0 || activeNodePos >= state.doc.content.size) return
      let existingBlockId: string | undefined
      try {
        const node = state.doc.nodeAt(activeNodePos)
        existingBlockId = node?.attrs?.blockId
      } catch {
        return
      }

      editor.chain().focus().setTextSelection(activeNodePos)

      switch (type) {
        case 'paragraph':
          editor.chain().setParagraph().run()
          break
        case 'h1':
          editor.chain().toggleHeading({ level: 1 }).run()
          break
        case 'h2':
          editor.chain().toggleHeading({ level: 2 }).run()
          break
        case 'h3':
          editor.chain().toggleHeading({ level: 3 }).run()
          break
        case 'bulletList':
          editor.chain().toggleBulletList().run()
          break
        case 'orderedList':
          editor.chain().toggleOrderedList().run()
          break
        case 'taskList':
          editor.chain().toggleTaskList().run()
          break
        case 'quote':
          editor.chain().toggleBlockquote().run()
          break
        case 'code':
          editor.chain().toggleCodeBlock().run()
          break
        case 'callout':
          ;(editor.chain() as any).setCallout().run()
          break
        case 'toggle':
          ;(editor.chain() as any).setToggle().run()
          break
      }

      // Preserve blockId if existed
      if (existingBlockId) {
        try {
          if (activeNodePos >= 0 && activeNodePos < editor.state.doc.content.size) {
            const updatedNode = editor.state.doc.nodeAt(activeNodePos)
            if (updatedNode && 'blockId' in updatedNode.attrs && updatedNode.attrs.blockId !== existingBlockId) {
              editor.view.dispatch(
                editor.state.tr.setNodeAttribute(activeNodePos, 'blockId', existingBlockId).setMeta('addToHistory', false)
              )
            }
          }
        } catch {
          // ignore
        }
      }

      setIsMenuOpen(false)
      setIsSubmenuOpen(false)
    },
    [editor, activeNodePos]
  )

  // Keyboard navigation within the Block Menu matching allsum.io
  useEffect(() => {
    if (!isMenuOpen || !editor || activeNodePos === null) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isSubmenuOpen) {
        if (e.key === 'ArrowDown') {
          e.preventDefault()
          setSubmenuActiveIndex((prev) => (prev + 1) % TURN_INTO_OPTIONS.length)
        } else if (e.key === 'ArrowUp') {
          e.preventDefault()
          setSubmenuActiveIndex((prev) => (prev - 1 + TURN_INTO_OPTIONS.length) % TURN_INTO_OPTIONS.length)
        } else if (e.key === 'Enter') {
          e.preventDefault()
          const opt = TURN_INTO_OPTIONS[submenuActiveIndex]
          if (opt) handleTurnInto(opt.id)
        } else if (e.key === 'ArrowLeft' || e.key === 'Escape') {
          e.preventDefault()
          setIsSubmenuOpen(false)
        }
        return
      }

      const menuCount = 5
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'ArrowUp') {
        e.preventDefault()
        if (canMoveUp) handleMoveUp()
      } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'ArrowDown') {
        e.preventDefault()
        if (canMoveDown) handleMoveDown()
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault()
        handleDuplicate()
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        setMenuActiveIndex((prev) => (prev + 1) % menuCount)
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setMenuActiveIndex((prev) => (prev - 1 + menuCount) % menuCount)
      } else if (e.key === 'ArrowRight' && menuActiveIndex === 0) {
        e.preventDefault()
        setIsSubmenuOpen(true)
        setSubmenuActiveIndex(0)
      } else if (e.key === 'Enter') {
        e.preventDefault()
        if (menuActiveIndex === 0) {
          setIsSubmenuOpen(true)
          setSubmenuActiveIndex(0)
        } else if (menuActiveIndex === 1) {
          handleDuplicate()
        } else if (menuActiveIndex === 2) {
          if (canMoveUp) handleMoveUp()
        } else if (menuActiveIndex === 3) {
          if (canMoveDown) handleMoveDown()
        } else if (menuActiveIndex === 4) {
          handleDelete()
        }
      } else if (e.key === 'Escape') {
        e.preventDefault()
        setIsMenuOpen(false)
        setIsSubmenuOpen(false)
        editor.view.focus()
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault()
        handleDelete()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [
    isMenuOpen,
    isSubmenuOpen,
    editor,
    activeNodePos,
    menuActiveIndex,
    submenuActiveIndex,
    canMoveUp,
    canMoveDown,
    handleDelete,
    handleDuplicate,
    handleMoveUp,
    handleMoveDown,
    handleTurnInto,
  ])

  if (!editor || !editor.isEditable || !handlePos) return null

  // Allsum.io style insert below: inserts paragraph and adds '/' to open slash commands!
  const handleInsertBelow = () => {
    if (activeNodePos === null || !editor) return
    const { doc, tr } = editor.state
    const safe = getSafeResolvedPos(doc, activeNodePos)
    if (!safe) return
    const { resolved } = safe
    const depth = resolved.depth > 1 ? resolved.depth : 1
    let afterPos: number
    try {
      afterPos = resolved.after(depth)
    } catch {
      afterPos = doc.content.size
    }

    const p = editor.schema.nodes.paragraph.create()
    tr.insert(afterPos, p)
    tr.insertText('/', afterPos + 1)
    editor.view.dispatch(tr)
    editor.commands.setTextSelection(afterPos + 2)
    editor.view.focus()

    setIsMenuOpen(false)
  }

  return (
    <>
      {/* Drop Indicator Line (Notion / allsum style: blue bar with circle anchor) */}
      {dropIndicator && (
        <div
          className="fixed pointer-events-none z-50 flex items-center transition-all duration-75"
          style={{
            top: `${dropIndicator.lineTop - 1}px`,
            left: `${dropIndicator.lineLeft}px`,
            width: `${dropIndicator.lineWidth}px`,
          }}
        >
          <div className="w-2.5 h-2.5 -ml-1 rounded-full bg-blue-600 ring-2 ring-white shadow-xs shrink-0" />
          <div className="h-0.5 flex-1 bg-blue-600 rounded-full shadow-xs" />
        </div>
      )}

      {/* Source Block Highlight while dragging */}
      {isDragging && sourceBlockRect && (
        <div
          className="fixed pointer-events-none z-30 border-2 border-dashed border-blue-400 bg-blue-50/20 rounded-lg transition-all duration-75"
          style={{
            top: `${sourceBlockRect.top - 2}px`,
            left: `${sourceBlockRect.left - 4}px`,
            width: `${sourceBlockRect.width + 8}px`,
            height: `${sourceBlockRect.height + 4}px`,
          }}
        />
      )}

      {/* Active Selected Block Outline (allsum.io clean focused block border) */}
      {isMenuOpen && activeRowRect && (
        <div
          className="fixed pointer-events-none z-30 ring-2 ring-blue-500/80 bg-blue-50/15 rounded-md transition-all duration-75"
          style={{
            top: `${activeRowRect.top - 2}px`,
            left: `${activeRowRect.left - 6}px`,
            width: `${activeRowRect.width + 12}px`,
            height: `${activeRowRect.height + 4}px`,
          }}
        />
      )}

      {/* Gutter Handles (+ and :::) */}
      <div
        ref={containerRef}
        style={{
          top: `${handlePos.top}px`,
          left: `${handlePos.left}px`,
        }}
        className="fixed z-40 flex items-center gap-1 select-none animate-in fade-in duration-75"
      >
        {/* Plus Button: Insert below & open slash menu */}
        <button
          type="button"
          onClick={handleInsertBelow}
          title="在下方插入块（输入 / 查看命令）"
          aria-label="Insert below"
          className="w-5 h-5 flex items-center justify-center rounded hover:bg-slate-200/80 text-slate-400 hover:text-slate-800 transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>

        {/* 6-Dots Button */}
        <div className="relative">
          <button
            type="button"
            draggable
            onDragStart={handleDragStart}
            onClick={(e) => {
              if (e.shiftKey && activeNodePos !== null) {
                // Shift+Click: block selection
                if (activeNodePos >= 0 && activeNodePos < editor.state.doc.content.size) {
                  try {
                    editor.commands.setNodeSelection(activeNodePos)
                  } catch {
                    // ignore
                  }
                }
                return
              }
              setIsMenuOpen(!isMenuOpen)
              setIsSubmenuOpen(false)
              setMenuActiveIndex(0)
            }}
            title="拖动调整顺序 · 点击打开菜单"
            aria-label="Drag to move, click to open block menu"
            className={`w-5 h-5 flex items-center justify-center rounded transition-colors cursor-grab active:cursor-grabbing ${
              isMenuOpen || isDragging
                ? 'bg-slate-200 text-slate-800 shadow-xs'
                : 'bg-transparent hover:bg-slate-200/80 text-slate-400 hover:text-slate-800'
            }`}
          >
            <GripVertical className="w-3.5 h-3.5" />
          </button>

          {/* Context Menu matching allsum.io */}
          {isMenuOpen && (
            <div
              ref={menuRef}
              onClick={(e) => e.stopPropagation()}
              className="absolute left-0 top-full mt-1.5 w-56 bg-white text-slate-700 rounded-xl shadow-xl border border-slate-200/90 p-1 z-50 text-[13px] select-none animate-in fade-in zoom-in-95 duration-100"
            >
              {/* Turn into with Submenu */}
              <div
                className="relative"
                onMouseEnter={() => {
                  setIsSubmenuOpen(true)
                  setMenuActiveIndex(0)
                }}
                onMouseLeave={() => setIsSubmenuOpen(false)}
              >
                <button
                  type="button"
                  onClick={() => setIsSubmenuOpen(!isSubmenuOpen)}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                    menuActiveIndex === 0 ? 'bg-slate-100 text-slate-900 font-medium' : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Repeat className="w-4 h-4 text-slate-500" />
                    <span>转换类型 (Turn into)</span>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                </button>

                {/* Submenu Flyout */}
                {isSubmenuOpen && (
                  <div
                    ref={submenuRef}
                    className="absolute left-full top-0 ml-1.5 w-52 bg-white text-slate-700 rounded-xl shadow-xl border border-slate-200/90 p-1 z-50 text-[13px] max-h-76 overflow-y-auto no-scrollbar animate-in fade-in duration-100 space-y-0.5"
                  >
                    {TURN_INTO_OPTIONS.map((opt, sIdx) => {
                      const Icon = opt.icon
                      const isSubSelected = sIdx === submenuActiveIndex

                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleTurnInto(opt.id)}
                          onMouseEnter={() => setSubmenuActiveIndex(sIdx)}
                          className={`w-full flex items-center justify-between px-2 py-1.5 rounded-lg transition-colors text-left cursor-pointer ${
                            isSubSelected
                              ? 'bg-slate-100 text-slate-900 font-medium'
                              : 'text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <Icon className="w-3.5 h-3.5 text-slate-500" />
                            <span className="text-xs">{opt.title}</span>
                          </div>
                          {opt.hint && (
                            <span className="text-[10px] font-mono text-slate-400">{opt.hint}</span>
                          )}
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>

              {/* Duplicate */}
              <button
                type="button"
                onClick={handleDuplicate}
                onMouseEnter={() => setMenuActiveIndex(1)}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  menuActiveIndex === 1 ? 'bg-slate-100 text-slate-900 font-medium' : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Copy className="w-4 h-4 text-slate-500" />
                  <span>复制块 (Duplicate)</span>
                </div>
                <span className="text-[11px] font-mono text-slate-400">Ctrl+D</span>
              </button>

              {/* Move up */}
              <button
                type="button"
                onClick={handleMoveUp}
                disabled={!canMoveUp}
                onMouseEnter={() => setMenuActiveIndex(2)}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg transition-colors ${
                  !canMoveUp
                    ? 'opacity-40 cursor-not-allowed text-slate-400'
                    : menuActiveIndex === 2
                    ? 'bg-slate-100 text-slate-900 font-medium cursor-pointer'
                    : 'text-slate-700 hover:bg-slate-50 cursor-pointer'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <ArrowUp className="w-4 h-4 text-slate-500" />
                  <span>上移 (Move up)</span>
                </div>
                <span className="text-[11px] font-mono text-slate-400">Ctrl+Shift+↑</span>
              </button>

              {/* Move down */}
              <button
                type="button"
                onClick={handleMoveDown}
                disabled={!canMoveDown}
                onMouseEnter={() => setMenuActiveIndex(3)}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg transition-colors ${
                  !canMoveDown
                    ? 'opacity-40 cursor-not-allowed text-slate-400'
                    : menuActiveIndex === 3
                    ? 'bg-slate-100 text-slate-900 font-medium cursor-pointer'
                    : 'text-slate-700 hover:bg-slate-50 cursor-pointer'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <ArrowDown className="w-4 h-4 text-slate-500" />
                  <span>下移 (Move down)</span>
                </div>
                <span className="text-[11px] font-mono text-slate-400">Ctrl+Shift+↓</span>
              </button>

              {/* Delete */}
              <button
                type="button"
                onClick={handleDelete}
                onMouseEnter={() => setMenuActiveIndex(4)}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer text-rose-600 ${
                  menuActiveIndex === 4 ? 'bg-rose-50 font-medium' : 'hover:bg-rose-50'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Trash2 className="w-4 h-4 text-rose-500" />
                  <span>删除 (Delete)</span>
                </div>
                <span className="text-[11px] font-mono text-rose-400">Del</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </>
  )
}
