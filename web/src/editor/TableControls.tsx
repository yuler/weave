import React, { useEffect, useState, useRef, useCallback } from 'react'
import type { Editor } from '@tiptap/react'
import type { Node as PMNode } from '@tiptap/pm/model'
import {
  TableMap,
  removeRow,
  removeColumn,
  addRow,
  addColumn,
  moveTableRow,
  moveTableColumn,
  CellSelection,
} from '@tiptap/pm/tables'
import {
  MoreHorizontal,
  Plus,
  Trash2,
  Copy,
  Eraser,
  AlignLeft,
  AlignCenter,
  AlignRight,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Check,
  Rows,
  Columns,
} from 'lucide-react'

interface TableControlsProps {
  editor: Editor | null
}

const ToggleSwitch: React.FC<{ checked: boolean; onChange: () => void }> = ({
  checked,
  onChange,
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={(e) => {
      e.stopPropagation()
      onChange()
    }}
    className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
      checked ? 'bg-blue-600' : 'bg-slate-200'
    }`}
  >
    <span
      className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
        checked ? 'translate-x-4' : 'translate-x-0'
      }`}
    />
  </button>
)

// Reusable SVG icons for context menu matching Notion table icons
const InsertRowAboveIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
    <rect x="2" y="8" width="12" height="6" rx="1" strokeWidth="1.2" />
    <path d="M8 5V1M5 3.5l3-2.5 3 2.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

const InsertRowBelowIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
    <rect x="2" y="2" width="12" height="6" rx="1" strokeWidth="1.2" />
    <path d="M8 11v4M5 12.5l3 2.5 3-2.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

const InsertColLeftIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
    <rect x="8" y="2" width="6" height="12" rx="1" strokeWidth="1.2" />
    <path d="M5 8H1M3.5 5L1 8l2.5 3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

const InsertColRightIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
    <rect x="2" y="2" width="6" height="12" rx="1" strokeWidth="1.2" />
    <path d="M11 8h4M12.5 5l2.5 3-2.5 3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

const FILL_COLORS = [
  { label: 'Default', value: null, dotColor: null },
  { label: 'Gray', value: '#f1f5f9', dotColor: '#94a3b8' },
  { label: 'Yellow', value: '#fef9c3', dotColor: '#facc15' },
  { label: 'Green', value: '#dcfce7', dotColor: '#4ade80' },
  { label: 'Blue', value: '#e0f2fe', dotColor: '#60a5fa' },
  { label: 'Red', value: '#ffe4e6', dotColor: '#f87171' },
  { label: 'Purple', value: '#f3e8ff', dotColor: '#c084fc' },
]

interface RowInfo {
  index: number
  rect: DOMRect
}

interface ColInfo {
  index: number
  rect: DOMRect
}

const areRectsEqual = (a: DOMRect | null, b: DOMRect | null): boolean => {
  if (a === b) return true
  if (!a || !b) return false
  return (
    Math.round(a.top) === Math.round(b.top) &&
    Math.round(a.left) === Math.round(b.left) &&
    Math.round(a.width) === Math.round(b.width) &&
    Math.round(a.height) === Math.round(b.height)
  )
}

