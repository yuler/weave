import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react'
import {
  PanelLeft,
  Copy,
  Check,
  Plus,
  FileText,
  BookOpen,
  Edit3,
  ListTree,
} from 'lucide-react'
import type { Document, CollaboratorUser } from '../types'
import { api } from '../api'
import { useAuth } from '../context/AuthContext'
import { Header } from '../components/Header'
import { Sidebar } from '../components/sidebar/Sidebar'
import { PageMenu } from '../components/PageMenu'
import { Footer } from '../components/Footer'
import { CollaboratorPresence } from '../components/CollaboratorPresence'
import { WeaveEditor } from '../editor/Editor'
import type { SaveStatus } from '../editor/persist'
import { getDocumentPath } from '../utils/tree'
import { getDocIdFromUrl, getDocViewFromUrl, navigateToDoc, replaceDocView, isWorkspacePath } from '../utils/route'
import { DocumentSkeleton } from '../components/ui/skeleton'

// Workspace Page component
export const WorkspacePage: React.FC = () => {
  const { currentUser } = useAuth()
  const [documents, setDocuments] = useState<Document[]>([])
  const [activeDocId, setActiveDocId] = useState<string | null>(() => getDocIdFromUrl())
  const [isSidebarOpen, setIsSidebarOpen] = useState(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth >= 768
    }
    return true
  })
  const [isFullWidth, setIsFullWidth] = useState(() => {
    return localStorage.getItem('weave-full-width') === 'true'
  })
  const [isReadOnly, setIsReadOnly] = useState(() => getDocViewFromUrl() !== 'edit')
  const [isOutlineOpen, setIsOutlineOpen] = useState(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth >= 1024
    }
    return false
  })
  const [loading, setLoading] = useState(true)
  const [collaborators, setCollaborators] = useState<CollaboratorUser[]>([])
  const [isCollabLoading, setIsCollabLoading] = useState(true)
  const [isHeaderVisible, setIsHeaderVisible] = useState(true)
  const lastScrollYRef = useRef(0)
  const lastDirectionRef = useRef<'up' | 'down' | null>(null)
  const accumulatedDistanceRef = useRef(0)
  const mainRef = useRef<HTMLElement>(null)
  const [copied, setCopied] = useState(false)
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saving')
  const [wordCounts, setWordCounts] = useState<{ words: number; characters: number }>({
    words: 0,
    characters: 0,
  })
  const [subpagesHiddenMap, setSubpagesHiddenMap] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem('weave-subpages-hidden-map')
      return saved ? JSON.parse(saved) : {}
    } catch {
      return {}
    }
  })

  const isSubpagesVisible = activeDocId ? !subpagesHiddenMap[activeDocId] : true

  const handleToggleSubpagesVisible = useCallback(() => {
    if (!activeDocId) return
    setSubpagesHiddenMap((prev) => {
      const next = { ...prev, [activeDocId]: !prev[activeDocId] }
      try {
        localStorage.setItem('weave-subpages-hidden-map', JSON.stringify(next))
      } catch (e) {
        console.error('Failed to save subpages hidden map:', e)
      }
      return next
    })
  }, [activeDocId])

  // Fetch all documents
  const loadDocuments = useCallback(async () => {
    try {
      const data = await api.getDocuments()
      setDocuments(data)
      return data
    } catch (err) {
      console.error('Failed to load documents:', err)
      return []
    } finally {
      setLoading(false)
    }
  }, [])

  const handleSelectDoc = useCallback((id: string | null, replace = false) => {
    navigateToDoc(id, replace, 'read')
    setActiveDocId(id)
    setIsReadOnly(true)
    setSaveStatus('saving')
    setCollaborators([])
    setIsCollabLoading(true)
    setIsHeaderVisible(true)
    lastScrollYRef.current = 0
    lastDirectionRef.current = null
    accumulatedDistanceRef.current = 0
    if (mainRef.current) {
      mainRef.current.scrollTop = 0
    }
    if (typeof window !== 'undefined') {
      window.scrollTo(0, 0)
    }
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setIsOutlineOpen(false)
    }
  }, [])

  const handleCollaboratorsChange = useCallback((collabs: CollaboratorUser[]) => {
    setCollaborators(collabs)
    setIsCollabLoading(false)
  }, [])

  // Auto-hiding header on scroll (scroll down hide, scroll up show)
  useEffect(() => {
    const getScrollY = () => {
      const windowY = typeof window !== 'undefined' ? (window.scrollY || document.documentElement.scrollTop || 0) : 0
      const mainY = mainRef.current ? mainRef.current.scrollTop : 0
      return Math.max(windowY, mainY)
    }

    const onScroll = () => {
      const currentY = Math.max(0, getScrollY())
      const prevY = lastScrollYRef.current
      const diff = currentY - prevY

      // Always show header when at or near top of the document
      if (currentY <= 60) {
        setIsHeaderVisible(true)
        lastScrollYRef.current = currentY
        lastDirectionRef.current = null
        accumulatedDistanceRef.current = 0
        return
      }

      const direction = diff > 0 ? 'down' : diff < 0 ? 'up' : null

      if (direction !== null) {
        if (direction !== lastDirectionRef.current) {
          lastDirectionRef.current = direction
          accumulatedDistanceRef.current = Math.abs(diff)
        } else {
          accumulatedDistanceRef.current += Math.abs(diff)
        }

        // Scrolling down past 60px -> hide after 15px of continuous downward movement
        if (direction === 'down' && accumulatedDistanceRef.current >= 15) {
          setIsHeaderVisible(false)
        }
        // Scrolling up anywhere -> reveal after just 6px of continuous upward movement
        else if (direction === 'up' && accumulatedDistanceRef.current >= 6) {
          setIsHeaderVisible(true)
        }
      }

      lastScrollYRef.current = currentY
    }

    const mainEl = mainRef.current
    if (mainEl) {
      mainEl.addEventListener('scroll', onScroll, { passive: true })
    }
    window.addEventListener('scroll', onScroll, { passive: true })

    return () => {
      if (mainEl) {
        mainEl.removeEventListener('scroll', onScroll)
      }
      window.removeEventListener('scroll', onScroll)
    }
  }, [])

  useEffect(() => {
    loadDocuments().then((docs) => {
      const urlDocId = getDocIdFromUrl()

      if (urlDocId && docs.some((d) => d.id === urlDocId)) {
        const view = getDocViewFromUrl()
        setActiveDocId(urlDocId)
        setIsReadOnly(view !== 'edit')
        navigateToDoc(urlDocId, true, view)
      } else if (docs.length > 0) {
        handleSelectDoc(docs[0].id, true)
      } else {
        setActiveDocId(null)
        navigateToDoc(null, true)
      }
    })
  }, [loadDocuments, handleSelectDoc])

  // Handle browser popstate (back / forward)
  useEffect(() => {
    const onPopState = () => {
      if (!isWorkspacePath()) return
      setIsReadOnly(getDocViewFromUrl() !== 'edit')
      const doc = getDocIdFromUrl()
      if (doc) {
        setActiveDocId(doc)
      } else if (documents.length > 0) {
        setActiveDocId(documents[0].id)
        navigateToDoc(documents[0].id, true)
      } else {
        setActiveDocId(null)
      }
    }

    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [documents])

  const activeDoc = useMemo(() => {
    return documents.find((d) => d.id === activeDocId) || null
  }, [documents, activeDocId])

  // Compute direct child documents for active doc
  const childDocuments = useMemo(() => {
    if (!activeDocId) return []
    return documents
      .filter((d) => d.parentId === activeDocId)
      .sort((a, b) => {
        const orderA = a.sortOrder ?? 0
        const orderB = b.sortOrder ?? 0
        if (orderA !== orderB) return orderA - orderB
        return a.createdAt.localeCompare(b.createdAt)
      })
  }, [documents, activeDocId])

  const handleCreateChildDoc = useCallback(
    async (parentId: string) => {
      try {
        const doc = await api.createDocument({
          title: '未命名文档',
          icon: '📄',
          cover: '',
          parentId,
        })
        await loadDocuments()
        handleSelectDoc(doc.id)
      } catch (err) {
        console.error('Failed to create child doc:', err)
      }
    },
    [loadDocuments, handleSelectDoc]
  )

  // Compute breadcrumbs path
  const breadcrumbPath = useMemo(() => {
    if (!activeDocId) return []
    return getDocumentPath(documents, activeDocId)
  }, [documents, activeDocId])

  const handleTitleChange = async (newTitle: string) => {
    if (!activeDocId || !newTitle.trim()) return

    setDocuments((prev) =>
      prev.map((d) => (d.id === activeDocId ? { ...d, title: newTitle.trim() } : d))
    )

    try {
      await api.updateDocument(activeDocId, { title: newTitle.trim() })
    } catch (err) {
      console.error('Failed to sync title update:', err)
      loadDocuments()
    }
  }

  const handleIconChange = async (newIcon: string) => {
    if (!activeDocId) return

    setDocuments((prev) =>
      prev.map((d) => (d.id === activeDocId ? { ...d, icon: newIcon } : d))
    )

    try {
      await api.updateDocument(activeDocId, { icon: newIcon })
    } catch (err) {
      console.error('Failed to sync icon update:', err)
      loadDocuments()
    }
  }

  const handleCoverChange = async (newCover: string) => {
    if (!activeDocId) return

    setDocuments((prev) =>
      prev.map((d) => (d.id === activeDocId ? { ...d, cover: newCover } : d))
    )

    try {
      await api.updateDocument(activeDocId, { cover: newCover })
    } catch (err) {
      console.error('Failed to sync cover update:', err)
      loadDocuments()
    }
  }

  const handleCreateRootDoc = async () => {
    try {
      const doc = await api.createDocument({
        title: '未命名文档',
        icon: '📄',
        cover: '',
        parentId: null,
      })
      await loadDocuments()
      handleSelectDoc(doc.id)
    } catch (err) {
      console.error('Failed to create root doc:', err)
    }
  }

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleExportMarkdown = () => {
    if (!activeDoc) return
    const content = `# ${activeDoc.title}\n\n`
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${activeDoc.title || 'untitled'}.md`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleExportText = () => {
    if (!activeDoc) return
    const content = `${activeDoc.title}\n\n`
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${activeDoc.title || 'untitled'}.txt`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleExportHtml = () => {
    if (!activeDoc) return
    const htmlContent = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${activeDoc.title}</title><style>body{font-family:system-ui,-apple-system,sans-serif;max-width:768px;margin:40px auto;padding:0 20px;line-height:1.6;color:#1e293b;}</style></head><body><h1>${activeDoc.title}</h1></body></html>`
    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${activeDoc.title || 'untitled'}.html`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleDeleteActiveDoc = async () => {
    if (!activeDocId) return
    if (!window.confirm('确定要删除当前文档吗？此操作无法撤销。')) return

    try {
      await api.deleteDocument(activeDocId)
      const remaining = documents.filter((d) => d.id !== activeDocId)
      setDocuments(remaining)
      if (remaining.length > 0) {
        handleSelectDoc(remaining[0].id)
      } else {
        handleSelectDoc(null)
      }
    } catch (err) {
      console.error('Failed to delete doc:', err)
    }
  }

  // Header Left Content (shadcn layout style: [SidebarTrigger])
  const headerLeft = (
    <button
      type="button"
      onClick={() => setIsSidebarOpen(!isSidebarOpen)}
      title={isSidebarOpen ? '收起侧边栏' : '展开侧边栏'}
      aria-label={isSidebarOpen ? '收起侧边栏' : '展开侧边栏'}
      className="h-8 w-8 rounded-md flex items-center justify-center text-slate-500 hover:text-slate-800 hover:bg-slate-100 active:scale-95 transition-all cursor-pointer shrink-0 touch-manipulation"
    >
      <PanelLeft className="w-4 h-4" />
    </button>
  )

  // Header Right Content
  const headerRight = (
    <div className="flex items-center gap-1.5 sm:gap-2">
      {/* Persistence status. */}
      <div
        className="flex items-center gap-1.5 px-1.5 sm:px-2 py-1 text-xs text-slate-500 select-none"
        title={
          saveStatus === 'synced'
            ? '已保存到服务端'
            : saveStatus === 'unsynced'
              ? '有修改尚未保存到服务端，Ctrl+S 保存'
              : saveStatus === 'saving'
                ? '正在保存到服务端'
                : '与服务端断开连接'
        }
      >
        <span
          className={`w-1.5 h-1.5 rounded-full ${
            saveStatus === 'synced'
              ? 'bg-emerald-500'
              : saveStatus === 'offline'
                ? 'bg-rose-500'
                : 'bg-amber-500'
          }`}
        />
        <span className="hidden sm:inline text-[11px]">
          {saveStatus === 'synced'
            ? '已同步'
            : saveStatus === 'unsynced'
              ? '未同步'
              : saveStatus === 'saving'
                ? '同步中'
                : '离线'}
        </span>
      </div>

      {/* Online collaborators presence (Feishu style avatars) */}
      {activeDoc && (
        <CollaboratorPresence
          collaborators={collaborators}
          isLoading={isCollabLoading}
          maxVisible={5}
        />
      )}

      {/* Read / Edit Mode Switcher */}
      <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200/80 text-xs select-none">
        <button
          type="button"
          onClick={() => {
            setIsReadOnly(true)
            replaceDocView('read')
          }}
          className={`flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1 rounded-md transition-all cursor-pointer font-medium touch-manipulation ${
            isReadOnly
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-500 hover:text-slate-700'
          }`}
          title="切换为阅读模式"
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span className="text-[11px] sm:text-xs">阅读</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setIsReadOnly(false)
            replaceDocView('edit')
          }}
          className={`flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1 rounded-md transition-all cursor-pointer font-medium touch-manipulation ${
            !isReadOnly
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-500 hover:text-slate-700'
          }`}
          title="切换为编辑模式"
        >
          <Edit3 className="w-3.5 h-3.5" />
          <span className="text-[11px] sm:text-xs">编辑</span>
        </button>
      </div>

      {/* Outline Toggle button (hidden on mobile, in PageMenu) */}
      <button
        type="button"
        onClick={() => setIsOutlineOpen(!isOutlineOpen)}
        title={isOutlineOpen ? '收起大纲' : '展开大纲'}
        className={`hidden sm:flex h-8 px-2.5 rounded-md text-xs font-medium border transition-colors cursor-pointer items-center gap-1.5 ${
          isOutlineOpen
            ? 'border-sky-200 bg-sky-50 text-sky-700'
            : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
        }`}
      >
        <ListTree className={`w-3.5 h-3.5 ${isOutlineOpen ? 'text-sky-600' : 'text-slate-500'}`} />
        <span>大纲</span>
      </button>

      {/* Copy link (hidden on mobile, in PageMenu) */}
      <button
        type="button"
        onClick={handleCopyLink}
        title="复制文档链接"
        className="hidden sm:flex h-8 px-2.5 rounded-md text-xs font-medium border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-colors cursor-pointer items-center gap-1.5"
      >
        {copied ? (
          <Check className="w-3.5 h-3.5 text-emerald-600" />
        ) : (
          <Copy className="w-3.5 h-3.5 text-slate-400" />
        )}
        <span>{copied ? '已复制' : '复制链接'}</span>
      </button>

      {/* Page Actions Menu (···) */}
      {activeDoc && (
        <PageMenu
          isFullWidth={isFullWidth}
          onToggleFullWidth={() => {
            const next = !isFullWidth
            setIsFullWidth(next)
            localStorage.setItem('weave-full-width', String(next))
          }}
          onExportMarkdown={handleExportMarkdown}
          onExportText={handleExportText}
          onExportHtml={handleExportHtml}
          onDeleteDocument={handleDeleteActiveDoc}
          wordCount={wordCounts.words}
          characterCount={wordCounts.characters}
          onToggleOutline={() => setIsOutlineOpen(!isOutlineOpen)}
          isOutlineOpen={isOutlineOpen}
          onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
          isSidebarOpen={isSidebarOpen}
          onCopyLink={handleCopyLink}
          copied={copied}
          saveStatus={saveStatus}
          isReadOnly={isReadOnly}
          hasSubpages={childDocuments.length > 0}
          isSubpagesVisible={isSubpagesVisible}
          onToggleSubpagesVisible={handleToggleSubpagesVisible}
        />
      )}
    </div>
  )

  return (
    <div className="min-h-screen bg-white flex">
      {/* Left Sidebar */}
      <Sidebar
        isOpen={isSidebarOpen}
        onToggle={() => setIsSidebarOpen(!isSidebarOpen)}
        documents={documents}
        activeDocId={activeDocId}
        onSelectDoc={handleSelectDoc}
        onRefreshDocs={async () => {
          await loadDocuments()
        }}
      />

      {/* Main Workspace Area */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-200 ease-in-out ${
          isSidebarOpen ? 'md:pl-64 pl-0' : 'pl-0'
        }`}
      >
        {/* Top Header */}
        <Header
          position="fixed"
          showLogo={!isSidebarOpen}
          leftContent={headerLeft}
          rightContent={headerRight}
          isVisible={isHeaderVisible}
          className={isSidebarOpen ? 'md:left-64' : ''}
        />

        {/* Content Area - When outline is open on desktop, reserves 16rem (256px) on the right so document content never overlaps with the outline */}
        <main
          ref={mainRef}
          className={`flex-1 overflow-y-auto flex flex-col justify-between pt-14 transition-all duration-200 ease-in-out ${
            isOutlineOpen ? 'lg:mr-64' : ''
          }`}
        >
          <div className="flex-1">
            {loading ? (
              <DocumentSkeleton />
            ) : activeDoc && currentUser ? (
              <WeaveEditor
                key={activeDoc.id}
                docId={activeDoc.id}
                title={activeDoc.title}
                icon={activeDoc.icon}
                cover={activeDoc.cover}
                currentUser={currentUser}
                isFullWidth={isFullWidth}
                isReadOnly={isReadOnly}
                isOutlineOpen={isOutlineOpen}
                isHeaderVisible={isHeaderVisible}
                onCloseOutline={() => setIsOutlineOpen(false)}
                onTitleChange={handleTitleChange}
                onIconChange={handleIconChange}
                onCoverChange={handleCoverChange}
                onCollaboratorsChange={handleCollaboratorsChange}
                onSaveStatus={setSaveStatus}
                onWordCountChange={setWordCounts}
                currentDoc={activeDoc}
                subpages={childDocuments}
                allDocuments={documents}
                isSubpagesVisible={isSubpagesVisible}
                onToggleSubpagesVisible={handleToggleSubpagesVisible}
                onSelectDoc={handleSelectDoc}
                onCreateSubpage={() => handleCreateChildDoc(activeDoc.id)}
                breadcrumbPath={breadcrumbPath}
                wordCounts={wordCounts}
              />
            ) : (
              <div className="h-96 flex flex-col items-center justify-center gap-3 text-slate-500">
                <FileText className="w-9 h-9 text-slate-300" />
                <p className="text-xs font-medium text-slate-600">当前没有选中任何文档</p>
                <button
                  type="button"
                  onClick={handleCreateRootDoc}
                  className="h-9 px-3.5 rounded-md text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  立即创建新文档
                </button>
              </div>
            )}
          </div>
          <Footer maxWidth={isFullWidth ? 'max-w-5xl' : 'max-w-3xl'} />
        </main>
      </div>
    </div>
  )
}
