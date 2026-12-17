import React, { useEffect, useState, useRef } from 'react'
import { useEditor, EditorContent, type Editor } from '@tiptap/react'
import { uploadAndInsertImage } from './upload'
import StarterKit from '@tiptap/starter-kit'
import { TaskList } from '@tiptap/extension-task-list'
import { TaskItem } from '@tiptap/extension-task-item'
import { Table } from '@tiptap/extension-table'
import { TableRow } from '@tiptap/extension-table-row'
import { CustomTableHeader, CustomTableCell } from './extensions/TableExtensions'
import { CustomImage } from './extensions/CustomImage.ts'
import { ImageToolbar } from './ImageToolbar.tsx'
import { Underline } from '@tiptap/extension-underline'
import { Highlight } from '@tiptap/extension-highlight'
import { Link } from '@tiptap/extension-link'
import { Collaboration } from '@tiptap/extension-collaboration'
import { CollaborationCaret } from '@tiptap/extension-collaboration-caret'
import { Placeholder } from '@tiptap/extension-placeholder'
import * as Y from 'yjs'
import { WebsocketProvider } from 'y-websocket'
import { Image as ImageIcon, ListTree, X, Clock } from 'lucide-react'
import type { User, CollaboratorUser } from '../types'
import { TextStyle } from '@tiptap/extension-text-style'
import { Color } from '@tiptap/extension-color'
import { Comment } from './extensions/Comment'
import { Callout } from './extensions/Callout'
import { ToggleBlock } from './extensions/Toggle'
import { CustomCodeBlock } from './extensions/CodeBlock'
import { BlockId } from './extensions/BlockId'
import { TableControls } from './TableControls'
import { SlashCommandMenu } from './SlashCommandMenu'
import { BubbleMenu } from './BubbleMenu'
import { BlockHandle } from './BlockHandle'
import { ErrorBoundary } from '../components/ErrorBoundary'
import { MobileKeyboardToolbar } from './MobileKeyboardToolbar'
import { Popover } from '@base-ui/react'
import { EmojiPicker } from '../components/EmojiPicker'
import { CoverPicker } from '../components/CoverPicker'
import { DocumentOutline } from '../components/DocumentOutline'
import { SubpagesModule } from '../components/SubpagesModule'
import { Breadcrumbs } from '../components/Breadcrumbs'
import { formatCompactCount } from '../lib/utils'
import { checkHasContent } from './contentCheck'
import { trimEditorEmptyBlocks } from './blockTrim'
import type { Document } from '../types'
import {
  PERSIST_ACK,
  type SaveStatus,
  encodeYjsSyncUpdate,
  fnv1a64Hex,
  readPersistAck,
} from './persist'

interface EditorProps {
  docId: string
  title: string
  icon?: string
  cover?: string
  currentUser: User
  isFullWidth?: boolean
  isReadOnly?: boolean
  isOutlineOpen?: boolean
  isHeaderVisible?: boolean
  onCloseOutline?: () => void
  onTitleChange: (newTitle: string) => void
  onIconChange: (newIcon: string) => void
  onCoverChange?: (newCover: string) => void
  onCollaboratorsChange?: (collaborators: CollaboratorUser[]) => void
  onSaveStatus?: (status: SaveStatus) => void
  onWordCountChange?: (counts: { words: number; characters: number }) => void
  currentDoc?: Document
  subpages?: Document[]
  allDocuments?: Document[]
  isSubpagesVisible?: boolean
  onToggleSubpagesVisible?: () => void
  onSelectDoc?: (id: string) => void
  onCreateSubpage?: () => void
  breadcrumbPath?: Document[]
  wordCounts?: { words: number; characters: number }
}