export const TableControls: React.FC<TableControlsProps> = ({ editor }) => {
  const [isVisible, setIsVisible] = useState(false)
  const [isHoveringTable, setIsHoveringTable] = useState(false)
  const [tableRect, setTableRect] = useState<DOMRect | null>(null)
  const [rowInfos, setRowInfos] = useState<RowInfo[]>([])
  const [colInfos, setColInfos] = useState<ColInfo[]>([])
  const [activeRowIndex, setActiveRowIndex] = useState<number>(0)
  const [activeColIndex, setActiveColIndex] = useState<number>(0)

  // Menus
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [isRowMenuOpen, setIsRowMenuOpen] = useState(false)
  const [isColMenuOpen, setIsColMenuOpen] = useState(false)
  const [isCellMenuOpen, setIsCellMenuOpen] = useState(false)

  const [rowMenuPos, setRowMenuPos] = useState<{ top: number; left: number } | null>(null)
  const [colMenuPos, setColMenuPos] = useState<{ top: number; left: number } | null>(null)
  const [cellMenuPos, setCellMenuPos] = useState<{ top: number; left: number } | null>(null)

  // Drag states
  const [dragRow, setDragRow] = useState<{ from: number; target: number } | null>(null)
  const [dragCol, setDragCol] = useState<{ from: number; target: number } | null>(null)

  // Header states
  const [hasHeaderRow, setHasHeaderRow] = useState(false)
  const [hasHeaderCol, setHasHeaderCol] = useState(false)
  const [copied, setCopied] = useState(false)

  const isMenuOrDragActiveRef = useRef(false)
  useEffect(() => {
    isMenuOrDragActiveRef.current =
      isMenuOpen || isRowMenuOpen || isColMenuOpen || isCellMenuOpen || !!dragRow || !!dragCol
  }, [isMenuOpen, isRowMenuOpen, isColMenuOpen, isCellMenuOpen, dragRow, dragCol])

  const menuRef = useRef<HTMLDivElement>(null)
  const rowMenuRef = useRef<HTMLDivElement>(null)
  const colMenuRef = useRef<HTMLDivElement>(null)
  const cellMenuRef = useRef<HTMLDivElement>(null)
  const currentTableElRef = useRef<HTMLTableElement | null>(null)
  const lastKnownTablePosRef = useRef<number | null>(null)

  // Find table PM node and TableMap
  const findTableData = useCallback(() => {
    if (!editor) return null
    const { state } = editor
    const { $from } = state.selection

    // 1. Check current selection hierarchy
    for (let d = $from.depth; d > 0; d--) {
      const node = $from.node(d)
      if (node.type.name === 'table') {
        const tablePos = $from.before(d)
        const tableStart = $from.start(d)
        const map = TableMap.get(node)
        lastKnownTablePosRef.current = tablePos
        return { table: node, tableStart, tablePos, map }
      }
    }

    // 2. Resolve from table DOM element
    if (currentTableElRef.current && currentTableElRef.current.isConnected) {
      try {
        const pos = editor.view.posAtDOM(currentTableElRef.current, 0)
        const $pos = state.doc.resolve(pos)
        for (let d = $pos.depth; d >= 0; d--) {
          if ($pos.node(d).type.name === 'table') {
            const node = $pos.node(d)
            const tablePos = $pos.before(d)
            const tableStart = $pos.start(d)
            const map = TableMap.get(node)
            lastKnownTablePosRef.current = tablePos
            return { table: node, tableStart, tablePos, map }
          }
        }
      } catch {
        // ignore
      }
    }

    // 3. Check last known table pos
    if (lastKnownTablePosRef.current !== null && lastKnownTablePosRef.current < state.doc.content.size) {
      const node = state.doc.nodeAt(lastKnownTablePosRef.current)
      if (node && node.type.name === 'table') {
        return {
          table: node,
          tableStart: lastKnownTablePosRef.current + 1,
          tablePos: lastKnownTablePosRef.current,
          map: TableMap.get(node),
        }
      }
    }

    // 4. Fallback search document
    const holder: { current: { table: any; tableStart: number; tablePos: number; map: any } | null } = { current: null }
    state.doc.descendants((node, pos) => {
      if (node.type.name === 'table') {
        const item = {
          table: node,
          tableStart: pos + 1,
          tablePos: pos,
          map: TableMap.get(node),
        }
        if (currentTableElRef.current) {
          try {
            const dom = editor.view.nodeDOM(pos)
            if (dom === currentTableElRef.current || (dom instanceof Element && dom.contains(currentTableElRef.current))) {
              holder.current = item
              return false
            }
          } catch {
            // ignore
          }
        }
        if (!holder.current) holder.current = item
      }
      return true
    })
    if (holder.current) {
      lastKnownTablePosRef.current = holder.current.tablePos
      return holder.current
    }

    return null
  }, [editor])

  const getTableRect = (table: any, tableStart: number, map: any) => ({
    left: 0,
    top: 0,
    right: map.width,
    bottom: map.height,
    table,
    tableStart,
    map,
  })

  const updateHeaderStates = useCallback(() => {
    const tableData = findTableData()
    if (!tableData) return
    const { table } = tableData

    let isRow = false
    let isCol = false
    if (table.childCount > 0) {
      const firstRow = table.child(0)
      if (firstRow.childCount > 0 && firstRow.child(0).type.name === 'tableHeader') {
        isRow = true
      }
    }
    if (table.childCount > 1) {
      const secondRow = table.child(1)
      if (secondRow.childCount > 0 && secondRow.child(0).type.name === 'tableHeader') {
        isCol = true
      }
    } else if (table.childCount === 1) {
      isCol = isRow
    }
    setHasHeaderRow(isRow)
    setHasHeaderCol(isCol)
  }, [findTableData])

  const updatePositions = useCallback(() => {
    if (!editor) {
      setIsVisible(false)
      return
    }

    const { state, view } = editor
    let tableEl: HTMLTableElement | null = null

    // 1. Try from selection
    try {
      const dom = view.domAtPos(state.selection.from).node
      const el = dom instanceof Element ? dom : dom.parentElement
      tableEl = el?.closest('table') ?? null
    } catch {
      tableEl = null
    }

    // 2. Try from currentTableElRef
    if (!tableEl && currentTableElRef.current?.isConnected) {
      tableEl = currentTableElRef.current
    }

    // 3. Fallback: find any table in the editor document
    if (!tableEl && view.dom) {
      tableEl = view.dom.querySelector('table')
    }

    if (!tableEl) {
      setIsVisible(false)
      currentTableElRef.current = null
      return
    }

    currentTableElRef.current = tableEl
    const tRect = tableEl.getBoundingClientRect()
    setTableRect((prev) => (areRectsEqual(prev, tRect) ? prev : tRect))

    // Calculate row rectangles
    const trEls = Array.from(tableEl.querySelectorAll('tr'))
    const rInfos: RowInfo[] = trEls.map((tr, idx) => ({
      index: idx,
      rect: tr.getBoundingClientRect(),
    }))
    setRowInfos((prev) => {
      if (
        prev.length === rInfos.length &&
        prev.every((p, i) => areRectsEqual(p.rect, rInfos[i].rect))
      ) {
        return prev
      }
      return rInfos
    })

    // Calculate col rectangles
    const cInfos: ColInfo[] = []
    if (trEls.length > 0) {
      const cells = Array.from(trEls[0].children) as HTMLElement[]
      cells.forEach((cell, idx) => {
        cInfos.push({
          index: idx,
          rect: cell.getBoundingClientRect(),
        })
      })
    }
    setColInfos((prev) => {
      if (
        prev.length === cInfos.length &&
        prev.every((p, i) => areRectsEqual(p.rect, cInfos[i].rect))
      ) {
        return prev
      }
      return cInfos
    })

    setIsVisible(true)
    updateHeaderStates()
  }, [
    editor,
    updateHeaderStates,
  ])

  useEffect(() => {
    if (!editor) return

    updatePositions()
    editor.on('selectionUpdate', updatePositions)
    editor.on('transaction', updatePositions)

    const handleScroll = () => {
      setIsMenuOpen(false)
      setIsRowMenuOpen(false)
      setIsColMenuOpen(false)
      setIsCellMenuOpen(false)
      updatePositions()
    }

    // Hover tracker: tracks hover state and active row/col
    const handleMouseMove = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null
      if (!target) return

      // Don't switch or hide while any menu is open or during drag
      if (isMenuOrDragActiveRef.current) {
        return
      }

      // If hovering table control overlay buttons, keep alive
      if (target.closest('[data-table-control]')) {
        setIsHoveringTable(true)
        return
      }

      // Check if mouse is directly over a table in ProseMirror
      const table = target.closest('.ProseMirror table') as HTMLTableElement | null
      if (table) {
        setIsHoveringTable(true)
        if (table !== currentTableElRef.current) {
          currentTableElRef.current = table
          updatePositions()
        }
        const tr = target.closest('tr')
        const cell = target.closest('td, th')
        if (tr) {
          const trEls = Array.from(table.querySelectorAll('tr'))
          const rIdx = trEls.indexOf(tr)
          if (rIdx >= 0) setActiveRowIndex(rIdx)
          if (cell) {
            const cIdx = Array.from(tr.children).indexOf(cell)
            if (cIdx >= 0) setActiveColIndex(cIdx)
          }
        }
        return
      }

      setIsHoveringTable(false)
      // NOTE: Always keep controls visible whenever table exists in doc
    }

    // Right-click Context Menu on table cells
    const handleContextMenu = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null
      const cell = target?.closest('.ProseMirror table td, .ProseMirror table th') as HTMLTableCellElement | null
      if (!cell) return
      const table = cell.closest('table')
      if (!table) return

      e.preventDefault()
      e.stopPropagation()

      const tr = cell.closest('tr')
      if (!tr) return
      const trEls = Array.from(table.querySelectorAll('tr'))
      const rIdx = trEls.indexOf(tr)
      const cIdx = Array.from(tr.children).indexOf(cell)
      if (rIdx < 0 || cIdx < 0) return

      currentTableElRef.current = table
      setActiveRowIndex(rIdx)
      setActiveColIndex(cIdx)
      updatePositions()

      // Clamp context menu inside viewport
      const menuWidth = 224
      const menuHeight = 360
      const left = Math.min(e.clientX, window.innerWidth - menuWidth - 12)
      const top = Math.min(e.clientY, window.innerHeight - menuHeight - 12)

      setCellMenuPos({ left: Math.max(12, left), top: Math.max(12, top) })
      setIsCellMenuOpen(true)
      setIsColMenuOpen(false)
      setIsRowMenuOpen(false)
      setIsMenuOpen(false)
    }

    window.addEventListener('scroll', handleScroll, true)
    window.addEventListener('resize', updatePositions)
    window.addEventListener('mousemove', handleMouseMove, { passive: true })
    document.addEventListener('contextmenu', handleContextMenu)

    // Observe DOM changes and size changes so table controls appear immediately on mount & load
    let observer: MutationObserver | null = null
    let ro: ResizeObserver | null = null
    if (editor.view?.dom) {
      observer = new MutationObserver(() => {
        updatePositions()
      })
      observer.observe(editor.view.dom, { childList: true, subtree: true, attributes: true })

      ro = new ResizeObserver(() => {
        updatePositions()
      })
      ro.observe(editor.view.dom)
    }

    const t1 = setTimeout(updatePositions, 50)
    const t2 = setTimeout(updatePositions, 150)
    const t3 = setTimeout(updatePositions, 400)
    const t4 = setTimeout(updatePositions, 1000)

    return () => {
      editor.off('selectionUpdate', updatePositions)
      editor.off('transaction', updatePositions)
      window.removeEventListener('scroll', handleScroll, true)
      window.removeEventListener('resize', updatePositions)
      window.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('contextmenu', handleContextMenu)
      observer?.disconnect()
      ro?.disconnect()
      clearTimeout(t1)
      clearTimeout(t2)
      clearTimeout(t3)
      clearTimeout(t4)
    }
  }, [editor, updatePositions])

  // Close menus when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node
      if (isMenuOpen && menuRef.current && !menuRef.current.contains(target)) {
        setIsMenuOpen(false)
      }
      if (isRowMenuOpen && rowMenuRef.current && !rowMenuRef.current.contains(target)) {
        setIsRowMenuOpen(false)
      }
      if (isColMenuOpen && colMenuRef.current && !colMenuRef.current.contains(target)) {
        setIsColMenuOpen(false)
      }
      if (isCellMenuOpen && cellMenuRef.current && !cellMenuRef.current.contains(target)) {
        setIsCellMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [isMenuOpen, isRowMenuOpen, isColMenuOpen, isCellMenuOpen])

  // --- Row operations ---
  const handleSelectRow = (rowIndex: number) => {
    if (!editor) return
    const tableData = findTableData()
    if (!tableData) return
    const { tableStart, map } = tableData
    try {
      const anchorPos = tableStart + map.map[rowIndex * map.width]
      const headPos = tableStart + map.map[rowIndex * map.width + (map.width - 1)]
      const sel = CellSelection.create(editor.state.doc, anchorPos, headPos)
      const tr = editor.state.tr.setSelection(sel)
      editor.view.dispatch(tr)
    } catch {
      // fallback
    }
  }

  const handleAddRow = (rowIndex: number, after: boolean) => {
    setIsRowMenuOpen(false)
    setIsCellMenuOpen(false)
    setIsMenuOpen(false)
    if (!editor) return
    const tableData = findTableData()
    if (!tableData) return
    const { table, tableStart, map } = tableData

    const targetRow = after ? rowIndex + 1 : rowIndex
    const tr = editor.state.tr
    addRow(tr, getTableRect(table, tableStart, map), targetRow)
    editor.view.dispatch(tr)
    editor.view.focus()
    setTimeout(updatePositions, 30)
  }

  const handleDeleteRow = (rowIndex?: number) => {
    setIsRowMenuOpen(false)
    setIsCellMenuOpen(false)
    setIsMenuOpen(false)
    if (!editor) return
    const tableData = findTableData()
    if (!tableData) return
    const { table, tableStart, tablePos, map } = tableData

    const targetRow = typeof rowIndex === 'number' ? rowIndex : activeRowIndex
    if (targetRow < 0 || targetRow >= map.height) return

    if (map.height <= 1) {
      // Deleting last row deletes entire table
      const tr = editor.state.tr
      tr.delete(tablePos, tablePos + table.nodeSize)
      editor.view.dispatch(tr)
      editor.view.focus()
      setIsVisible(false)
      return
    }

    try {
      const tr = editor.state.tr
      removeRow(tr, getTableRect(table, tableStart, map), targetRow)
      editor.view.dispatch(tr)
      setActiveRowIndex((prev) => Math.max(0, Math.min(prev, map.height - 2)))
      editor.view.focus()
      setTimeout(updatePositions, 30)
    } catch {
      editor.chain().focus().deleteRow().run()
      setTimeout(updatePositions, 30)
    }
  }

  const handleDuplicateRow = (rowIndex?: number) => {
    setIsRowMenuOpen(false)
    setIsCellMenuOpen(false)
    setIsMenuOpen(false)
    if (!editor) return
    const tableData = findTableData()
    if (!tableData) return
    const { table, tableStart, map } = tableData

    const targetRow = typeof rowIndex === 'number' ? rowIndex : activeRowIndex
    if (targetRow < 0 || targetRow >= map.height) return

    const tr = editor.state.tr
    try {
      let rowOffset = 0
      for (let i = 0; i < targetRow; i++) rowOffset += table.child(i).nodeSize
      const nextRowPos = tableStart + rowOffset + table.child(targetRow).nodeSize
      tr.insert(nextRowPos, table.child(targetRow))
    } catch {
      addRow(tr, getTableRect(table, tableStart, map), targetRow + 1)
    }

    editor.view.dispatch(tr)
    editor.view.focus()
    setTimeout(updatePositions, 30)
  }

  const handleClearRow = (rowIndex?: number) => {
    setIsRowMenuOpen(false)
    setIsCellMenuOpen(false)
    setIsMenuOpen(false)
    if (!editor) return
    const tableData = findTableData()
    if (!tableData) return
    const { table, tableStart, map } = tableData

    const targetRow = typeof rowIndex === 'number' ? rowIndex : activeRowIndex
    const tr = editor.state.tr
    const p = editor.schema.nodes.paragraph.create()
    for (let c = 0; c < map.width; c++) {
      const cellPos = map.map[targetRow * map.width + c]
      const cellNode = table.nodeAt(cellPos)
      if (cellNode) {
        const from = tableStart + cellPos + 1
        const to = from + cellNode.content.size
        tr.replaceWith(from, to, p)
      }
    }
    editor.view.dispatch(tr)
    editor.view.focus()
  }

  const handleMoveRow = (rowIndex: number, direction: -1 | 1) => {
    if (!editor) return
    const tableData = findTableData()
    if (!tableData) return
    const { tableStart, map } = tableData
    const targetRow = rowIndex + direction
    if (targetRow < 0 || targetRow >= map.height) return

    const cellPos = tableStart + map.map[rowIndex * map.width]
    moveTableRow({
      from: rowIndex,
      to: targetRow,
      pos: cellPos,
    })(editor.state, editor.view.dispatch)

    setActiveRowIndex(targetRow)
    setIsRowMenuOpen(false)
    editor.view.focus()
    setTimeout(updatePositions, 30)
  }

  // --- Column operations ---
  const handleSelectCol = (colIndex: number) => {
    if (!editor) return
    const tableData = findTableData()
    if (!tableData) return
    const { tableStart, map } = tableData
    try {
      const anchorPos = tableStart + map.map[colIndex]
      const headPos = tableStart + map.map[(map.height - 1) * map.width + colIndex]
      const sel = CellSelection.create(editor.state.doc, anchorPos, headPos)
      const tr = editor.state.tr.setSelection(sel)
      editor.view.dispatch(tr)
    } catch {
      // fallback
    }
  }

  const handleAddColumn = (colIndex: number, after: boolean) => {
    setIsColMenuOpen(false)
    setIsCellMenuOpen(false)
    setIsMenuOpen(false)
    if (!editor) return
    const tableData = findTableData()
    if (!tableData) return
    const { table, tableStart, map } = tableData

    const targetCol = after ? colIndex + 1 : colIndex
    const tr = editor.state.tr
    addColumn(tr, getTableRect(table, tableStart, map), targetCol)
    editor.view.dispatch(tr)
    editor.view.focus()
    setTimeout(updatePositions, 30)
  }

  const handleDeleteColumn = (colIndex?: number) => {
    setIsColMenuOpen(false)
    setIsCellMenuOpen(false)
    setIsMenuOpen(false)
    if (!editor) return
    const tableData = findTableData()
    if (!tableData) return
    const { table, tableStart, tablePos, map } = tableData

    const targetCol = typeof colIndex === 'number' ? colIndex : activeColIndex
    if (targetCol < 0 || targetCol >= map.width) return

    if (map.width <= 1) {
      // Deleting last column deletes entire table
      const tr = editor.state.tr
      tr.delete(tablePos, tablePos + table.nodeSize)
      editor.view.dispatch(tr)
      editor.view.focus()
      setIsVisible(false)
      return
    }

    try {
      const tr = editor.state.tr
      removeColumn(tr, getTableRect(table, tableStart, map), targetCol)
      editor.view.dispatch(tr)
      setActiveColIndex((prev) => Math.max(0, Math.min(prev, map.width - 2)))
      editor.view.focus()
      setTimeout(updatePositions, 30)
    } catch {
      editor.chain().focus().deleteColumn().run()
      setTimeout(updatePositions, 30)
    }
  }

  const handleDuplicateColumn = (colIndex?: number) => {
    setIsColMenuOpen(false)
    setIsCellMenuOpen(false)
    setIsMenuOpen(false)
    if (!editor) return
    const tableData = findTableData()
    if (!tableData) return
    const { table, tableStart, map } = tableData

    const targetCol = typeof colIndex === 'number' ? colIndex : activeColIndex
    if (targetCol < 0 || targetCol >= map.width) return

    const tr = editor.state.tr
    addColumn(tr, getTableRect(table, tableStart, map), targetCol + 1)
    editor.view.dispatch(tr)

    const updatedData = findTableData()
    if (updatedData) {
      const uTr = editor.state.tr
      const newMap = updatedData.map
      const newTable = updatedData.table
      for (let r = 0; r < newMap.height; r++) {
        const srcPos = map.map[r * map.width + targetCol]
        const srcCell = table.nodeAt(srcPos)
        const dstPos = newMap.map[r * newMap.width + (targetCol + 1)]
        const dstCell = newTable.nodeAt(dstPos)
        if (srcCell && dstCell && srcCell.content.size > 0) {
          const from = updatedData.tableStart + dstPos + 1
          const to = from + dstCell.content.size
          uTr.replaceWith(from, to, srcCell.content)
        }
      }
      editor.view.dispatch(uTr)
    }

    editor.view.focus()
    setTimeout(updatePositions, 30)
  }

  const handleClearColumn = (colIndex?: number) => {
    setIsColMenuOpen(false)
    setIsCellMenuOpen(false)
    setIsMenuOpen(false)
    if (!editor) return
    const tableData = findTableData()
    if (!tableData) return
    const { table, tableStart, map } = tableData

    const targetCol = typeof colIndex === 'number' ? colIndex : activeColIndex
    const tr = editor.state.tr
    const p = editor.schema.nodes.paragraph.create()
    for (let r = 0; r < map.height; r++) {
      const cellPos = map.map[r * map.width + targetCol]
      const cellNode = table.nodeAt(cellPos)
      if (cellNode) {
        const from = tableStart + cellPos + 1
        const to = from + cellNode.content.size
        tr.replaceWith(from, to, p)
      }
    }
    editor.view.dispatch(tr)
    editor.view.focus()
  }

  const handleMoveColumn = (colIndex: number, direction: -1 | 1) => {
    if (!editor) return
    const tableData = findTableData()
    if (!tableData) return
    const { tableStart, map } = tableData
    const targetCol = colIndex + direction
    if (targetCol < 0 || targetCol >= map.width) return

    const cellPos = tableStart + map.map[colIndex]
    moveTableColumn({
      from: colIndex,
      to: targetCol,
      pos: cellPos,
    })(editor.state, editor.view.dispatch)

    setActiveColIndex(targetCol)
    setIsColMenuOpen(false)
    editor.view.focus()
    setTimeout(updatePositions, 30)
  }

  // --- Alignment & Color Fill Operations ---
  const handleSetColAlign = (targetCol: number, align: 'left' | 'center' | 'right') => {
    const tableData = findTableData()
    if (!tableData || !editor) return
    const { tableStart, map } = tableData
    const tr = editor.state.tr
    for (let r = 0; r < map.height; r++) {
      const cellPos = tableStart + map.map[r * map.width + targetCol]
      const cell = tr.doc.nodeAt(cellPos)
      if (cell) {
        tr.setNodeMarkup(cellPos, undefined, { ...cell.attrs, align })
      }
    }
    editor.view.dispatch(tr)
  }

  const handleSetColFill = (targetCol: number, color: string | null) => {
    const tableData = findTableData()
    if (!tableData || !editor) return
    const { tableStart, map } = tableData
    const tr = editor.state.tr
    for (let r = 0; r < map.height; r++) {
      const cellPos = tableStart + map.map[r * map.width + targetCol]
      const cell = tr.doc.nodeAt(cellPos)
      if (cell) {
        tr.setNodeMarkup(cellPos, undefined, { ...cell.attrs, backgroundColor: color })
      }
    }
    editor.view.dispatch(tr)
  }

  const handleSetRowAlign = (targetRow: number, align: 'left' | 'center' | 'right') => {
    const tableData = findTableData()
    if (!tableData || !editor) return
    const { tableStart, map } = tableData
    const tr = editor.state.tr
    for (let c = 0; c < map.width; c++) {
      const cellPos = tableStart + map.map[targetRow * map.width + c]
      const cell = tr.doc.nodeAt(cellPos)
      if (cell) {
        tr.setNodeMarkup(cellPos, undefined, { ...cell.attrs, align })
      }
    }
    editor.view.dispatch(tr)
  }

  const handleSetRowFill = (targetRow: number, color: string | null) => {
    const tableData = findTableData()
    if (!tableData || !editor) return
    const { tableStart, map } = tableData
    const tr = editor.state.tr
    for (let c = 0; c < map.width; c++) {
      const cellPos = tableStart + map.map[targetRow * map.width + c]
      const cell = tr.doc.nodeAt(cellPos)
      if (cell) {
        tr.setNodeMarkup(cellPos, undefined, { ...cell.attrs, backgroundColor: color })
      }
    }
    editor.view.dispatch(tr)
  }

  const handleSetCellAlign = (targetRow: number, targetCol: number, align: 'left' | 'center' | 'right') => {
    const tableData = findTableData()
    if (!tableData || !editor) return
    const { tableStart, map } = tableData
    const tr = editor.state.tr

    if (editor.state.selection instanceof CellSelection) {
      const sel = editor.state.selection as CellSelection
      sel.forEachCell((node, pos) => {
        tr.setNodeMarkup(pos, undefined, { ...node.attrs, align })
      })
    } else {
      const cellPos = tableStart + map.map[targetRow * map.width + targetCol]
      const cell = tr.doc.nodeAt(cellPos)
      if (cell) {
        tr.setNodeMarkup(cellPos, undefined, { ...cell.attrs, align })
      }
    }
    editor.view.dispatch(tr)
  }

  const handleSetCellFill = (targetRow: number, targetCol: number, color: string | null) => {
    const tableData = findTableData()
    if (!tableData || !editor) return
    const { tableStart, map } = tableData
    const tr = editor.state.tr

    if (editor.state.selection instanceof CellSelection) {
      const sel = editor.state.selection as CellSelection
      sel.forEachCell((node, pos) => {
        tr.setNodeMarkup(pos, undefined, { ...node.attrs, backgroundColor: color })
      })
    } else {
      const cellPos = tableStart + map.map[targetRow * map.width + targetCol]
      const cell = tr.doc.nodeAt(cellPos)
      if (cell) {
        tr.setNodeMarkup(cellPos, undefined, { ...cell.attrs, backgroundColor: color })
      }
    }
    editor.view.dispatch(tr)
  }

  const handleClearCell = (targetRow: number, targetCol: number) => {
    setIsCellMenuOpen(false)
    if (!editor) return
    const tableData = findTableData()
    if (!tableData) return
    const { tableStart, map } = tableData
    const tr = editor.state.tr
    const p = editor.schema.nodes.paragraph.create()

    if (editor.state.selection instanceof CellSelection) {
      const sel = editor.state.selection as CellSelection
      sel.forEachCell((node, pos) => {
        const from = pos + 1
        const to = from + node.content.size
        tr.replaceWith(from, to, p)
      })
    } else {
      const cellPos = tableStart + map.map[targetRow * map.width + targetCol]
      const cell = tr.doc.nodeAt(cellPos)
      if (cell) {
        const from = cellPos + 1
        const to = from + cell.content.size
        tr.replaceWith(from, to, p)
      }
    }
    editor.view.dispatch(tr)
    editor.view.focus()
  }

  // --- Drag & Drop Row Reorder ---
  const startDragRow = (rowIndex: number, e: React.PointerEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragRow({ from: rowIndex, target: rowIndex })

    const handlePointerMove = (ev: PointerEvent) => {
      if (rowInfos.length === 0) return
      let target = 0
      for (let i = 0; i < rowInfos.length; i++) {
        const mid = rowInfos[i].rect.top + rowInfos[i].rect.height / 2
        if (ev.clientY > mid) {
          target = i + 1
        }
      }
      setDragRow((prev) => (prev ? { ...prev, target } : null))
    }

    const handlePointerUp = () => {
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', handlePointerUp)

      setDragRow((current) => {
        if (current && editor && current.from !== current.target && current.from + 1 !== current.target) {
          const tableData = findTableData()
          if (tableData) {
            const cellPos = tableData.tableStart + tableData.map.map[0]
            moveTableRow({
              from: current.from,
              to: current.target,
              pos: cellPos,
            })(editor.state, editor.view.dispatch)
            editor.view.focus()
            setTimeout(updatePositions, 30)
          }
        }
        return null
      })
    }

    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerup', handlePointerUp)
  }

  // --- Drag & Drop Column Reorder ---
  const startDragCol = (colIndex: number, e: React.PointerEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragCol({ from: colIndex, target: colIndex })

    const handlePointerMove = (ev: PointerEvent) => {
      if (colInfos.length === 0) return
      let target = 0
      for (let i = 0; i < colInfos.length; i++) {
        const mid = colInfos[i].rect.left + colInfos[i].rect.width / 2
        if (ev.clientX > mid) {
          target = i + 1
        }
      }
      setDragCol((prev) => (prev ? { ...prev, target } : null))
    }

    const handlePointerUp = () => {
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', handlePointerUp)

      setDragCol((current) => {
        if (current && editor && current.from !== current.target && current.from + 1 !== current.target) {
          const tableData = findTableData()
          if (tableData) {
            const cellPos = tableData.tableStart + tableData.map.map[0]
            moveTableColumn({
              from: current.from,
              to: current.target,
              pos: cellPos,
            })(editor.state, editor.view.dispatch)
            editor.view.focus()
            setTimeout(updatePositions, 30)
          }
        }
        return null
      })
    }

    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerup', handlePointerUp)
  }

  // --- Table Options Actions (Fig 2) ---
  const handleToggleHeaderRow = () => {
    if (!editor) return
    const tableData = findTableData()
    if (!tableData) return
    const { tableStart, map } = tableData
    const isNowHeader = !hasHeaderRow
    const targetType = isNowHeader ? editor.schema.nodes.tableHeader : editor.schema.nodes.tableCell

    const tr = editor.state.tr
    for (let c = 0; c < map.width; c++) {
      const cellPos = tableStart + map.map[c]
      const cellNode = tr.doc.nodeAt(cellPos)
      if (cellNode && cellNode.type !== targetType) {
        tr.setNodeMarkup(cellPos, targetType, cellNode.attrs)
      }
    }
    editor.view.dispatch(tr)
    setHasHeaderRow(isNowHeader)
    editor.view.focus()
    setTimeout(updatePositions, 30)
  }

  const handleToggleHeaderColumn = () => {
    if (!editor) return
    const tableData = findTableData()
    if (!tableData) return
    const { tableStart, map } = tableData
    const isNowHeader = !hasHeaderCol
    const targetType = isNowHeader ? editor.schema.nodes.tableHeader : editor.schema.nodes.tableCell

    const tr = editor.state.tr
    for (let r = 0; r < map.height; r++) {
      if (r === 0 && hasHeaderRow && !isNowHeader) continue
      const cellPos = tableStart + map.map[r * map.width]
      const cellNode = tr.doc.nodeAt(cellPos)
      if (cellNode && cellNode.type !== targetType) {
        tr.setNodeMarkup(cellPos, targetType, cellNode.attrs)
      }
    }
    editor.view.dispatch(tr)
    setHasHeaderCol(isNowHeader)
    editor.view.focus()
    setTimeout(updatePositions, 30)
  }

  const handleDistributeColumns = () => {
    if (!editor) return
    const { state, view } = editor
    const tableData = findTableData()
    if (!tableData) return
    const { table, tablePos } = tableData

    const tr = state.tr
    table.descendants((cellNode: PMNode, cellPos: number) => {
      if (cellNode.type.name === 'tableCell' || cellNode.type.name === 'tableHeader') {
        if (cellNode.attrs.colwidth) {
          tr.setNodeMarkup(tablePos + 1 + cellPos, undefined, {
            ...cellNode.attrs,
            colwidth: null,
          })
        }
      }
    })
    view.dispatch(tr)
    setIsMenuOpen(false)
  }

  const handleCopyMarkdown = async () => {
    const tableData = findTableData()
    if (!tableData) return
    const { table } = tableData

    const rows: string[][] = []
    table.forEach((rowNode: PMNode) => {
      const row: string[] = []
      rowNode.forEach((cellNode: PMNode) => {
        row.push(cellNode.textContent.trim().replace(/\|/g, '\\|') || ' ')
      })
      rows.push(row)
    })
    if (rows.length === 0) return

    const colCount = Math.max(...rows.map((r) => r.length))
    const paddedRows = rows.map((r) => {
      const copy = [...r]
      while (copy.length < colCount) copy.push(' ')
      return copy
    })

    let md = ''
    md += '| ' + paddedRows[0].join(' | ') + ' |\n'
    md += '| ' + Array(colCount).fill('---').join(' | ') + ' |\n'
    for (let i = 1; i < paddedRows.length; i++) {
      md += '| ' + paddedRows[i].join(' | ') + ' |\n'
    }

    try {
      await navigator.clipboard.writeText(md)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // ignore
    }
  }

  const handleDeleteTable = () => {
    setIsMenuOpen(false)
    if (!editor) return
    const tableData = findTableData()
    if (tableData) {
      const tr = editor.state.tr
      tr.delete(tableData.tablePos, tableData.tablePos + tableData.table.nodeSize)
      editor.view.dispatch(tr)
      editor.view.focus()
      setIsVisible(false)
      currentTableElRef.current = null
      return
    }
    editor.chain().focus().deleteTable().run()
    setIsVisible(false)
    currentTableElRef.current = null
  }

  if (!editor || !isVisible || !tableRect) return null

  // Positions for table action buttons
  const moreBtnLeft = tableRect.right + 6
  const moreBtnTop = tableRect.top

  const addColBtnLeft = tableRect.right + 6
  const addColBtnTop = Math.max(moreBtnTop + 34, tableRect.top + Math.min(tableRect.height / 2 - 12, 40))

  const addRowBtnLeft = tableRect.left + tableRect.width / 2 - 12
  const addRowBtnTop = tableRect.bottom + 6

  // Calculate drop indicator positions
  let dropRowLineY: number | null = null
  if (dragRow && rowInfos.length > 0) {
    if (dragRow.target < rowInfos.length) {
      dropRowLineY = rowInfos[dragRow.target].rect.top
    } else {
      dropRowLineY = rowInfos[rowInfos.length - 1].rect.bottom
    }
  }

  let dropColLineX: number | null = null
  if (dragCol && colInfos.length > 0) {
    if (dragCol.target < colInfos.length) {
      dropColLineX = colInfos[dragCol.target].rect.left
    } else {
      dropColLineX = colInfos[colInfos.length - 1].rect.right
    }
  }

  const activeColRect = colInfos[activeColIndex]?.rect
  const activeRowRect = rowInfos[activeRowIndex]?.rect

  return (
    <>
      {/* 1. Drag Drop Indicators */}
      {dropRowLineY !== null && (
        <div
          data-table-control
          className="fixed pointer-events-none z-50 flex items-center transition-all duration-75"
          style={{
            left: `${tableRect.left}px`,
            top: `${dropRowLineY - 1}px`,
            width: `${tableRect.width}px`,
          }}
        >
          <div className="w-2.5 h-2.5 -ml-1 rounded-full bg-blue-600 ring-2 ring-white shadow-xs shrink-0" />
          <div className="h-0.5 flex-1 bg-blue-600 rounded-full shadow-xs" />
        </div>
      )}

      {dropColLineX !== null && (
        <div
          data-table-control
          className="fixed pointer-events-none z-50 flex flex-col items-center transition-all duration-75"
          style={{
            left: `${dropColLineX - 1}px`,
            top: `${tableRect.top}px`,
            height: `${tableRect.height}px`,
          }}
        >
          <div className="w-2.5 h-2.5 -mt-1 rounded-full bg-blue-600 ring-2 ring-white shadow-xs shrink-0" />
          <div className="w-0.5 flex-1 bg-blue-600 rounded-full shadow-xs" />
        </div>
      )}

      {/* Dragging Ghost Row */}
      {dragRow && rowInfos[dragRow.from] && (
        <div
          data-table-control
          className="fixed pointer-events-none z-30 border-2 border-dashed border-blue-400 bg-blue-50/20 rounded transition-all duration-75"
          style={{
            left: `${tableRect.left}px`,
            top: `${rowInfos[dragRow.from].rect.top}px`,
            width: `${tableRect.width}px`,
            height: `${rowInfos[dragRow.from].rect.height}px`,
          }}
        />
      )}

      {/* Dragging Ghost Column */}
      {dragCol && colInfos[dragCol.from] && (
        <div
          data-table-control
          className="fixed pointer-events-none z-30 border-2 border-dashed border-blue-400 bg-blue-50/20 rounded transition-all duration-75"
          style={{
            left: `${colInfos[dragCol.from].rect.left}px`,
            top: `${tableRect.top}px`,
            width: `${colInfos[dragCol.from].rect.width}px`,
            height: `${tableRect.height}px`,
          }}
        />
      )}

      {/* Hover Guideline for active column (Fig 1 style, only when hovering table) */}
      {isHoveringTable && !dragCol && !dragRow && activeColRect && (
        <div
          data-table-control
          className="fixed pointer-events-none z-20 transition-all duration-100 bg-blue-50/25 border-x border-dashed border-blue-300/60"
          style={{
            left: `${activeColRect.left}px`,
            top: `${tableRect.top}px`,
            width: `${activeColRect.width}px`,
            height: `${tableRect.height}px`,
          }}
        />
      )}

      {/* Hover Guideline for active row (Fig 1 style, only when hovering table) */}
      {isHoveringTable && !dragCol && !dragRow && activeRowRect && (
        <div
          data-table-control
          className="fixed pointer-events-none z-20 transition-all duration-100 bg-blue-50/25 border-y border-dashed border-blue-300/60"
          style={{
            left: `${tableRect.left}px`,
            top: `${activeRowRect.top}px`,
            width: `${tableRect.width}px`,
            height: `${activeRowRect.height}px`,
          }}
        />
      )}

      {/* 2. Top Column Grip Pills (Always visible, Fig 1 Notion tbl-grip--col style) */}
      {colInfos.map((col) => {
        const isHoveredOrActive =
          (isHoveringTable && col.index === activeColIndex) || (isColMenuOpen && col.index === activeColIndex)
        const pillLeft = col.rect.left + col.rect.width / 2 - 13
        const pillTop = tableRect.top - 14

        return (
          <div
            key={`col-grip-${col.index}`}
            data-table-control
            style={{
              top: `${pillTop}px`,
              left: `${pillLeft}px`,
            }}
            className="fixed z-40 group/colgrip"
          >
            <button
              type="button"
              onPointerDown={(e) => startDragCol(col.index, e)}
              onClick={(e) => {
                e.preventDefault()
                e.stopPropagation()
                setActiveColIndex(col.index)
                handleSelectCol(col.index)
                setColMenuPos({
                  left: Math.max(12, Math.min(col.rect.left, window.innerWidth - 240)),
                  top: tableRect.top + 4,
                })
                setIsColMenuOpen(true)
                setIsRowMenuOpen(false)
                setIsMenuOpen(false)
                setIsCellMenuOpen(false)
              }}
              title="点击打开列菜单 · 拖动调整顺序"
              aria-label={`Column ${col.index + 1} options`}
              className={`w-[26px] h-[13px] rounded-full border bg-white flex items-center justify-center transition-all cursor-grab active:cursor-grabbing shadow-2xs ${
                isHoveredOrActive
                  ? 'border-blue-400 bg-blue-50/70 shadow-xs'
                  : 'border-slate-200/90 hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              <span
                className={`w-[14px] h-[3px] rounded-full transition-colors ${
                  isHoveredOrActive ? 'bg-blue-600' : 'bg-slate-400 group-hover/colgrip:bg-slate-600'
                }`}
              />
            </button>
          </div>
        )
      })}

      {/* 3. Left Row Grip Pills (Always visible, Fig 1 Notion tbl-grip--row style) */}
      {rowInfos.map((row) => {
        const isHoveredOrActive =
          (isHoveringTable && row.index === activeRowIndex) || (isRowMenuOpen && row.index === activeRowIndex)
        const pillLeft = tableRect.left - 14
        const pillTop = row.rect.top + row.rect.height / 2 - 13

        return (
          <div
            key={`row-grip-${row.index}`}
            data-table-control
            style={{
              top: `${pillTop}px`,
              left: `${pillLeft}px`,
            }}
            className="fixed z-40 group/rowgrip"
          >
            <button
              type="button"
              onPointerDown={(e) => startDragRow(row.index, e)}
              onClick={(e) => {
                e.preventDefault()
                e.stopPropagation()
                setActiveRowIndex(row.index)
                handleSelectRow(row.index)
                setRowMenuPos({
                  left: tableRect.left + 8,
                  top: Math.max(12, Math.min(row.rect.top, window.innerHeight - 380)),
                })
                setIsRowMenuOpen(true)
                setIsColMenuOpen(false)
                setIsMenuOpen(false)
                setIsCellMenuOpen(false)
              }}
              title="点击打开行菜单 · 拖动调整顺序"
              aria-label={`Row ${row.index + 1} options`}
              className={`w-[13px] h-[26px] rounded-full border bg-white flex items-center justify-center transition-all cursor-grab active:cursor-grabbing shadow-2xs ${
                isHoveredOrActive
                  ? 'border-blue-400 bg-blue-50/70 shadow-xs'
                  : 'border-slate-200/90 hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              <span
                className={`w-[3px] h-[14px] rounded-full transition-colors ${
                  isHoveredOrActive ? 'bg-blue-600' : 'bg-slate-400 group-hover/rowgrip:bg-slate-600'
                }`}
              />
            </button>
          </div>
        )
      })}

      {/* 4. Column Menu (Fig 1 full menu with Align and Fill) */}
      {isColMenuOpen && colMenuPos && (
        <div
          ref={colMenuRef}
          data-table-control
          style={{
            top: `${colMenuPos.top}px`,
            left: `${colMenuPos.left}px`,
          }}
          className="fixed z-50 w-56 bg-white border border-slate-200/90 rounded-xl shadow-xl p-1.5 text-xs text-slate-700 animate-in fade-in zoom-in-95 duration-100 select-none space-y-0.5"
        >
          <button
            type="button"
            onClick={() => handleAddColumn(activeColIndex, false)}
            className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-slate-50 text-left cursor-pointer transition-colors text-[13px] text-slate-700"
          >
            <InsertColLeftIcon className="w-4 h-4 text-slate-400 shrink-0" />
            <span>Insert column left</span>
          </button>
          <button
            type="button"
            onClick={() => handleAddColumn(activeColIndex, true)}
            className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-slate-50 text-left cursor-pointer transition-colors text-[13px] text-slate-700"
          >
            <InsertColRightIcon className="w-4 h-4 text-slate-400 shrink-0" />
            <span>Insert column right</span>
          </button>
          <button
            type="button"
            onClick={() => handleDuplicateColumn(activeColIndex)}
            className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-slate-50 text-left cursor-pointer transition-colors text-[13px] text-slate-700"
          >
            <Copy className="w-4 h-4 text-slate-400 shrink-0" />
            <span>Duplicate column</span>
          </button>
          <button
            type="button"
            onClick={() => handleClearColumn(activeColIndex)}
            className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-slate-50 text-left cursor-pointer transition-colors text-[13px] text-slate-700"
          >
            <Eraser className="w-4 h-4 text-slate-400 shrink-0" />
            <span>Clear contents</span>
          </button>

          <div className="h-[1px] bg-slate-100 my-1 mx-1" />

          {/* Move left / right */}
          <button
            type="button"
            disabled={activeColIndex === 0}
            onClick={() => handleMoveColumn(activeColIndex, -1)}
            className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left transition-colors text-[13px] ${
              activeColIndex === 0
                ? 'opacity-40 text-slate-400 cursor-not-allowed'
                : 'hover:bg-slate-50 text-slate-700 cursor-pointer'
            }`}
          >
            <ArrowLeft className="w-4 h-4 text-slate-400 shrink-0" />
            <span>Move left</span>
          </button>
          <button
            type="button"
            disabled={activeColIndex >= colInfos.length - 1}
            onClick={() => handleMoveColumn(activeColIndex, 1)}
            className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left transition-colors text-[13px] ${
              activeColIndex >= colInfos.length - 1
                ? 'opacity-40 text-slate-400 cursor-not-allowed'
                : 'hover:bg-slate-50 text-slate-700 cursor-pointer'
            }`}
          >
            <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
            <span>Move right</span>
          </button>

          <div className="h-[1px] bg-slate-100 my-1 mx-1" />

          {/* Align segment control */}
          <div className="flex items-center justify-between px-2.5 py-1.5">
            <span className="text-[12px] font-medium text-slate-600">Align</span>
            <div className="flex items-center bg-slate-100 p-0.5 rounded-md gap-0.5">
              <button
                type="button"
                title="Align left"
                onClick={() => handleSetColAlign(activeColIndex, 'left')}
                className="p-1 rounded hover:bg-white text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <AlignLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                title="Align center"
                onClick={() => handleSetColAlign(activeColIndex, 'center')}
                className="p-1 rounded hover:bg-white text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <AlignCenter className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                title="Align right"
                onClick={() => handleSetColAlign(activeColIndex, 'right')}
                className="p-1 rounded hover:bg-white text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <AlignRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Fill color swatches */}
          <div className="flex items-center gap-2 px-2.5 py-1.5">
            <span className="text-[12px] font-medium text-slate-600 w-8 shrink-0">Fill</span>
            <div className="flex items-center gap-1.5 flex-1">
              {FILL_COLORS.map((c) => (
                <button
                  key={c.label}
                  type="button"
                  title={c.label}
                  onClick={() => handleSetColFill(activeColIndex, c.value)}
                  className="w-4.5 h-4.5 rounded-full flex items-center justify-center border border-slate-200/90 hover:scale-115 transition-transform cursor-pointer overflow-hidden p-0"
                  style={c.dotColor ? { backgroundColor: c.dotColor } : undefined}
                >
                  {!c.dotColor && (
                    <div className="w-full h-full relative flex items-center justify-center bg-white">
                      <div className="w-3.5 h-3.5 rounded-full border border-blue-500 flex items-center justify-center">
                        <div className="w-3 h-[1.5px] bg-red-500 transform rotate-45" />
                      </div>
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>

          <div className="h-[1px] bg-slate-100 my-1 mx-1" />

          {/* Delete Column */}
          <button
            type="button"
            onClick={() => handleDeleteColumn(activeColIndex)}
            className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-rose-50 text-rose-600 text-left cursor-pointer transition-colors group text-[13px]"
          >
            <Trash2 className="w-4 h-4 text-rose-500 group-hover:text-rose-600 shrink-0" />
            <span className="font-normal text-rose-600">Delete column</span>
          </button>
        </div>
      )}

      {/* 5. Row Menu (Symmetric to Column Menu) */}
      {isRowMenuOpen && rowMenuPos && (
        <div
          ref={rowMenuRef}
          data-table-control
          style={{
            top: `${rowMenuPos.top}px`,
            left: `${rowMenuPos.left}px`,
          }}
          className="fixed z-50 w-56 bg-white border border-slate-200/90 rounded-xl shadow-xl p-1.5 text-xs text-slate-700 animate-in fade-in zoom-in-95 duration-100 select-none space-y-0.5"
        >
          <button
            type="button"
            onClick={() => handleAddRow(activeRowIndex, false)}
            className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-slate-50 text-left cursor-pointer transition-colors text-[13px] text-slate-700"
          >
            <InsertRowAboveIcon className="w-4 h-4 text-slate-400 shrink-0" />
            <span>Insert row above</span>
          </button>
          <button
            type="button"
            onClick={() => handleAddRow(activeRowIndex, true)}
            className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-slate-50 text-left cursor-pointer transition-colors text-[13px] text-slate-700"
          >
            <InsertRowBelowIcon className="w-4 h-4 text-slate-400 shrink-0" />
            <span>Insert row below</span>
          </button>
          <button
            type="button"
            onClick={() => handleDuplicateRow(activeRowIndex)}
            className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-slate-50 text-left cursor-pointer transition-colors text-[13px] text-slate-700"
          >
            <Copy className="w-4 h-4 text-slate-400 shrink-0" />
            <span>Duplicate row</span>
          </button>
          <button
            type="button"
            onClick={() => handleClearRow(activeRowIndex)}
            className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-slate-50 text-left cursor-pointer transition-colors text-[13px] text-slate-700"
          >
            <Eraser className="w-4 h-4 text-slate-400 shrink-0" />
            <span>Clear contents</span>
          </button>

          <div className="h-[1px] bg-slate-100 my-1 mx-1" />

          {/* Move up / down */}
          <button
            type="button"
            disabled={activeRowIndex === 0}
            onClick={() => handleMoveRow(activeRowIndex, -1)}
            className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left transition-colors text-[13px] ${
              activeRowIndex === 0
                ? 'opacity-40 text-slate-400 cursor-not-allowed'
                : 'hover:bg-slate-50 text-slate-700 cursor-pointer'
            }`}
          >
            <ArrowUp className="w-4 h-4 text-slate-400 shrink-0" />
            <span>Move up</span>
          </button>
          <button
            type="button"
            disabled={activeRowIndex >= rowInfos.length - 1}
            onClick={() => handleMoveRow(activeRowIndex, 1)}
            className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left transition-colors text-[13px] ${
              activeRowIndex >= rowInfos.length - 1
                ? 'opacity-40 text-slate-400 cursor-not-allowed'
                : 'hover:bg-slate-50 text-slate-700 cursor-pointer'
            }`}
          >
            <ArrowDown className="w-4 h-4 text-slate-400 shrink-0" />
            <span>Move down</span>
          </button>

          <div className="h-[1px] bg-slate-100 my-1 mx-1" />

          {/* Align segment control */}
          <div className="flex items-center justify-between px-2.5 py-1.5">
            <span className="text-[12px] font-medium text-slate-600">Align</span>
            <div className="flex items-center bg-slate-100 p-0.5 rounded-md gap-0.5">
              <button
                type="button"
                title="Align left"
                onClick={() => handleSetRowAlign(activeRowIndex, 'left')}
                className="p-1 rounded hover:bg-white text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <AlignLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                title="Align center"
                onClick={() => handleSetRowAlign(activeRowIndex, 'center')}
                className="p-1 rounded hover:bg-white text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <AlignCenter className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                title="Align right"
                onClick={() => handleSetRowAlign(activeRowIndex, 'right')}
                className="p-1 rounded hover:bg-white text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <AlignRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Fill color swatches */}
          <div className="flex items-center gap-2 px-2.5 py-1.5">
            <span className="text-[12px] font-medium text-slate-600 w-8 shrink-0">Fill</span>
            <div className="flex items-center gap-1.5 flex-1">
              {FILL_COLORS.map((c) => (
                <button
                  key={c.label}
                  type="button"
                  title={c.label}
                  onClick={() => handleSetRowFill(activeRowIndex, c.value)}
                  className="w-4.5 h-4.5 rounded-full flex items-center justify-center border border-slate-200/90 hover:scale-115 transition-transform cursor-pointer overflow-hidden p-0"
                  style={c.dotColor ? { backgroundColor: c.dotColor } : undefined}
                >
                  {!c.dotColor && (
                    <div className="w-full h-full relative flex items-center justify-center bg-white">
                      <div className="w-3.5 h-3.5 rounded-full border border-blue-500 flex items-center justify-center">
                        <div className="w-3 h-[1.5px] bg-red-500 transform rotate-45" />
                      </div>
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>

          <div className="h-[1px] bg-slate-100 my-1 mx-1" />

          {/* Delete Row */}
          <button
            type="button"
            onClick={() => handleDeleteRow(activeRowIndex)}
            className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-rose-50 text-rose-600 text-left cursor-pointer transition-colors group text-[13px]"
          >
            <Trash2 className="w-4 h-4 text-rose-500 group-hover:text-rose-600 shrink-0" />
            <span className="font-normal text-rose-600">Delete row</span>
          </button>
        </div>
      )}

      {/* 6. Table Cell Context Menu (Right-Click, exact match of user upload) */}
      {isCellMenuOpen && cellMenuPos && (
        <div
          ref={cellMenuRef}
          data-table-control
          style={{
            top: `${cellMenuPos.top}px`,
            left: `${cellMenuPos.left}px`,
          }}
          className="fixed z-50 w-56 bg-white border border-slate-200/90 rounded-xl shadow-xl p-1.5 text-xs text-slate-700 animate-in fade-in zoom-in-95 duration-100 select-none space-y-0.5"
        >
          {/* Align row */}
          <div className="flex items-center justify-between px-2.5 py-1.5">
            <span className="text-[12px] font-medium text-slate-600">Align</span>
            <div className="flex items-center bg-slate-100 p-0.5 rounded-md gap-0.5">
              <button
                type="button"
                title="Align left"
                onClick={() => handleSetCellAlign(activeRowIndex, activeColIndex, 'left')}
                className="p-1 rounded hover:bg-white text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <AlignLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                title="Align center"
                onClick={() => handleSetCellAlign(activeRowIndex, activeColIndex, 'center')}
                className="p-1 rounded hover:bg-white text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <AlignCenter className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                title="Align right"
                onClick={() => handleSetCellAlign(activeRowIndex, activeColIndex, 'right')}
                className="p-1 rounded hover:bg-white text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <AlignRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Fill row */}
          <div className="flex items-center gap-2 px-2.5 py-1.5">
            <span className="text-[12px] font-medium text-slate-600 w-8 shrink-0">Fill</span>
            <div className="flex items-center gap-1.5 flex-1">
              {FILL_COLORS.map((c) => (
                <button
                  key={c.label}
                  type="button"
                  title={c.label}
                  onClick={() => handleSetCellFill(activeRowIndex, activeColIndex, c.value)}
                  className="w-4.5 h-4.5 rounded-full flex items-center justify-center border border-slate-200/90 hover:scale-115 transition-transform cursor-pointer overflow-hidden p-0"
                  style={c.dotColor ? { backgroundColor: c.dotColor } : undefined}
                >
                  {!c.dotColor && (
                    <div className="w-full h-full relative flex items-center justify-center bg-white">
                      <div className="w-3.5 h-3.5 rounded-full border border-blue-500 flex items-center justify-center">
                        <div className="w-3 h-[1.5px] bg-red-500 transform rotate-45" />
                      </div>
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>

          <div className="h-[1px] bg-slate-100 my-1 mx-1" />

          {/* Insert operations */}
          <button
            type="button"
            onClick={() => handleAddRow(activeRowIndex, false)}
            className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-slate-50 text-left cursor-pointer transition-colors text-[13px] text-slate-700"
          >
            <InsertRowAboveIcon className="w-4 h-4 text-slate-400 shrink-0" />
            <span>Insert row above</span>
          </button>
          <button
            type="button"
            onClick={() => handleAddRow(activeRowIndex, true)}
            className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-slate-50 text-left cursor-pointer transition-colors text-[13px] text-slate-700"
          >
            <InsertRowBelowIcon className="w-4 h-4 text-slate-400 shrink-0" />
            <span>Insert row below</span>
          </button>
          <button
            type="button"
            onClick={() => handleAddColumn(activeColIndex, false)}
            className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-slate-50 text-left cursor-pointer transition-colors text-[13px] text-slate-700"
          >
            <InsertColLeftIcon className="w-4 h-4 text-slate-400 shrink-0" />
            <span>Insert column left</span>
          </button>
          <button
            type="button"
            onClick={() => handleAddColumn(activeColIndex, true)}
            className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-slate-50 text-left cursor-pointer transition-colors text-[13px] text-slate-700"
          >
            <InsertColRightIcon className="w-4 h-4 text-slate-400 shrink-0" />
            <span>Insert column right</span>
          </button>

          <div className="h-[1px] bg-slate-100 my-1 mx-1" />

          {/* Clear contents */}
          <button
            type="button"
            onClick={() => handleClearCell(activeRowIndex, activeColIndex)}
            className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-slate-50 text-left cursor-pointer transition-colors text-[13px] text-slate-700"
          >
            <Eraser className="w-4 h-4 text-slate-400 shrink-0" />
            <span>Clear contents</span>
          </button>

          {/* Delete row */}
          <button
            type="button"
            onClick={() => handleDeleteRow(activeRowIndex)}
            className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-slate-50 text-left cursor-pointer transition-colors text-[13px] text-slate-700"
          >
            <Trash2 className="w-4 h-4 text-slate-400 shrink-0" />
            <span>Delete row</span>
          </button>

          {/* Delete column */}
          <button
            type="button"
            onClick={() => handleDeleteColumn(activeColIndex)}
            className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-slate-50 text-left cursor-pointer transition-colors text-[13px] text-slate-700"
          >
            <Trash2 className="w-4 h-4 text-slate-400 shrink-0" />
            <span>Delete column</span>
          </button>
        </div>
      )}

      {/* 7. Top-Right "···" Table Options Button & Menu (Fig 2 exact layout) */}
      <div
        data-table-control
        style={{
          top: `${moreBtnTop}px`,
          left: `${moreBtnLeft}px`,
        }}
        className="fixed z-40 group/tableopt"
      >
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault()
            e.stopPropagation()
            setIsMenuOpen(!isMenuOpen)
            setIsRowMenuOpen(false)
            setIsColMenuOpen(false)
            setIsCellMenuOpen(false)
          }}
          className={`w-7 h-7 rounded-md border bg-white shadow-xs flex items-center justify-center transition-colors cursor-pointer ${
            isMenuOpen
              ? 'border-slate-400 bg-slate-100 text-slate-900'
              : 'border-slate-200/90 text-slate-500 hover:text-slate-800 hover:bg-slate-50'
          }`}
          title="Table options"
          aria-label="Table options"
        >
          <MoreHorizontal className="w-4 h-4" />
        </button>

        {isMenuOpen && (
          <div
            ref={menuRef}
            data-table-control
            className="absolute top-8 right-0 w-60 bg-white border border-slate-200/90 rounded-xl shadow-xl p-1.5 text-xs text-slate-700 animate-in fade-in zoom-in-95 duration-100 z-50 select-none space-y-0.5"
          >
            {/* Header row toggle */}
            <div
              onClick={handleToggleHeaderRow}
              className="flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-slate-50 cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-2">
                <Rows className="w-4 h-4 text-slate-500" />
                <span className="text-[13px] text-slate-700 font-normal">Header row</span>
              </div>
              <ToggleSwitch checked={hasHeaderRow} onChange={handleToggleHeaderRow} />
            </div>

            {/* Header column toggle */}
            <div
              onClick={handleToggleHeaderColumn}
              className="flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-slate-50 cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-2">
                <Columns className="w-4 h-4 text-slate-500" />
                <span className="text-[13px] text-slate-700 font-normal">Header column</span>
              </div>
              <ToggleSwitch checked={hasHeaderCol} onChange={handleToggleHeaderColumn} />
            </div>

            <div className="h-[1px] bg-slate-100 my-1 mx-1" />

            {/* Distribute columns evenly */}
            <button
              type="button"
              onClick={handleDistributeColumns}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-slate-50 text-left cursor-pointer transition-colors"
            >
              <Columns className="w-4 h-4 text-slate-500" />
              <span className="text-[13px] text-slate-700 font-normal">
                Distribute columns evenly
              </span>
            </button>

            {/* Copy as Markdown */}
            <button
              type="button"
              onClick={handleCopyMarkdown}
              className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-slate-50 text-left cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-2">
                <Copy className="w-4 h-4 text-slate-500" />
                <span className="text-[13px] text-slate-700 font-normal">Copy as Markdown</span>
              </div>
              {copied && (
                <span className="text-[11px] text-emerald-600 font-medium flex items-center gap-1">
                  <Check className="w-3 h-3" /> 已复制
                </span>
              )}
            </button>

            <div className="h-[1px] bg-slate-100 my-1 mx-1" />

            {/* Delete table */}
            <button
              type="button"
              onClick={handleDeleteTable}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-rose-50 text-slate-700 hover:text-rose-600 text-left cursor-pointer transition-colors group"
            >
              <Trash2 className="w-4 h-4 text-slate-400 group-hover:text-rose-600" />
              <span className="text-[13px] font-normal text-rose-600">Delete table</span>
            </button>
          </div>
        )}
      </div>

      {/* 8. Right Edge Single "+" Button (Fig 2 & Fig 3, no downward arrow) */}
      <div
        data-table-control
        style={{
          top: `${addColBtnTop}px`,
          left: `${addColBtnLeft}px`,
        }}
        className="fixed z-30 flex items-center group/addcol"
      >
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault()
            e.stopPropagation()
            handleAddColumn(colInfos.length - 1, true)
          }}
          title="在右侧添加列 (Add column)"
          aria-label="Add column"
          className="w-6 h-6 rounded-md border border-slate-200/90 bg-white hover:bg-slate-100 flex items-center justify-center text-slate-500 hover:text-slate-800 transition-colors cursor-pointer shadow-xs"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* 9. Bottom Edge Single "+" Button (Fig 2 & Fig 3, no downward arrow) */}
      <div
        data-table-control
        style={{
          top: `${addRowBtnTop}px`,
          left: `${addRowBtnLeft}px`,
        }}
        className="fixed z-30 flex items-center group/addrow"
      >
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault()
            e.stopPropagation()
            handleAddRow(rowInfos.length - 1, true)
          }}
          title="在下方添加行 (Add row)"
          aria-label="Add row"
          className="w-6 h-6 rounded-md border border-slate-200/90 bg-white hover:bg-slate-100 flex items-center justify-center text-slate-500 hover:text-slate-800 transition-colors cursor-pointer shadow-xs"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>
    </>
  )
}
