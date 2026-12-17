import React, { useEffect, useState, useRef } from 'react'
import type { Editor } from '@tiptap/react'
import {
  AlignLeft,
  AlignCenter,
  AlignRight,
  RefreshCw,
  ExternalLink,
  Copy,
  Check,
  Trash2,
} from 'lucide-react'
import { api } from '../api.ts'
import { validateImageFile, showUploadToast } from './upload.ts'

interface ImageToolbarProps {
  editor: Editor | null
}

export const ImageToolbar: React.FC<ImageToolbarProps> = ({ editor }) => {
  const [isVisible, setIsVisible] = useState(false)
  const [position, setPosition] = useState<{ top: number; left: number }>({ top: 0, left: 0 })
  const [copied, setCopied] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!editor) return

    const updatePosition = () => {
      const { state, view } = editor
      if (!editor.isActive('image')) {
        if (!isUploading) {
          setIsVisible(false)
        }
        return
      }

      const { from } = state.selection

      try {
        const dom = view.nodeDOM(from)
        let el: HTMLElement | null = null
        if (dom instanceof HTMLElement) {
          el = dom.tagName === 'IMG' ? dom : dom.querySelector('img')
        }

        if (el) {
          const rect = el.getBoundingClientRect()
          const left = rect.left + rect.width / 2
          const top = Math.max(10, rect.top - 46)

          setPosition({
            top,
            left: Math.max(16, Math.min(window.innerWidth - 160, left)),
          })
          setIsVisible(true)
        } else {
          const coords = view.coordsAtPos(from)
          setPosition({
            top: Math.max(10, coords.top - 46),
            left: Math.max(16, Math.min(window.innerWidth - 160, coords.left)),
          })
          setIsVisible(true)
        }
      } catch {
        if (!isUploading) {
          setIsVisible(false)
        }
      }
    }

    editor.on('selectionUpdate', updatePosition)
    editor.on('transaction', updatePosition)

    const handleScroll = () => {
      if (isVisible) updatePosition()
    }

    window.addEventListener('scroll', handleScroll, true)
    window.addEventListener('resize', updatePosition)

    return () => {
      editor.off('selectionUpdate', updatePosition)
      editor.off('transaction', updatePosition)
      window.removeEventListener('scroll', handleScroll, true)
      window.removeEventListener('resize', updatePosition)
    }
  }, [editor, isVisible, isUploading])

  if (!editor || !isVisible) return null

  const currentAttrs = editor.getAttributes('image')
  const currentAlign = currentAttrs.alignment || 'center'
  const currentSrc = currentAttrs.src || ''

  const handleSetAlignment = (alignment: 'left' | 'center' | 'right') => {
    editor.chain().focus().updateAttributes('image', { alignment }).run()
  }

  const handleTriggerReplace = () => {
    fileInputRef.current?.click()
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const validation = validateImageFile(file)
    if (!validation.ok) {
      showUploadToast(validation.error || '无效的图片文件', 'error')
      if (fileInputRef.current) fileInputRef.current.value = ''
      return
    }

    try {
      setIsUploading(true)
      const res = await api.uploadImage(file)
      editor.chain().focus().updateAttributes('image', { src: res.url, alt: file.name }).run()
      showUploadToast('图片已成功更新', 'success')
    } catch (err: any) {
      showUploadToast(err?.message || '替换图片失败', 'error')
    } finally {
      setIsUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const handleOpenOriginal = () => {
    if (currentSrc) {
      window.open(currentSrc, '_blank', 'noopener,noreferrer')
    }
  }

  const handleCopyLink = async () => {
    if (!currentSrc) return
    try {
      await navigator.clipboard.writeText(currentSrc)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      showUploadToast('复制链接失败', 'error')
    }
  }

  const handleDeleteImage = () => {
    editor.chain().focus().deleteSelection().run()
  }

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp"
        onChange={handleFileChange}
        className="hidden"
      />

      <div
        ref={menuRef}
        style={{
          top: `${position.top}px`,
          left: `${position.left}px`,
          transform: 'translateX(-50%)',
        }}
        className="fixed z-50 flex items-center gap-0.5 p-1 bg-white/95 backdrop-blur-md text-slate-700 rounded-lg shadow-lg border border-slate-200/90 select-none animate-in fade-in zoom-in-95 duration-100"
      >
        {/* Align Left */}
        <div className="relative group/tooltip flex items-center justify-center">
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault()
              handleSetAlignment('left')
            }}
            className={`p-1.5 rounded-md transition-colors cursor-pointer ${
              currentAlign === 'left'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <AlignLeft className="w-3.5 h-3.5" />
          </button>
          <div className="absolute -top-7 left-1/2 -translate-x-1/2 opacity-0 group-hover/tooltip:opacity-100 pointer-events-none transition-opacity duration-150 z-50 bg-slate-900 text-white text-[11px] font-medium px-1.5 py-0.5 rounded shadow whitespace-nowrap">
            左对齐
          </div>
        </div>

        {/* Align Center */}
        <div className="relative group/tooltip flex items-center justify-center">
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault()
              handleSetAlignment('center')
            }}
            className={`p-1.5 rounded-md transition-colors cursor-pointer ${
              currentAlign === 'center'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <AlignCenter className="w-3.5 h-3.5" />
          </button>
          <div className="absolute -top-7 left-1/2 -translate-x-1/2 opacity-0 group-hover/tooltip:opacity-100 pointer-events-none transition-opacity duration-150 z-50 bg-slate-900 text-white text-[11px] font-medium px-1.5 py-0.5 rounded shadow whitespace-nowrap">
            居中对齐
          </div>
        </div>

        {/* Align Right */}
        <div className="relative group/tooltip flex items-center justify-center">
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault()
              handleSetAlignment('right')
            }}
            className={`p-1.5 rounded-md transition-colors cursor-pointer ${
              currentAlign === 'right'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <AlignRight className="w-3.5 h-3.5" />
          </button>
          <div className="absolute -top-7 left-1/2 -translate-x-1/2 opacity-0 group-hover/tooltip:opacity-100 pointer-events-none transition-opacity duration-150 z-50 bg-slate-900 text-white text-[11px] font-medium px-1.5 py-0.5 rounded shadow whitespace-nowrap">
            右对齐
          </div>
        </div>

        {/* Separator */}
        <div className="w-[1px] h-4 bg-slate-200 mx-0.5" />

        {/* Replace Image */}
        <div className="relative group/tooltip flex items-center justify-center">
          <button
            type="button"
            disabled={isUploading}
            onMouseDown={(e) => {
              e.preventDefault()
              handleTriggerReplace()
            }}
            className="p-1.5 rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isUploading ? 'animate-spin text-indigo-600' : ''}`} />
          </button>
          <div className="absolute -top-7 left-1/2 -translate-x-1/2 opacity-0 group-hover/tooltip:opacity-100 pointer-events-none transition-opacity duration-150 z-50 bg-slate-900 text-white text-[11px] font-medium px-1.5 py-0.5 rounded shadow whitespace-nowrap">
            {isUploading ? '正在上传...' : '替换图片'}
          </div>
        </div>

        {/* Copy Link */}
        <div className="relative group/tooltip flex items-center justify-center">
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault()
              void handleCopyLink()
            }}
            className="p-1.5 rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
          <div className="absolute -top-7 left-1/2 -translate-x-1/2 opacity-0 group-hover/tooltip:opacity-100 pointer-events-none transition-opacity duration-150 z-50 bg-slate-900 text-white text-[11px] font-medium px-1.5 py-0.5 rounded shadow whitespace-nowrap">
            {copied ? '已复制链接' : '复制图片链接'}
          </div>
        </div>

        {/* Open Original */}
        <div className="relative group/tooltip flex items-center justify-center">
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault()
              handleOpenOriginal()
            }}
            className="p-1.5 rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
          <div className="absolute -top-7 left-1/2 -translate-x-1/2 opacity-0 group-hover/tooltip:opacity-100 pointer-events-none transition-opacity duration-150 z-50 bg-slate-900 text-white text-[11px] font-medium px-1.5 py-0.5 rounded shadow whitespace-nowrap">
            查看原图
          </div>
        </div>

        {/* Separator */}
        <div className="w-[1px] h-4 bg-slate-200 mx-0.5" />

        {/* Delete Image */}
        <div className="relative group/tooltip flex items-center justify-center">
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault()
              handleDeleteImage()
            }}
            className="p-1.5 rounded-md text-slate-600 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <div className="absolute -top-7 left-1/2 -translate-x-1/2 opacity-0 group-hover/tooltip:opacity-100 pointer-events-none transition-opacity duration-150 z-50 bg-slate-900 text-white text-[11px] font-medium px-1.5 py-0.5 rounded shadow whitespace-nowrap">
            删除图片
          </div>
        </div>
      </div>
    </>
  )
}
