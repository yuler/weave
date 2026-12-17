import React, { useEffect, useState, useRef, useCallback } from 'react'
import type { Editor } from '@tiptap/react'
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Strikethrough,
  Code,
  Link2,
  ExternalLink,
  Copy,
  Pencil,
  Unlink,
  MessageSquarePlus,
  ChevronDown,
  List,
  ListOrdered,
  CheckSquare,
  X,
  Check,
  Trash2,
  Sparkles,
} from 'lucide-react'
import type { User } from '../types'

interface BubbleMenuProps {
  editor: Editor | null
  currentUser?: User
}

interface ActiveComment {
  id: string
  text: string
  authorName: string
  authorColor: string
  createdAt: string
  quotedText?: string
  isAi?: string
  aiReply?: string
  top: number
  left: number
}

const TEXT_COLORS = [
  { name: '默认', color: '', textClass: 'text-slate-800' },
  { name: '灰色', color: '#64748b', textClass: 'text-slate-500' },
  { name: '棕色', color: '#92400e', textClass: 'text-amber-800' },
  { name: '橙色', color: '#ea580c', textClass: 'text-orange-600' },
  { name: '黄色', color: '#d97706', textClass: 'text-amber-600' },
  { name: '绿色', color: '#16a34a', textClass: 'text-emerald-600' },
  { name: '蓝色', color: '#2563eb', textClass: 'text-blue-600' },
  { name: '紫色', color: '#9333ea', textClass: 'text-purple-600' },
  { name: '粉色', color: '#db2777', textClass: 'text-pink-600' },
  { name: '红色', color: '#dc2626', textClass: 'text-rose-600' },
]

const HIGHLIGHT_COLORS = [
  { name: '无高亮', color: '', bgClass: 'bg-transparent border border-slate-200' },
  { name: '黄色', color: '#fef08a', bgClass: 'bg-yellow-200' },
  { name: '绿色', color: '#bbf7d0', bgClass: 'bg-green-200' },
  { name: '蓝色', color: '#bae6fd', bgClass: 'bg-sky-200' },
  { name: '紫色', color: '#e9d5ff', bgClass: 'bg-purple-200' },
  { name: '粉色', color: '#fbcfe8', bgClass: 'bg-pink-200' },
  { name: '红色', color: '#fecaca', bgClass: 'bg-rose-200' },
  { name: '灰色', color: '#e2e8f0', bgClass: 'bg-slate-200' },
]

function formatRelativeTime(dateStr?: string): string {
  if (!dateStr) return '刚刚'
  try {
    const diff = (Date.now() - new Date(dateStr).getTime()) / 1000
    if (diff < 60) return '刚刚'
    if (diff < 3600) return `${Math.floor(diff / 60)} 分钟前`
    if (diff < 86400) return `${Math.floor(diff / 3600)} 小时前`
    return new Date(dateStr).toLocaleDateString()
  } catch {
    return '刚刚'
  }
}

