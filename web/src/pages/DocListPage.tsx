import React, { useEffect, useState } from 'react'
import { Dialog } from '@base-ui/react'
import { Plus, FileText, Trash2, Clock, User as UserIcon } from 'lucide-react'
import { api } from '../api'
import type { Document } from '../types'
import { useAuth } from '../context/AuthContext'
import { Header } from '../components/Header'
import { Footer } from '../components/Footer'
import { DocListSkeleton } from '../components/ui/skeleton'

interface DocListPageProps {
  onOpenDoc: (docId: string) => void
}

export const DocListPage: React.FC<DocListPageProps> = ({ onOpenDoc }) => {
  const { currentUser } = useAuth()
  const [docs, setDocs] = useState<Document[]>([])
  const [loading, setLoading] = useState(true)
  const [newTitle, setNewTitle] = useState('')
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [isCreating, setIsCreating] = useState(false)

  const loadDocs = async () => {
    try {
      setLoading(true)
      const data = await api.getDocuments()
      setDocs(data)
    } catch (err) {
      console.error('Failed to load documents:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadDocs()
  }, [])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newTitle.trim() || isCreating) return

    try {
      setIsCreating(true)
      const doc = await api.createDocument({ title: newTitle.trim() })
      setIsDialogOpen(false)
      setNewTitle('')
      onOpenDoc(doc.id)
    } catch (err) {
      console.error('Failed to create document:', err)
    } finally {
      setIsCreating(false)
    }
  }

  const handleDelete = async (e: React.MouseEvent, docId: string) => {
    e.stopPropagation()
    if (!window.confirm('确定要删除这份文档吗？')) return

    try {
      await api.deleteDocument(docId)
      setDocs((prev) => prev.filter((d) => d.id !== docId))
    } catch (err) {
      console.error('Failed to delete document:', err)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Header />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">文档协作中心</h1>
            <p className="text-sm text-slate-500 mt-1">
              当前以 <strong style={{ color: currentUser?.color }}>{currentUser?.name}</strong> 身份浏览与创建文档
            </p>
          </div>

          <Dialog.Root open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <Dialog.Trigger className="flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium shadow-sm shadow-indigo-200 transition-all cursor-pointer">
              <Plus className="w-4 h-4" />
              新建文档
            </Dialog.Trigger>

            <Dialog.Portal>
              <Dialog.Backdrop className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 animate-in fade-in duration-150" />
              <Dialog.Popup className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md bg-white rounded-2xl p-6 shadow-2xl border border-slate-200 z-50 animate-in fade-in zoom-in-95 duration-150">
                <Dialog.Title className="text-lg font-bold text-slate-900 mb-1">
                  新建协作文档
                </Dialog.Title>
                <Dialog.Description className="text-xs text-slate-500 mb-4">
                  创建后将自动开启实时协作房间，可在多个浏览器标签页同时编辑。
                </Dialog.Description>

                <form onSubmit={handleCreate} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      文档标题
                    </label>
                    <input
                      type="text"
                      autoFocus
                      placeholder="例如：产品技术方案设计、周例会记录..."
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      className="w-full text-sm px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <Dialog.Close className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer">
                      取消
                    </Dialog.Close>
                    <button
                      type="submit"
                      disabled={!newTitle.trim() || isCreating}
                      className="px-4 py-2 text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl disabled:opacity-50 transition-colors shadow-xs cursor-pointer"
                    >
                      {isCreating ? '创建中...' : '立即创建'}
                    </button>
                  </div>
                </form>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>

        {loading ? (
          <DocListSkeleton />
        ) : docs.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center">
            <FileText className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <h3 className="text-sm font-semibold text-slate-700">暂无文档</h3>
            <p className="text-xs text-slate-400 mt-1">点击右上角「新建文档」开始你的第一篇协作笔记</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {docs.map((doc) => (
              <div
                key={doc.id}
                onClick={() => onOpenDoc(doc.id)}
                className="group bg-white p-5 rounded-2xl border border-slate-200/90 hover:border-indigo-300 hover:shadow-md transition-all cursor-pointer flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <h3 className="font-semibold text-slate-800 group-hover:text-indigo-600 transition-colors line-clamp-2">
                      {doc.title}
                    </h3>
                    <button
                      type="button"
                      onClick={(e) => handleDelete(e, doc.id)}
                      title="删除文档"
                      className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-xs text-slate-400 font-mono">ID: {doc.id}</p>
                </div>

                <div className="border-t border-slate-100 pt-3 mt-4 flex items-center justify-between text-xs text-slate-500">
                  <div className="flex items-center gap-1.5">
                    <UserIcon className="w-3.5 h-3.5 text-slate-400" />
                    <span>{doc.ownerName || '未知用户'}</span>
                  </div>
                  <div className="flex items-center gap-1 text-[11px] text-slate-400">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{doc.updatedAt.slice(5, 16)}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
      <Footer />
    </div>
  )
}