export const WeaveEditor: React.FC<EditorProps> = ({
  docId,
  title,
  icon = '📄',
  cover = '',
  currentUser,
  isFullWidth = false,
  isReadOnly = true,
  isOutlineOpen = true,
  isHeaderVisible = true,
  onCloseOutline,
  onTitleChange,
  onIconChange,
  onCoverChange,
  onCollaboratorsChange,
  onSaveStatus,
  onWordCountChange,
  currentDoc,
  subpages,
  allDocuments,
  isSubpagesVisible = true,
  onToggleSubpagesVisible,
  onSelectDoc,
  onCreateSubpage,
  breadcrumbPath,
  wordCounts,
}) => {
  const [isEmojiPickerOpen, setIsEmojiPickerOpen] = useState(false)
  const [isCoverPickerOpen, setIsCoverPickerOpen] = useState(false)
  const [titleSaving, setTitleSaving] = useState(false)
  const titleTextareaRef = useRef<HTMLTextAreaElement>(null)
  const pendingRef = useRef(new Map<string, Uint8Array>())
  const pendingCountRef = useRef(0)
  const connRef = useRef<'connecting' | 'connected' | 'disconnected'>('connecting')
  const bodySavingRef = useRef(false)
  const titleSavingRef = useRef(false)
  const localTitleRef = useRef(title)
  const titlePropRef = useRef(title)
  const onSaveStatusRef = useRef(onSaveStatus)
  const onTitleChangeRef = useRef(onTitleChange)
  const providerRef = useRef<WebsocketProvider | null>(null)
  const editorRef = useRef<Editor | null>(null)
  const isReadOnlyRef = useRef(isReadOnly)
  isReadOnlyRef.current = isReadOnly

  // Local title state for immediate responsive typing
  const [localTitle, setLocalTitle] = useState(title)
  const [hasContent, setHasContent] = useState(false)
  const [localWordCounts, setLocalWordCounts] = useState<{ words: number; characters: number }>(() => ({
    words: wordCounts?.words ?? 0,
    characters: wordCounts?.characters ?? 0,
  }))
  const effectiveWordCounts = wordCounts || localWordCounts

  const emitSaveStatusRef = useRef<() => void>(() => {})
  const flushSaveRef = useRef<() => Promise<void>>(async () => {})
  const saveTitleRef = useRef<() => Promise<void>>(async () => {})

  useEffect(() => {
    setLocalTitle(title)
  }, [title])

  // Auto-resize title textarea
  useEffect(() => {
    if (titleTextareaRef.current) {
      titleTextareaRef.current.style.height = 'auto'
      titleTextareaRef.current.style.height = `${titleTextareaRef.current.scrollHeight}px`
    }
  }, [localTitle])

  // Y.Doc + WebsocketProvider are created inside an effect (not useMemo):
  // with StrictMode the mount effect runs, cleans up, and re-runs, so anything
  // created in useMemo would be destroyed by the first cleanup and never
  // replaced, leaving a dead provider and a permanently blank editor.
  const [collab, setCollab] = useState<{ ydoc: Y.Doc; provider: WebsocketProvider } | null>(null)

  useEffect(() => {
    localTitleRef.current = localTitle
    titlePropRef.current = title
    onSaveStatusRef.current = onSaveStatus
    onTitleChangeRef.current = onTitleChange
    titleSavingRef.current = titleSaving

    const emitSaveStatus = () => {
      const pending = pendingCountRef.current > 0
      const titleDirty = localTitleRef.current.trim() !== titlePropRef.current.trim()
      const dirty = pending || titleDirty || titleSavingRef.current
      let status: SaveStatus
      if ((bodySavingRef.current && pending) || titleSavingRef.current) status = 'saving'
      else if (dirty) status = 'unsynced'
      else if (connRef.current === 'disconnected') status = 'offline'
      else if (connRef.current === 'connecting') status = 'saving'
      else status = 'synced'
      onSaveStatusRef.current?.(status)
    }
    emitSaveStatusRef.current = emitSaveStatus

    const saveTitleIfNeeded = async () => {
      const nextTitle = localTitleRef.current.trim()
      const savedTitle = titlePropRef.current.trim()
      if (!nextTitle || nextTitle === savedTitle) return
      setTitleSaving(true)
      try {
        await onTitleChangeRef.current(nextTitle)
      } finally {
        setTitleSaving(false)
      }
    }
    saveTitleRef.current = saveTitleIfNeeded
    flushSaveRef.current = async () => {
      if (editorRef.current) {
        trimEditorEmptyBlocks(editorRef.current)
      }
      const prov = providerRef.current
      const ws = prov?.ws
      if (pendingRef.current.size > 0 && ws && ws.readyState === WebSocket.OPEN) {
        bodySavingRef.current = true
        for (const update of pendingRef.current.values()) {
          ws.send(encodeYjsSyncUpdate(update))
        }
        emitSaveStatusRef.current()
      }
      await saveTitleIfNeeded()
    }

    emitSaveStatus()
  }, [localTitle, title, titleSaving, onSaveStatus, onTitleChange])

  useEffect(() => {
    const doc = new Y.Doc()
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const wsUrl = `${protocol}//${window.location.host}/ws/docs`
    const prov = new WebsocketProvider(wsUrl, docId, doc, { connect: false })
    providerRef.current = prov

    // Pre-seed local awareness before connecting to broadcast identity immediately
    if (currentUser) {
      prov.awareness.setLocalStateField('user', {
        id: currentUser.id,
        name: currentUser.name,
        avatar: currentUser.avatar,
        color: currentUser.color,
        isGuest: currentUser.id.startsWith('guest-'),
        mode: isReadOnly ? 'read' : 'edit',
      })
    }

    pendingRef.current.clear()
    pendingCountRef.current = 0
    bodySavingRef.current = false
    connRef.current = 'connecting'
    emitSaveStatusRef.current()

    const noteLocalUpdate = (update: Uint8Array, origin: unknown) => {
      if (origin === prov) return
      pendingRef.current.set(fnv1a64Hex(update), update)
      pendingCountRef.current = pendingRef.current.size
      bodySavingRef.current = false
      emitSaveStatusRef.current()
    }
    doc.on('update', noteLocalUpdate)

    const handlers = prov.messageHandlers as unknown as Array<
      ((encoder: unknown, decoder: { arr: Uint8Array; pos: number }) => void) | undefined
    >
    handlers[PERSIST_ACK] = (_encoder, decoder) => {
      const key = readPersistAck(decoder)
      if (!key || !pendingRef.current.delete(key)) return
      pendingCountRef.current = pendingRef.current.size
      if (pendingRef.current.size === 0) bodySavingRef.current = false
      emitSaveStatusRef.current()
    }

    const onStatus = (event: { status: 'connected' | 'connecting' | 'disconnected' }) => {
      connRef.current = event.status
      emitSaveStatusRef.current()
    }
    const onSync = (isSynced: boolean) => {
      if (!isSynced || pendingRef.current.size === 0) return
      const ws = prov.ws
      if (!ws || ws.readyState !== WebSocket.OPEN) return
      // Reconnect sends one full state, not the incremental updates we were waiting on.
      const full = Y.encodeStateAsUpdate(doc)
      pendingRef.current.clear()
      pendingRef.current.set(fnv1a64Hex(full), full)
      pendingCountRef.current = 1
      ws.send(encodeYjsSyncUpdate(full))
      emitSaveStatusRef.current()
    }
    prov.on('status', onStatus)
    prov.on('sync', onSync)
    prov.connect()

    const pending = pendingRef.current
    setCollab({ ydoc: doc, provider: prov })
    return () => {
      // Clear awareness immediately on unmount to prevent ghost duplicate avatars
      try {
        prov.awareness.setLocalState(null)
      } catch {
        // ignore
      }
      setCollab((cur) => (cur && cur.provider === prov ? null : cur))
      doc.off('update', noteLocalUpdate)
      prov.off('status', onStatus)
      prov.off('sync', onSync)
      prov.destroy()
      doc.destroy()
      providerRef.current = null
      pending.clear()
      pendingCountRef.current = 0
      bodySavingRef.current = false
    }
  }, [docId])

  const ydoc = collab?.ydoc ?? null
  const provider = collab?.provider ?? null

  // Update provider awareness with current user info & mode
  useEffect(() => {
    if (!provider || !currentUser) return

    provider.awareness.setLocalStateField('user', {
      id: currentUser.id,
      name: currentUser.name,
      avatar: currentUser.avatar,
      color: currentUser.color,
      isGuest: currentUser.id.startsWith('guest-'),
      mode: isReadOnly ? 'read' : 'edit',
    })
  }, [provider, currentUser, isReadOnly])

  // Track connection status and active collaborators
  useEffect(() => {
    if (!provider) return

    const handleAwarenessChange = () => {
      const states = provider.awareness.getStates()
      const localClientId = provider.awareness.clientID
      const userMap = new Map<string, CollaboratorUser>()

      states.forEach((state, clientId) => {
        if (state.user && state.user.name) {
          const userId = state.user.id || `name-${state.user.name}`
          const isCurrent =
            clientId === localClientId || (currentUser && state.user.id === currentUser.id)

          const existing = userMap.get(userId)
          if (!existing) {
            userMap.set(userId, {
              id: userId,
              clientId,
              name: state.user.name,
              avatar: state.user.avatar,
              color: state.user.color || '#6366f1',
              isGuest: state.user.isGuest ?? state.user.id?.startsWith('guest-'),
              isCurrentUser: isCurrent,
              mode: state.user.mode === 'read' ? 'read' : 'edit',
            })
          } else {
            // Deduplicate multiple connections/tabs for same user
            if (isCurrent) {
              existing.isCurrentUser = true
            }
            if (state.user.mode === 'edit') {
              existing.mode = 'edit'
            }
          }
        }
      })

      const collabs = Array.from(userMap.values())

      // Sort: current user first, then alphabetically by name
      collabs.sort((a, b) => {
        if (a.isCurrentUser) return -1
        if (b.isCurrentUser) return 1
        return a.name.localeCompare(b.name)
      })

      onCollaboratorsChange?.(collabs)
    }

    provider.awareness.on('change', handleAwarenessChange)
    handleAwarenessChange()

    return () => {
      provider.awareness.off('change', handleAwarenessChange)
    }
  }, [provider, currentUser, onCollaboratorsChange])

  // Initialize Tiptap editor with Yjs collaboration and rich Notion extensions
  const editor = useEditor(
    {
      extensions: [
        StarterKit.configure({
          undoRedo: false,
          codeBlock: false,
        }),
        CustomCodeBlock,
        TaskList,
        TaskItem.configure({
          nested: true,
        }),
        Callout,
        ToggleBlock,
        BlockId,
        Table.configure({
          resizable: true,
        }),
        TableRow,
        CustomTableHeader,
        CustomTableCell,
        CustomImage.configure({
          inline: false,
          allowBase64: true,
        }),
        Underline,
        Highlight.configure({
          multicolor: true,
        }),
        TextStyle,
        Color,
        Link.configure({
          openOnClick: false,
          autolink: true,
          defaultProtocol: 'https',
          HTMLAttributes: {
            class: 'text-indigo-600 hover:text-indigo-800 underline underline-offset-2 cursor-pointer font-medium transition-colors',
          },
        }),
        Comment,
        Placeholder.configure({
          placeholder: '开始写作…（输入 / 唤起命令）',
        }),
        ...(ydoc && provider
          ? [
              Collaboration.configure({
                document: ydoc,
              }),
              CollaborationCaret.configure({
                provider,
                user: {
                  name: currentUser.name,
                  color: currentUser.color,
                },
              }),
            ]
          : []),
      ],
      editorProps: {
        attributes: {
          class:
            'prose prose-slate max-w-none focus:outline-none text-slate-800 text-[15px] leading-relaxed',
        },
        handleClickOn: (_view, _pos, node, nodePos) => {
          if (node.type.name === 'image') {
            editorRef.current?.commands.setNodeSelection(nodePos)
            return true
          }
          return false
        },
        handlePaste: (_view, event) => {
          if (isReadOnlyRef.current) return false
          const files = event.clipboardData?.files
          if (!files || files.length === 0) return false
          const imageFiles = Array.from(files).filter(
            (f) => f.type.startsWith('image/') || /\.(png|jpe?g|gif|webp)$/i.test(f.name)
          )
          if (imageFiles.length === 0) return false

          event.preventDefault()
          const ed = editorRef.current
          if (ed) {
            for (const file of imageFiles) {
              void uploadAndInsertImage(ed, file)
            }
          }
          return true
        },
        handleDrop: (view, event, _slice, moved) => {
          if (isReadOnlyRef.current || moved) return false
          const files = event.dataTransfer?.files
          if (!files || files.length === 0) return false
          const imageFiles = Array.from(files).filter(
            (f) => f.type.startsWith('image/') || /\.(png|jpe?g|gif|webp)$/i.test(f.name)
          )
          if (imageFiles.length === 0) return false

          event.preventDefault()
          const coords = { left: event.clientX, top: event.clientY }
          const pos = view.posAtCoords(coords)?.pos
          const ed = editorRef.current
          if (ed) {
            for (const file of imageFiles) {
              void uploadAndInsertImage(ed, file, pos)
            }
          }
          return true
        },
      },
      onCreate: ({ editor }) => {
        const text = editor.getText()
        const characters = text.length
        const words = text.trim() ? text.trim().split(/\s+/).length : 0
        setLocalWordCounts({ words, characters })
        onWordCountChange?.({ words, characters })
        setHasContent(checkHasContent(editor))
      },
      onUpdate: ({ editor }) => {
        const text = editor.getText()
        const characters = text.length
        const words = text.trim() ? text.trim().split(/\s+/).length : 0
        setLocalWordCounts({ words, characters })
        onWordCountChange?.({ words, characters })
        setHasContent(checkHasContent(editor))
      },
      onBlur: ({ editor }) => {
        trimEditorEmptyBlocks(editor)
      },
    },
    [docId, collab]
  )

  useEffect(() => {
    editorRef.current = editor
    if (editor) {
      setHasContent(checkHasContent(editor))
      if (!checkHasContent(editor) && editor.state.doc.childCount > 1) {
        editor.commands.setContent('<p></p>')
      }
    }
  }, [editor])

  // Synchronize read-only / editable state
  useEffect(() => {
    if (!editor) return
    editor.setEditable(!isReadOnly)
  }, [editor, isReadOnly])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return
      if (event.key.toLowerCase() !== 's') return
      event.preventDefault()
      event.stopPropagation()
      if (editorRef.current) {
        trimEditorEmptyBlocks(editorRef.current)
      }
      void flushSaveRef.current()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])

  const handleTitleBlur = () => {
    void saveTitleRef.current()
  }

  const handleTitleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      editor?.commands.focus('start')
    }
  }

  const hasSubpages = (subpages?.length ?? 0) > 0

  const hasMetaBar =
    Boolean(breadcrumbPath && breadcrumbPath.length > 0) ||
    Boolean(effectiveWordCounts && effectiveWordCounts.characters > 0)

  const metaBarContent = hasMetaBar ? (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 min-w-0">
      {/* Breadcrumb Path (Clickable ancestor hierarchy) */}
      {breadcrumbPath && breadcrumbPath.length > 0 ? (
        <Breadcrumbs path={breadcrumbPath} onSelectDoc={onSelectDoc || (() => {})} />
      ) : (
        <div />
      )}

      {/* Reading Meta Info: 字数统计 & 预估阅读 */}
      {effectiveWordCounts && effectiveWordCounts.characters > 0 && (
        <div className="flex items-center gap-2 text-xs text-slate-400 select-none shrink-0 py-0.5">
          <span className="flex items-center gap-1 font-medium text-slate-600">
            <span>{formatCompactCount(effectiveWordCounts.characters)}</span>
            <span className="text-[11px] text-slate-400 font-normal">字</span>
          </span>
          <span className="w-1 h-1 rounded-full bg-slate-300" />
          <span className="flex items-center gap-1 text-slate-500">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            <span>预估阅读 {Math.max(1, Math.ceil(effectiveWordCounts.characters / 300))} 分钟</span>
          </span>
        </div>
      )}
    </div>
  ) : null

  return (
    <div className="relative w-full">
      {/* Top Document Meta Bar (When cover exists, stays above cover) */}
      {cover && metaBarContent && (
        <div
          className={`w-full transition-all duration-200 mx-auto ${
            isFullWidth ? 'max-w-5xl' : 'max-w-3xl'
          } px-4 sm:px-10 pt-3 pb-2 sm:pt-4 sm:pb-2.5`}
        >
          {metaBarContent}
        </div>
      )}

      {/* Cover Banner */}
      {cover ? (
        <div className="group/cover relative w-full h-44 sm:h-56 overflow-hidden bg-slate-100 transition-all select-none">
          {cover.startsWith('linear-gradient') ? (
            <div className="w-full h-full" style={{ background: cover }} />
          ) : (
            <img src={cover} alt="Document Cover" className="w-full h-full object-cover" />
          )}

          {/* Cover Controls (appear on hover only in edit mode) */}
          {!isReadOnly && (
            <div className="absolute right-4 bottom-3 opacity-0 group-hover/cover:opacity-100 transition-opacity flex items-center gap-2 z-20">
              <button
                type="button"
                onClick={() => setIsCoverPickerOpen(true)}
                className="px-2.5 py-1 rounded bg-black/60 hover:bg-black/80 backdrop-blur-sm text-white text-xs font-medium transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                更换封面
              </button>
              <button
                type="button"
                onClick={() => onCoverChange?.('')}
                className="px-2 py-1 rounded bg-black/60 hover:bg-black/80 backdrop-blur-sm text-white text-xs font-medium transition-colors cursor-pointer"
              >
                移除
              </button>
            </div>
          )}
        </div>
      ) : null}

      {/* Main Prose Canvas Container */}
      <div
        className={`w-full transition-all duration-200 mx-auto ${
          isFullWidth ? 'max-w-5xl' : 'max-w-3xl'
        } ${cover ? 'pt-3 pb-2 sm:pt-4 sm:pb-3' : 'pt-5 pb-2 sm:pt-7 sm:pb-3'} px-4 sm:px-10`}
      >
        {/* Top Document Meta Bar (When NO cover exists, sits right before icon and title) */}
        {!cover && metaBarContent && (
          <div className="mb-3 sm:mb-4">
            {metaBarContent}
          </div>
        )}

        {/* Notion Page Header: Icon & Inline Title */}
        <div className={`group/header ${hasSubpages && !hasContent ? 'mb-2' : 'mb-6'}`}>
          {/* Document Icon & Header Actions Row (aligned horizontally to eliminate vertical layout shift) */}
          <div className={`flex items-end gap-2.5 ${cover ? '-mt-10 sm:-mt-12 z-20 mb-3' : 'mb-3'}`}>
            {/* Document Icon / Emoji */}
            <div className="relative inline-block">
              <Popover.Root open={isEmojiPickerOpen} onOpenChange={setIsEmojiPickerOpen}>
                <Popover.Trigger
                  type="button"
                  title={isReadOnly ? undefined : '更换文档图标'}
                  disabled={isReadOnly}
                  className={`w-12 h-12 rounded-xl flex items-center justify-center text-3xl transition-all touch-manipulation ${
                    isReadOnly
                      ? 'cursor-default'
                      : cover
                      ? 'bg-white shadow-md ring-2 ring-white hover:bg-slate-50 cursor-pointer'
                      : 'hover:bg-slate-100 cursor-pointer'
                  }`}
                >
                  {icon || '📄'}
                </Popover.Trigger>

                <Popover.Portal>
                  <Popover.Backdrop className="fixed inset-0 bg-slate-900/20 backdrop-blur-xs z-50 sm:hidden animate-in fade-in duration-150" />
                  <Popover.Positioner side="bottom" align="start" sideOffset={6} className="z-[60]">
                    <Popover.Popup className="focus:outline-none animate-in fade-in zoom-in-95 duration-100">
                      <EmojiPicker
                        currentEmoji={icon}
                        onSelect={(emoji) => {
                          onIconChange(emoji)
                          setIsEmojiPickerOpen(false)
                        }}
                        onClose={() => setIsEmojiPickerOpen(false)}
                      />
                    </Popover.Popup>
                  </Popover.Positioner>
                </Popover.Portal>
              </Popover.Root>
            </div>

            {/* Header Hover Actions (edit mode only, aligned next to icon to avoid vertical jumping) */}
            {!cover && !isReadOnly && (
              <div className="h-10 flex items-center">
                <button
                  type="button"
                  onClick={() => setIsCoverPickerOpen(true)}
                  className="opacity-100 sm:opacity-0 sm:group-hover/header:opacity-100 transition-opacity text-xs text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center gap-1.5 cursor-pointer py-1.5 px-2 rounded-md touch-manipulation"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>添加封面</span>
                </button>
              </div>
            )}
          </div>

          {/* Cover Picker Popover */}
          {!isReadOnly && isCoverPickerOpen && (
            <>
              <div
                className="fixed inset-0 bg-slate-900/30 backdrop-blur-xs z-50 sm:hidden animate-in fade-in duration-150"
                onClick={() => setIsCoverPickerOpen(false)}
              />
              <div className="fixed inset-x-2 bottom-4 sm:bottom-auto sm:inset-x-auto sm:absolute sm:left-6 sm:left-10 sm:top-16 z-50 flex justify-center sm:block">
                <CoverPicker
                  currentCover={cover}
                  onSelectCover={(newCover) => {
                    onCoverChange?.(newCover)
                    setIsCoverPickerOpen(false)
                  }}
                  onRemoveCover={() => {
                    onCoverChange?.('')
                    setIsCoverPickerOpen(false)
                  }}
                  onClose={() => setIsCoverPickerOpen(false)}
                />
              </div>
            </>
          )}

          {/* Large Inline Title */}
          <div className="mt-2">
            <textarea
              id="doc-title"
              ref={titleTextareaRef}
              rows={1}
              value={localTitle}
              onChange={(e) => setLocalTitle(e.target.value)}
              onKeyDown={handleTitleKeyDown}
              onBlur={handleTitleBlur}
              readOnly={isReadOnly}
              disabled={isReadOnly}
              placeholder="未命名文档"
              className={`w-full resize-none font-bold text-2xl sm:text-3xl text-slate-900 placeholder:text-slate-300 bg-transparent border-none outline-none focus:ring-0 leading-tight tracking-tight overflow-hidden ${
                isReadOnly ? 'cursor-default select-text' : ''
              }`}
            />
          </div>
        </div>

        {/* Editor Canvas Container */}
        <div
          className={`relative transition-[min-height] duration-150 ${
            isReadOnly && !hasContent
              ? 'hidden'
              : hasContent
              ? 'min-h-0'
              : hasSubpages || isReadOnly
              ? 'min-h-0'
              : 'min-h-[200px]'
          }`}
          onClick={(e) => {
            if (e.target === e.currentTarget && !isReadOnly && editor) {
              editor.commands.focus('end')
            }
          }}
        >
          {/* TipTap editor content */}
          <EditorContent editor={editor} />

          {/* Left gutter block handle (Desktop hover only) */}
          {!isReadOnly && (
            <div className="hidden md:block">
              <ErrorBoundary fallback={null}>
                <BlockHandle editor={editor} />
              </ErrorBoundary>
            </div>
          )}

          {/* Table hover & options controls (Desktop hover only) */}
          {!isReadOnly && (
            <div className="hidden md:block">
              <TableControls editor={editor} />
            </div>
          )}

          {/* Text selection bubble menu & comment */}
          {!isReadOnly && <BubbleMenu editor={editor} currentUser={currentUser} />}

          {/* Image selection floating toolbar */}
          {!isReadOnly && <ImageToolbar editor={editor} />}

          {/* Notion slash command popup */}
          {!isReadOnly && <SlashCommandMenu editor={editor} />}
        </div>

        {/* Notion-style Subpages Directory Module */}
        {currentDoc && subpages !== undefined && allDocuments !== undefined && onSelectDoc && (
          <SubpagesModule
            parentDoc={currentDoc}
            subpages={subpages}
            allDocuments={allDocuments}
            isVisible={isSubpagesVisible}
            isReadOnly={isReadOnly}
            hasParentContent={hasContent}
            onToggleVisible={onToggleSubpagesVisible || (() => {})}
            onSelectDoc={onSelectDoc}
            onCreateSubpage={onCreateSubpage}
          />
        )}

        {/* Bottom breathing room in edit and read mode (keeps bottom position consistent) */}
        <div
          className="min-h-[80px] sm:min-h-[120px] cursor-text"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isReadOnly && editor) {
              editor.commands.focus('end')
            }
          }}
        />
      </div>

      {/* Mobile Keyboard Accessory Formatting Bar (Mobile Edit mode only) */}
      {!isReadOnly && <MobileKeyboardToolbar editor={editor} />}

      {/* Right Fixed Nuxt-style Outline (Desktop >= lg) */}
      {isOutlineOpen && (
        <aside
          className={`fixed right-0 bottom-0 z-20 hidden w-64 border-l border-slate-200/80 bg-white/95 backdrop-blur-md lg:flex flex-col overflow-hidden transition-all duration-300 ease-in-out ${
            isHeaderVisible ? 'top-14' : 'top-0'
          }`}
        >
          {/* Outline Panel Header */}
          <div className="h-11 px-3.5 flex items-center justify-between border-b border-slate-100 select-none shrink-0">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <ListTree className="w-3.5 h-3.5 text-sky-600" />
              <span>文档大纲</span>
            </div>
            <button
              type="button"
              onClick={() => onCloseOutline?.()}
              title="收起大纲"
              className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Outline Content */}
          <div className="flex-1 overflow-y-auto px-3 py-3 no-scrollbar">
            <DocumentOutline editor={editor} title={localTitle} showSectionHeader={false} />
          </div>
        </aside>
      )}

      {/* Mobile Bottom Sheet Outline (< lg) */}
      {isOutlineOpen && (
        <div className="lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 animate-in fade-in duration-200"
            onClick={() => onCloseOutline?.()}
            aria-label="关闭大纲"
          />
          <aside className="fixed inset-x-0 bottom-0 z-50 bg-white rounded-t-2xl shadow-2xl border-t border-slate-200/90 max-h-[75vh] flex flex-col animate-in slide-in-from-bottom duration-200 pb-[calc(1rem+env(safe-area-inset-bottom,0px))]">
            <div className="pt-2.5 pb-2 px-4 flex flex-col items-center border-b border-slate-100 shrink-0">
              <div className="w-10 h-1 bg-slate-300 rounded-full mb-2" />
              <div className="w-full flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ListTree className="w-4 h-4 text-sky-600" />
                  <span className="font-semibold text-xs text-slate-800">文档大纲</span>
                </div>
                <button
                  type="button"
                  onClick={() => onCloseOutline?.()}
                  className="p-1 text-slate-400 hover:text-slate-600 rounded-md transition-colors cursor-pointer"
                  title="关闭大纲"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              <DocumentOutline
                editor={editor}
                title={localTitle}
                onSelectHeading={() => onCloseOutline?.()}
              />
            </div>
          </aside>
        </div>
      )}
    </div>
  )
}
