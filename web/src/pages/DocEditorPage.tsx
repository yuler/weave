import React, { useEffect, useState, useCallback } from 'react'
import { ArrowLeft, Check, Copy, ExternalLink } from 'lucide-react'
import { api } from '../api'
import type { Document, CollaboratorUser } from '../types'
import { useAuth } from '../context/AuthContext'
import { Header } from '../components/Header'
import { CollaboratorPresence } from '../components/CollaboratorPresence'
import { WeaveEditor } from '../editor/Editor'
import { DocumentSkeleton } from '../components/ui/skeleton'

interface DocEditorPageProps {
  docId: string
  onBack: () => void
}

export const DocEditorPage: React.FC<DocEditorPageProps> = ({ docId, onBack }) => {
  const { currentUser } = useAuth()
  const [doc, setDoc] = useState<Document | null>(null)
  const [title, setTitle] = useState('')
  const [loading, setLoading] = useState(true)
  const [collaborators, setCollaborators] = useState<CollaboratorUser[]>([])
  const [copied, setCopied] = useState(false)

  const loadDoc = useCallback(async () => {
    try {
      setLoading(true)
      const data = await api.getDocument(docId)
      setDoc(data)
      setTitle(data.title)
    } catch (err) {
      console.error('Failed to load document:', err)
    } finally {
      setLoading(false)
    }
  }, [docId])

  useEffect(() => {
    loadDoc()
  }, [loadDoc])

  const handleTitleBlur = async () => {
    if (!title.trim() || title === doc?.title) return
    try {
      await api.updateDocument(docId, { title: title.trim() })
    } catch (err) {
      console.error('Failed to update title:', err)
    }
  }

  const handleCopyLink = () => {
    const url = window.location.href
    navigator.clipboard.writeText(url)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleOpenNewTab = () => {
    window.open(window.location.href, '_blank')
  }

  if (loading || !currentUser) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <Header
          leftContent={
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onBack}
                className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                title="返回文档列表"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div className="w-32 h-6 rounded-md bg-slate-200/60 animate-shimmer" />
            </div>
          }
        />
        <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-6">
          <DocumentSkeleton />
        </main>
      </div>
    )
  }

  if (!doc) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-4">
        <p className="text-slate-600 font-medium">未找到该文档或已被删除</p>
        <button
          onClick={onBack}
          className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-medium"
        >
          返回文档列表
        </button>
      </div>
    )
  }

  const leftHeader = (
    <div className="flex items-center gap-2">
      <button
        onClick={onBack}
        title="返回文档列表"
        className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
      </button>
      <input
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onBlur={handleTitleBlur}
        className="font-semibold text-slate-800 text-sm bg-transparent hover:bg-slate-100/70 focus:bg-white px-2 py-1 rounded-md border border-transparent focus:border-slate-300 focus:outline-none transition-all w-52 sm:w-72 truncate"
      />
    </div>
  )

  const rightHeader = (
    <div className="flex items-center gap-2">
      {/* Active collaborators presence */}
      <CollaboratorPresence collaborators={collaborators} />

      {/* Quick collaborative test buttons */}
      <button
        type="button"
        onClick={handleCopyLink}
        title="复制文档链接"
        className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
      >
        {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
        <span>{copied ? '已复制' : '复制链接'}</span>
      </button>

      <button
        type="button"
        onClick={handleOpenNewTab}
        title="在第二个标签页打开，方便切换账号测试多人打字"
        className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-indigo-600 bg-indigo-50 hover:bg-indigo-100 transition-colors cursor-pointer"
      >
        <ExternalLink className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">新 Tab 测试协同</span>
      </button>
    </div>
  )

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Header leftContent={leftHeader} rightContent={rightHeader} />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-6">
        <WeaveEditor
          docId={docId}
          title={title}
          icon={doc.icon}
          currentUser={currentUser}
          onTitleChange={setTitle}
          onIconChange={(icon) => setDoc((prev) => (prev ? { ...prev, icon } : null))}
          onCollaboratorsChange={setCollaborators}
        />
      </main>
    </div>
  )
}