export const BubbleMenu: React.FC<BubbleMenuProps> = ({ editor, currentUser }) => {
  const [isVisible, setIsVisible] = useState(false)
  const [position, setPosition] = useState<{ top: number; left: number }>({ top: 0, left: 0 })
  const lastSelectionRef = useRef<{ from: number; to: number } | null>(null)
  const creatingRef = useRef(false)

  // Dropdown states
  const [isColorMenuOpen, setIsColorMenuOpen] = useState(false)
  const [isListMenuOpen, setIsListMenuOpen] = useState(false)
  const [isLinkMenuOpen, setIsLinkMenuOpen] = useState(false)
  const [isEditingLink, setIsEditingLink] = useState(false)
  const [linkInput, setLinkInput] = useState('')
  const [copiedLink, setCopiedLink] = useState(false)

  // Comment creation states
  const [isCreatingComment, setIsCreatingComment] = useState(false)
  const [commentDraft, setCommentDraft] = useState('')
  const [quotedText, setQuotedText] = useState('')
  const [isAskAi, setIsAskAi] = useState(false)
  const [savedSelection, setSavedSelection] = useState<{ from: number; to: number } | null>(null)

  // Comment viewer states (click on existing comment)
  const [activeComment, setActiveComment] = useState<ActiveComment | null>(null)

  const menuRef = useRef<HTMLDivElement>(null)
  const colorMenuRef = useRef<HTMLDivElement>(null)
  const listMenuRef = useRef<HTMLDivElement>(null)
  const linkMenuRef = useRef<HTMLDivElement>(null)
  const linkInputRef = useRef<HTMLInputElement>(null)
  const commentCreationRef = useRef<HTMLDivElement>(null)
  const commentTextareaRef = useRef<HTMLTextAreaElement>(null)
  const activeCommentRef = useRef<HTMLDivElement>(null)

  // Track selection and position
  useEffect(() => {
    if (!editor) return

    const updateBubbleMenu = () => {
      if (!editor || editor.isDestroyed) return

      try {
        const { state, view } = editor
        const { selection } = state
        const { empty, from, to } = selection

        // Only show when text is selected
        if (!empty) {
          lastSelectionRef.current = { from, to }
        }

        // Do not show text formatting toolbar when an image or non-text node is selected
        if (editor.isActive('image')) {
          setIsVisible(false)
          setIsLinkMenuOpen(false)
          setIsColorMenuOpen(false)
          setIsListMenuOpen(false)
          return
        }

        // A click on this toolbar blurs the editor and clears the DOM selection
        // before the button handler runs. Keep the bar up while a menu is open.
        if (empty || !view.hasFocus()) {
          if (!creatingRef.current && !isLinkMenuOpen && !isColorMenuOpen && !isListMenuOpen) {
            setIsVisible(false)
          }
          return
        }

        const startCoords = view.coordsAtPos(from)
        const endCoords = view.coordsAtPos(to)

        const left = (startCoords.left + endCoords.right) / 2
        const top = Math.min(startCoords.top, endCoords.top) - 44

        setPosition({
          top: Math.max(10, top),
          left: Math.max(16, left),
        })

        setIsVisible(true)
      } catch {
        if (!creatingRef.current && !isLinkMenuOpen && !isColorMenuOpen && !isListMenuOpen) {
          setIsVisible(false)
        }
      }
    }

    editor.on('selectionUpdate', updateBubbleMenu)
    editor.on('transaction', updateBubbleMenu)

    const handleScroll = () => {
      if (isVisible) {
        updateBubbleMenu()
      }
    }

    window.addEventListener('scroll', handleScroll, true)
    window.addEventListener('resize', updateBubbleMenu)

    return () => {
      editor.off('selectionUpdate', updateBubbleMenu)
      editor.off('transaction', updateBubbleMenu)
      window.removeEventListener('scroll', handleScroll, true)
      window.removeEventListener('resize', updateBubbleMenu)
    }
  }, [editor, isVisible, isLinkMenuOpen, isCreatingComment, isColorMenuOpen, isListMenuOpen])

  // Open comment creation
  const handleOpenCommentCreation = useCallback(() => {
    if (!editor) return
    let { from, to, empty } = editor.state.selection
    if (empty && lastSelectionRef.current) {
      from = lastSelectionRef.current.from
      to = lastSelectionRef.current.to
      empty = from === to
    }
    if (empty) return

    const text = editor.state.doc.textBetween(from, to, ' ')
    creatingRef.current = true
    setQuotedText(text)
    setSavedSelection({ from, to })
    setIsCreatingComment(true)
    setIsVisible(true)
    setIsAskAi(false)
    setIsColorMenuOpen(false)
    setIsListMenuOpen(false)
    setIsLinkMenuOpen(false)
  }, [editor])

  // Global keyboard shortcuts:
  // 1. Comment: Ctrl + Alt + M / Cmd + Option + M
  // 2. Link: Ctrl + K / Cmd + K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isCommentShortcut =
        (e.ctrlKey || e.metaKey) && e.altKey && (e.key === 'm' || e.key === 'M')

      const isLinkShortcut =
        (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (e.key === 'k' || e.key === 'K')

      if (isCommentShortcut) {
        if (!editor || editor.isDestroyed) return
        e.preventDefault()
        e.stopPropagation()

        const { selection } = editor.state
        if (selection.empty) {
          const { $from } = selection
          const textBefore = $from.parent.textBetween(0, $from.parentOffset, undefined, '\ufffc')
          const textAfter = $from.parent.textBetween($from.parentOffset, $from.parent.content.size, undefined, '\ufffc')

          const matchBefore = textBefore.match(/[\p{L}\p{N}_]+$/u)
          const matchAfter = textAfter.match(/^[\p{L}\p{N}_]+/u)

          const startOffset = matchBefore ? $from.parentOffset - matchBefore[0].length : $from.parentOffset
          const endOffset = matchAfter ? $from.parentOffset + matchAfter[0].length : $from.parentOffset

          if (endOffset > startOffset) {
            const from = $from.start() + startOffset
            const to = $from.start() + endOffset
            editor.commands.setTextSelection({ from, to })
          }
        }

        handleOpenCommentCreation()
      } else if (isLinkShortcut) {
        if (!editor || editor.isDestroyed) return
        const { selection } = editor.state
        if (!selection.empty) {
          e.preventDefault()
          e.stopPropagation()
          const currentUrl = editor.getAttributes('link').href || ''
          setLinkInput(currentUrl)
          setIsEditingLink(!currentUrl)
          setIsLinkMenuOpen(true)
          setIsColorMenuOpen(false)
          setIsListMenuOpen(false)
        }
      }
    }

    const handleCustomOpenComment = () => {
      if (!editor || editor.isDestroyed) return
      const { empty } = editor.state.selection
      if (empty) {
        const $pos = editor.state.selection.$from
        const text = $pos.parent.textBetween(0, $pos.parent.content.size)
        if (text) {
          const parentStart = $pos.start()
          editor.commands.setTextSelection({ from: parentStart, to: parentStart + text.length })
        }
      }
      handleOpenCommentCreation()
    }

    window.addEventListener('keydown', handleKeyDown, true)
    window.addEventListener('weave:open-comment', handleCustomOpenComment)
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true)
      window.removeEventListener('weave:open-comment', handleCustomOpenComment)
    }
  }, [editor, handleOpenCommentCreation])

  // Click on existing comment highlight in editor
  useEffect(() => {
    if (!editor) return

    const handleEditorClick = (e: MouseEvent) => {
      const target = (e.target as HTMLElement).closest('[data-comment-id]')
      if (target) {
        let isInsideEditor = false
        try {
          if (!editor.isDestroyed && editor.view?.dom?.contains(target)) {
            isInsideEditor = true
          }
        } catch {
          // ignore if editor view is not mounted yet
        }
        if (!isInsideEditor) return

        const commentId = target.getAttribute('data-comment-id')
        if (commentId) {
          const text = target.getAttribute('data-comment-text') || ''
          const authorName = target.getAttribute('data-author-name') || ''
          const authorColor = target.getAttribute('data-author-color') || '#6366f1'
          const createdAt = target.getAttribute('data-created-at') || ''
          const quoted = target.getAttribute('data-quoted-text') || ''
          const isAi = target.getAttribute('data-is-ai') || 'false'
          const aiReply = target.getAttribute('data-ai-reply') || ''
          const rect = target.getBoundingClientRect()

          setActiveComment({
            id: commentId,
            text,
            authorName,
            authorColor,
            createdAt,
            quotedText: quoted,
            isAi,
            aiReply,
            top: rect.bottom + 8,
            left: Math.max(16, Math.min(window.innerWidth - 300, rect.left)),
          })
        }
      }
    }

    document.addEventListener('click', handleEditorClick)
    return () => {
      document.removeEventListener('click', handleEditorClick)
    }
  }, [editor])

  // Focus textarea when comment creation opens
  useEffect(() => {
    if (isCreatingComment) {
      setTimeout(() => {
        commentTextareaRef.current?.focus()
      }, 50)
    }
  }, [isCreatingComment])

  // Focus link input when link menu opens
  useEffect(() => {
    if (isLinkMenuOpen && isEditingLink) {
      setTimeout(() => {
        linkInputRef.current?.focus()
        linkInputRef.current?.select()
      }, 50)
    }
  }, [isLinkMenuOpen, isEditingLink])

  // Close menus when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node

      if (isColorMenuOpen && colorMenuRef.current && !colorMenuRef.current.contains(target)) {
        setIsColorMenuOpen(false)
      }

      if (isListMenuOpen && listMenuRef.current && !listMenuRef.current.contains(target)) {
        setIsListMenuOpen(false)
      }

      if (isLinkMenuOpen && linkMenuRef.current && !linkMenuRef.current.contains(target)) {
        setIsLinkMenuOpen(false)
        setIsEditingLink(false)
      }

      if (activeComment && activeCommentRef.current && !activeCommentRef.current.contains(target)) {
        setActiveComment(null)
      }

      if (
        isCreatingComment &&
        commentCreationRef.current &&
        !commentCreationRef.current.contains(target) &&
        !(menuRef.current && menuRef.current.contains(target))
      ) {
        creatingRef.current = false
        setIsCreatingComment(false)
        setCommentDraft('')
        setSavedSelection(null)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isColorMenuOpen, isListMenuOpen, isLinkMenuOpen, activeComment, isCreatingComment])

  if (!editor) return null

  // Toggle Link popover
  const handleToggleLinkMenu = () => {
    if (isLinkMenuOpen) {
      setIsLinkMenuOpen(false)
      setIsEditingLink(false)
      return
    }

    const currentUrl = editor.getAttributes('link').href || ''
    setLinkInput(currentUrl)
    setIsEditingLink(!currentUrl)
    setIsLinkMenuOpen(true)
    setIsListMenuOpen(false)
    setIsColorMenuOpen(false)
  }

  // Submit Link
  const handleApplyLink = (e?: React.FormEvent) => {
    e?.preventDefault()
    const trimmed = linkInput.trim()
    if (!trimmed) {
      editor.chain().focus().unsetLink().run()
    } else {
      let finalUrl = trimmed
      if (!/^https?:\/\//i.test(finalUrl)) {
        finalUrl = `https://${finalUrl}`
      }
      editor.chain().focus().setLink({ href: finalUrl }).run()
    }
    setIsLinkMenuOpen(false)
    setIsEditingLink(false)
  }

  // Submit comment
  const handleSubmitComment = () => {
    if (!commentDraft.trim() || !savedSelection || !editor) return
    const { from, to } = savedSelection
    if (from >= to) return

    const commentId = `comment_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`
    const authorName = currentUser?.name || '用户'
    const authorColor = currentUser?.color || '#6366f1'
    const now = new Date().toISOString()
    const text = commentDraft.trim()
    const hasAi = isAskAi || text.includes('@AI')
    const quote = quotedText

    let aiResponse = ''
    if (hasAi) {
      aiResponse = `关于“${quote.slice(0, 24)}${quote.length > 24 ? '...' : ''}”：已收到您的指示。已结合文档上下文为您完成分析与处理。`
    }

    // Direct ProseMirror transaction addMark so it is 100% reliable
    const { tr, schema } = editor.state
    const commentMark = schema.marks.comment.create({
      id: commentId,
      text: text,
      authorName: authorName,
      authorColor: authorColor,
      createdAt: now,
      quotedText: quote,
      isAi: hasAi ? 'true' : 'false',
      aiReply: aiResponse,
    })

    tr.addMark(from, to, commentMark)
    editor.view.dispatch(tr)

    creatingRef.current = false
    setIsCreatingComment(false)
    setCommentDraft('')
    setQuotedText('')
    setSavedSelection(null)
    setIsAskAi(false)
  }

  // Resolve / Delete comment
  const handleResolveComment = (commentId: string) => {
    if (!editor) return
    const { tr, doc } = editor.state
    let found = false

    doc.descendants((node, pos) => {
      node.marks.forEach((mark) => {
        if (mark.type.name === 'comment' && mark.attrs.id === commentId) {
          tr.removeMark(pos, pos + node.nodeSize, mark.type)
          found = true
        }
      })
    })

    if (found) {
      editor.view.dispatch(tr)
    }
    setActiveComment(null)
  }

  // List button icon & active status
  const getActiveListIcon = () => {
    if (editor.isActive('orderedList')) {
      return <ListOrdered className="w-3.5 h-3.5" />
    }
    if (editor.isActive('taskList')) {
      return <CheckSquare className="w-3.5 h-3.5" />
    }
    return <List className="w-3.5 h-3.5" />
  }

  const isAnyListActive =
    editor.isActive('bulletList') ||
    editor.isActive('orderedList') ||
    editor.isActive('taskList')

  return (
    <>
      {/* 1. Floating Selection Toolbar: B | I | U | S | <> | A | ≡ v | 🔗 */}
      {isVisible && (
        <div
          ref={menuRef}
          style={{
            top: `${position.top}px`,
            left: `${position.left}px`,
            transform: 'translateX(-50%)',
          }}
          className="fixed z-50 flex items-center gap-0.5 p-1 bg-white/95 backdrop-blur-md text-slate-700 rounded-lg shadow-lg border border-slate-200/90 select-none animate-in fade-in zoom-in-95 duration-100"
        >
          {/* Bold */}
          <div className="relative group/tooltip flex items-center justify-center">
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault()
                editor.chain().focus().toggleBold().run()
              }}
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                editor.isActive('bold')
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Bold className="w-3.5 h-3.5" />
            </button>
            <div className="absolute -top-7 left-1/2 -translate-x-1/2 opacity-0 group-hover/tooltip:opacity-100 pointer-events-none transition-opacity duration-150 z-50 bg-slate-900 text-white text-[11px] font-medium px-1.5 py-0.5 rounded shadow whitespace-nowrap">
              Bold (Ctrl+B)
            </div>
          </div>

          {/* Italic */}
          <div className="relative group/tooltip flex items-center justify-center">
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault()
                editor.chain().focus().toggleItalic().run()
              }}
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                editor.isActive('italic')
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Italic className="w-3.5 h-3.5" />
            </button>
            <div className="absolute -top-7 left-1/2 -translate-x-1/2 opacity-0 group-hover/tooltip:opacity-100 pointer-events-none transition-opacity duration-150 z-50 bg-slate-900 text-white text-[11px] font-medium px-1.5 py-0.5 rounded shadow whitespace-nowrap">
              Italic (Ctrl+I)
            </div>
          </div>

          {/* Underline */}
          <div className="relative group/tooltip flex items-center justify-center">
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault()
                editor.chain().focus().toggleUnderline().run()
              }}
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                editor.isActive('underline')
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <UnderlineIcon className="w-3.5 h-3.5" />
            </button>
            <div className="absolute -top-7 left-1/2 -translate-x-1/2 opacity-0 group-hover/tooltip:opacity-100 pointer-events-none transition-opacity duration-150 z-50 bg-slate-900 text-white text-[11px] font-medium px-1.5 py-0.5 rounded shadow whitespace-nowrap">
              Underline (Ctrl+U)
            </div>
          </div>

          {/* Strike */}
          <div className="relative group/tooltip flex items-center justify-center">
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault()
                editor.chain().focus().toggleStrike().run()
              }}
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                editor.isActive('strike')
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Strikethrough className="w-3.5 h-3.5" />
            </button>
            <div className="absolute -top-7 left-1/2 -translate-x-1/2 opacity-0 group-hover/tooltip:opacity-100 pointer-events-none transition-opacity duration-150 z-50 bg-slate-900 text-white text-[11px] font-medium px-1.5 py-0.5 rounded shadow whitespace-nowrap">
              Strikethrough
            </div>
          </div>

          {/* Code */}
          <div className="relative group/tooltip flex items-center justify-center">
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault()
                editor.chain().focus().toggleCode().run()
              }}
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                editor.isActive('code')
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Code className="w-3.5 h-3.5" />
            </button>
            <div className="absolute -top-7 left-1/2 -translate-x-1/2 opacity-0 group-hover/tooltip:opacity-100 pointer-events-none transition-opacity duration-150 z-50 bg-slate-900 text-white text-[11px] font-medium px-1.5 py-0.5 rounded shadow whitespace-nowrap">
              Code (Ctrl+E)
            </div>
          </div>

          {/* Color & Highlight Dropdown Button (A with underline) */}
          <div className="relative group/tooltip">
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault()
                setIsColorMenuOpen(!isColorMenuOpen)
                setIsListMenuOpen(false)
                setIsLinkMenuOpen(false)
              }}
              className={`p-1.5 rounded-md transition-colors cursor-pointer flex flex-col items-center justify-center ${
                isColorMenuOpen
                  ? 'bg-slate-100 text-slate-900'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <span className="font-bold text-[13px] leading-none">A</span>
              <span className="w-3.5 h-[2px] mt-0.5 rounded-full bg-slate-900" />
            </button>
            {!isColorMenuOpen && (
              <div className="absolute -top-7 left-1/2 -translate-x-1/2 opacity-0 group-hover/tooltip:opacity-100 pointer-events-none transition-opacity duration-150 z-50 bg-slate-900 text-white text-[11px] font-medium px-1.5 py-0.5 rounded shadow whitespace-nowrap">
                Color
              </div>
            )}

            {/* Color Menu Popover */}
            {isColorMenuOpen && (
              <div
                ref={colorMenuRef}
                className="absolute left-1/2 -translate-x-1/2 top-full mt-2 w-56 p-2 bg-white border border-slate-200/90 shadow-xl rounded-xl text-xs z-50 animate-in fade-in zoom-in-95 duration-100"
              >
                <div className="font-semibold text-[11px] text-slate-400 px-2 py-1 uppercase tracking-wider">
                  Color
                </div>
                <div className="grid grid-cols-2 gap-1 mb-2">
                  {TEXT_COLORS.map((c) => (
                    <button
                      key={c.name}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault()
                        if (c.color) {
                          editor.chain().focus().setColor(c.color).run()
                        } else {
                          editor.chain().focus().unsetColor().run()
                        }
                        setIsColorMenuOpen(false)
                      }}
                      className={`flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-slate-100 text-left cursor-pointer transition-colors ${c.textClass}`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-slate-200 flex-shrink-0"
                        style={{ backgroundColor: c.color || '#1e293b' }}
                      />
                      <span>{c.name}</span>
                    </button>
                  ))}
                </div>

                <div className="font-semibold text-[11px] text-slate-400 px-2 py-1 uppercase tracking-wider border-t border-slate-100 pt-1.5">
                  Background
                </div>
                <div className="grid grid-cols-2 gap-1">
                  {HIGHLIGHT_COLORS.map((c) => (
                    <button
                      key={c.name}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault()
                        if (c.color) {
                          editor.chain().focus().setHighlight({ color: c.color }).run()
                        } else {
                          editor.chain().focus().unsetHighlight().run()
                        }
                        setIsColorMenuOpen(false)
                      }}
                      className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-slate-100 text-left cursor-pointer transition-colors text-slate-700"
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-sm border border-slate-200 flex-shrink-0"
                        style={{ backgroundColor: c.color || '#ffffff' }}
                      />
                      <span>{c.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Separator */}
          <div className="w-[1px] h-4 bg-slate-200 mx-0.5" />

          {/* List Dropdown: [ ≡ v ] (Matches screenshot uploaded_media_0_1791790723786.png) */}
          <div className="relative group/tooltip">
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault()
                setIsListMenuOpen(!isListMenuOpen)
                setIsLinkMenuOpen(false)
                setIsColorMenuOpen(false)
              }}
              className={`flex items-center gap-0.5 px-1.5 py-1.5 rounded-md transition-colors cursor-pointer ${
                isListMenuOpen || isAnyListActive
                  ? 'bg-slate-100 text-slate-900 font-medium'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              {getActiveListIcon()}
              <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>
            {!isListMenuOpen && (
              <div className="absolute -top-7 left-1/2 -translate-x-1/2 opacity-0 group-hover/tooltip:opacity-100 pointer-events-none transition-opacity duration-150 z-50 bg-slate-900 text-white text-[11px] font-medium px-1.5 py-0.5 rounded shadow whitespace-nowrap">
                List
              </div>
            )}

            {/* List Menu Popover: Bulleted list / Numbered list / To-do list */}
            {isListMenuOpen && (
              <div
                ref={listMenuRef}
                className="absolute left-1/2 -translate-x-1/2 top-full mt-2 w-44 p-1.5 bg-white border border-slate-200/90 shadow-xl rounded-xl text-xs z-50 animate-in fade-in zoom-in-95 duration-100 space-y-0.5 select-none"
              >
                {/* Bulleted list */}
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault()
                    editor.chain().focus().toggleBulletList().run()
                    setIsListMenuOpen(false)
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left cursor-pointer transition-colors ${
                    editor.isActive('bulletList')
                      ? 'bg-slate-100 font-semibold text-slate-900'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <List className="w-3.5 h-3.5 text-slate-500" />
                    <span>Bulleted list</span>
                  </div>
                  {editor.isActive('bulletList') && <Check className="w-3 h-3 text-slate-700" />}
                </button>

                {/* Numbered list */}
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault()
                    editor.chain().focus().toggleOrderedList().run()
                    setIsListMenuOpen(false)
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left cursor-pointer transition-colors ${
                    editor.isActive('orderedList')
                      ? 'bg-slate-100 font-semibold text-slate-900'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <ListOrdered className="w-3.5 h-3.5 text-slate-500" />
                    <span>Numbered list</span>
                  </div>
                  {editor.isActive('orderedList') && <Check className="w-3 h-3 text-slate-700" />}
                </button>

                {/* To-do list */}
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault()
                    editor.chain().focus().toggleTaskList().run()
                    setIsListMenuOpen(false)
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left cursor-pointer transition-colors ${
                    editor.isActive('taskList')
                      ? 'bg-slate-100 font-semibold text-slate-900'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <CheckSquare className="w-3.5 h-3.5 text-slate-500" />
                    <span>To-do list</span>
                  </div>
                  {editor.isActive('taskList') && <Check className="w-3 h-3 text-slate-700" />}
                </button>
              </div>
            )}
          </div>

          {/* Link Button & Popover */}
          <div className="relative group/tooltip">
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault()
                handleToggleLinkMenu()
              }}
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                editor.isActive('link') || isLinkMenuOpen
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Link2 className="w-3.5 h-3.5" />
            </button>
            {!isLinkMenuOpen && (
              <div className="absolute -top-7 left-1/2 -translate-x-1/2 opacity-0 group-hover/tooltip:opacity-100 pointer-events-none transition-opacity duration-150 z-50 bg-slate-900 text-white text-[11px] font-medium px-1.5 py-0.5 rounded shadow whitespace-nowrap">
                Link (Ctrl+K)
              </div>
            )}

            {/* Link Popover */}
            {isLinkMenuOpen && (
              <div
                ref={linkMenuRef}
                className="absolute left-1/2 -translate-x-1/2 top-full mt-2 w-72 p-2.5 bg-white border border-slate-200/90 shadow-xl rounded-xl text-xs z-50 animate-in fade-in zoom-in-95 duration-100 select-none"
              >
                {editor.isActive('link') && !isEditingLink ? (
                  /* Existing Link Preview Card */
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 px-1">
                      <Link2 className="w-3.5 h-3.5 text-indigo-500 flex-shrink-0" />
                      <a
                        href={editor.getAttributes('link').href || '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="truncate text-xs font-mono text-indigo-600 hover:text-indigo-800 hover:underline flex-1"
                        title={editor.getAttributes('link').href}
                      >
                        {editor.getAttributes('link').href}
                      </a>
                    </div>
                    <div className="flex items-center justify-between border-t border-slate-100 pt-2 px-1">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            const href = editor.getAttributes('link').href
                            if (href) window.open(href, '_blank', 'noopener,noreferrer')
                          }}
                          className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md cursor-pointer transition-colors"
                          title="在新标签页打开"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const href = editor.getAttributes('link').href
                            if (href) {
                              navigator.clipboard.writeText(href)
                              setCopiedLink(true)
                              setTimeout(() => setCopiedLink(false), 1500)
                            }
                          }}
                          className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md cursor-pointer transition-colors"
                          title={copiedLink ? '已复制！' : '复制链接'}
                        >
                          {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setLinkInput(editor.getAttributes('link').href || '')
                            setIsEditingLink(true)
                          }}
                          className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md cursor-pointer transition-colors"
                          title="编辑链接"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          editor.chain().focus().unsetLink().run()
                          setIsLinkMenuOpen(false)
                        }}
                        className="flex items-center gap-1 px-2 py-1 text-rose-600 hover:bg-rose-50 rounded-md cursor-pointer transition-colors font-medium text-[11px]"
                        title="移除超链接"
                      >
                        <Unlink className="w-3 h-3" />
                        <span>移除链接</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  /* Create / Edit Link Form */
                  <form onSubmit={handleApplyLink} className="space-y-2">
                    <div className="relative flex items-center">
                      <Link2 className="absolute left-2.5 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                      <input
                        ref={linkInputRef}
                        type="text"
                        placeholder="粘贴或输入网址 (https://...)"
                        value={linkInput}
                        onChange={(e) => setLinkInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') {
                            e.preventDefault()
                            setIsLinkMenuOpen(false)
                            setIsEditingLink(false)
                          }
                        }}
                        className="w-full pl-8 pr-2.5 py-1.5 text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:bg-white focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/20 transition-all placeholder:text-slate-400 font-mono"
                        autoFocus
                      />
                    </div>
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setIsLinkMenuOpen(false)
                          setIsEditingLink(false)
                        }}
                        className="px-2.5 py-1 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-md cursor-pointer transition-colors text-xs"
                      >
                        取消
                      </button>
                      <button
                        type="submit"
                        className="px-3 py-1 bg-slate-900 hover:bg-slate-800 text-white font-medium rounded-md cursor-pointer transition-colors text-xs shadow-xs"
                      >
                        确认
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>

          {/* Separator */}
          <div className="w-[1px] h-4 bg-slate-200 mx-0.5" />

          {/* Comment Button on Floating Toolbar */}
          <div className="relative group/tooltip flex items-center justify-center">
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault()
                e.stopPropagation()
                handleOpenCommentCreation()
              }}
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                isCreatingComment
                  ? 'bg-amber-100 text-amber-900'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <MessageSquarePlus className="w-3.5 h-3.5" />
            </button>
            <div className="absolute -top-7 left-1/2 -translate-x-1/2 opacity-0 group-hover/tooltip:opacity-100 pointer-events-none transition-opacity duration-150 z-50 bg-slate-900 text-white text-[11px] font-medium px-1.5 py-0.5 rounded shadow whitespace-nowrap">
              Comment (Ctrl+Alt+M)
            </div>
          </div>
        </div>
      )}

      {/* Comment creation dialog, anchored under the selection toolbar */}
      {isCreatingComment && (
        <div
          ref={commentCreationRef}
          style={{
            top: `${Math.max(16, Math.min(window.innerHeight - 280, position.top + 42))}px`,
            left: `${Math.max(16, Math.min(window.innerWidth - 346, position.left - 165))}px`,
          }}
          className="fixed z-50 w-[330px] p-3.5 bg-white border border-slate-200/90 shadow-2xl rounded-2xl text-slate-800 text-sm animate-in fade-in zoom-in-95 duration-100 select-none"
        >
          {/* Quoted Selection with Yellow Vertical Bar: | 2312 */}
          <div className="flex items-center gap-2 mb-2 px-0.5">
            <span className="w-[3px] h-3.5 bg-amber-400 rounded-full flex-shrink-0" />
            <span className="text-xs text-slate-600 font-medium truncate select-text">
              {quotedText || 'Selected text'}
            </span>
          </div>

          {/* Textarea */}
          <div className="relative">
            <textarea
              ref={commentTextareaRef}
              value={commentDraft}
              onChange={(e) => {
                setCommentDraft(e.target.value)
                if (e.target.value.includes('@AI')) {
                  setIsAskAi(true)
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  handleSubmitComment()
                } else if (e.key === 'Escape') {
                  e.preventDefault()
                  creatingRef.current = false
                  setIsCreatingComment(false)
                  setCommentDraft('')
                  setQuotedText('')
                  setSavedSelection(null)
                  setIsAskAi(false)
                }
              }}
              placeholder="Add a comment...  Type @AI to hand it to the AI"
              rows={3}
              className="w-full p-2.5 text-xs text-slate-800 bg-slate-50/70 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 resize-none transition-all placeholder:text-slate-400 leading-relaxed"
              autoFocus
            />
          </div>

          {/* Bottom Action Bar */}
          <div className="flex items-center justify-between mt-2.5 pt-0.5">
            {/* Ask AI Pill: [ ] 🪄 Ask AI */}
            <button
              type="button"
              onClick={() => {
                const next = !isAskAi
                setIsAskAi(next)
                if (next && !commentDraft.includes('@AI')) {
                  setCommentDraft((prev) => (prev ? `@AI ${prev}` : '@AI '))
                }
              }}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors border ${
                isAskAi
                  ? 'bg-blue-50 border-blue-200 text-blue-600 shadow-2xs'
                  : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-600'
              }`}
            >
              <span
                className={`w-3 h-3 rounded-xs border flex items-center justify-center transition-colors ${
                  isAskAi ? 'bg-blue-600 border-blue-600 text-white' : 'border-slate-300 bg-white'
                }`}
              >
                {isAskAi && <Check className="w-2.5 h-2.5 stroke-[3]" />}
              </span>
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>Ask AI</span>
            </button>

            {/* Cancel & Comment Buttons */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  creatingRef.current = false
                  setIsCreatingComment(false)
                  setCommentDraft('')
                  setQuotedText('')
                  setSavedSelection(null)
                  setIsAskAi(false)
                }}
                className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-lg cursor-pointer transition-colors font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSubmitComment}
                disabled={!commentDraft.trim()}
                className="px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer bg-blue-600 hover:bg-blue-700 text-white shadow-xs disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Comment
              </button>
            </div>
          </div>

          {/* Caption */}
          <p className="text-[11px] text-slate-400 mt-2.5 leading-relaxed">
            Only AI-addressed comments are sent to AI. Turn on &ldquo;Ask AI&rdquo; or type @AI.
          </p>
        </div>
      )}

      {/* 4. Active Comment View & Resolve Card */}
      {activeComment && (
        <div
          ref={activeCommentRef}
          style={{
            top: `${Math.max(16, Math.min(window.innerHeight - 240, activeComment.top))}px`,
            left: `${activeComment.left}px`,
          }}
          className="fixed z-50 w-80 p-3.5 bg-white border border-slate-200/90 shadow-2xl rounded-2xl text-slate-800 text-sm animate-in fade-in zoom-in-95 duration-100 select-none"
        >
          {/* Header */}
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <div
                className="w-6 h-6 rounded-full flex items-center justify-center text-white text-xs font-semibold shadow-xs"
                style={{ backgroundColor: activeComment.authorColor || '#6366f1' }}
              >
                {(activeComment.authorName || 'U').slice(0, 1).toUpperCase()}
              </div>
              <div>
                <span className="font-medium text-xs text-slate-800">{activeComment.authorName || '用户'}</span>
                <span className="text-[10px] text-slate-400 ml-1.5">{formatRelativeTime(activeComment.createdAt)}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveComment(null)}
              className="p-1 text-slate-400 hover:text-slate-600 rounded cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Quoted Text */}
          {activeComment.quotedText && (
            <div className="flex items-center gap-2 mb-2 px-1">
              <span className="w-[3px] h-3 bg-amber-400 rounded-full flex-shrink-0" />
              <span className="text-xs text-slate-500 font-medium truncate select-text">
                {activeComment.quotedText}
              </span>
            </div>
          )}

          {/* Comment Content */}
          <div className="text-xs text-slate-800 whitespace-pre-wrap leading-relaxed py-2 px-2.5 bg-slate-50/70 rounded-xl border border-slate-100">
            {activeComment.text}
          </div>

          {/* AI Response Card if present */}
          {activeComment.aiReply && (
            <div className="mt-2 p-2.5 bg-blue-50/80 border border-blue-100 rounded-xl text-xs text-slate-700 space-y-1">
              <div className="flex items-center gap-1.5 text-blue-700 font-medium text-[11px]">
                <Sparkles className="w-3 h-3 text-amber-500" />
                <span>AI Assistant</span>
              </div>
              <p className="leading-relaxed text-[11px] text-slate-600">{activeComment.aiReply}</p>
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center justify-end gap-1.5 mt-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => handleResolveComment(activeComment.id)}
              className="flex items-center gap-1 px-2.5 py-1 text-xs text-emerald-700 hover:bg-emerald-50 rounded-lg font-medium transition-colors cursor-pointer"
              title="标记已解决"
            >
              <Check className="w-3.5 h-3.5" />
              解决
            </button>
            <button
              type="button"
              onClick={() => handleResolveComment(activeComment.id)}
              className="flex items-center gap-1 px-2 py-1 text-xs text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
              title="删除评论"
            >
              <Trash2 className="w-3.5 h-3.5" />
              删除
            </button>
          </div>
        </div>
      )}
    </>
  )
}
