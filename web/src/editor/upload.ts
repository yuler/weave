import type { Editor } from '@tiptap/react'
import { api } from '../api.ts'

export const MAX_IMAGE_SIZE = 5 * 1024 * 1024 // 5MB
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
export const ALLOWED_IMAGE_EXTS = ['jpg', 'jpeg', 'png', 'gif', 'webp']

export function showUploadToast(message: string, type: 'error' | 'success' | 'info' = 'error') {
  let container = document.getElementById('weave-upload-toast-container')
  if (!container) {
    container = document.createElement('div')
    container.id = 'weave-upload-toast-container'
    container.className =
      'fixed top-5 left-1/2 -translate-x-1/2 z-[9999] pointer-events-none flex flex-col gap-2 items-center'
    document.body.appendChild(container)
  }

  const toast = document.createElement('div')
  const bgClass =
    type === 'error'
      ? 'bg-rose-600 text-white shadow-rose-200'
      : 'bg-slate-900 text-white shadow-slate-200'
  toast.className = `pointer-events-auto px-4 py-2 rounded-lg text-xs font-medium shadow-lg transition-all duration-200 opacity-0 -translate-y-2 ${bgClass} flex items-center gap-2`
  toast.textContent = message
  container.appendChild(toast)

  requestAnimationFrame(() => {
    toast.classList.remove('opacity-0', '-translate-y-2')
    toast.classList.add('opacity-100', 'translate-y-0')
  })

  setTimeout(() => {
    toast.classList.remove('opacity-100', 'translate-y-0')
    toast.classList.add('opacity-0', '-translate-y-2')
    setTimeout(() => {
      toast.remove()
      if (container && container.childNodes.length === 0) {
        container.remove()
      }
    }, 200)
  }, 3000)
}

export function validateImageFile(file: File): { ok: boolean; error?: string } {
  if (file.size > MAX_IMAGE_SIZE) {
    return { ok: false, error: '图片大小不能超过 5MB' }
  }

  const ext = file.name.split('.').pop()?.toLowerCase()
  const isTypeAllowed = ALLOWED_IMAGE_TYPES.includes(file.type)
  const isExtAllowed = ext ? ALLOWED_IMAGE_EXTS.includes(ext) : false

  if (!isTypeAllowed && !isExtAllowed) {
    return { ok: false, error: '仅支持 JPG, PNG, GIF, WebP 格式的图片' }
  }

  return { ok: true }
}

export function createUploadPlaceholderDataUrl(fileName?: string): string {
  const displayName = fileName
    ? fileName.length > 24
      ? fileName.substring(0, 10) + '...' + fileName.slice(-10)
      : fileName
    : '图片'
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="150" viewBox="0 0 600 150">
    <rect width="100%" height="100%" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.5" stroke-dasharray="6 6" rx="10"/>
    <g>
      <circle cx="300" cy="50" r="16" fill="none" stroke="#6366f1" stroke-width="3" stroke-dasharray="24 24">
        <animateTransform attributeName="transform" type="rotate" from="0 300 50" to="360 300 50" dur="1s" repeatCount="indefinite"/>
      </circle>
      <text x="300" y="92" text-anchor="middle" fill="#334155" font-family="-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Helvetica, Arial, sans-serif" font-size="13" font-weight="500">
        正在上传 ${displayName}...
      </text>
      <text x="300" y="112" text-anchor="middle" fill="#94a3b8" font-family="-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Helvetica, Arial, sans-serif" font-size="11">
        单张限 5MB (JPG, PNG, GIF, WebP)
      </text>
    </g>
  </svg>`
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg)
}

export async function uploadAndInsertImage(
  editor: Editor,
  file: File,
  atPos?: number
): Promise<void> {
  const validation = validateImageFile(file)
  if (!validation.ok) {
    showUploadToast(validation.error || '无效的图片文件', 'error')
    return
  }

  const tempId = `upload-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  const placeholderUrl = createUploadPlaceholderDataUrl(file.name)

  // Insert loading placeholder image into editor
  if (typeof atPos === 'number') {
    editor
      .chain()
      .focus()
      .insertContentAt(atPos, {
        type: 'image',
        attrs: { src: placeholderUrl, alt: tempId },
      })
      .run()
  } else {
    ;(editor.chain().focus() as any)
      .setImage({ src: placeholderUrl, alt: tempId })
      .run()
  }

  try {
    const res = await api.uploadImage(file)
    // Locate the placeholder node by alt === tempId
    let foundPos: number | null = null
    editor.state.doc.descendants((node, pos) => {
      if (node.type.name === 'image' && node.attrs.alt === tempId) {
        foundPos = pos
        return false
      }
    })

    if (foundPos !== null) {
      editor
        .chain()
        .setNodeSelection(foundPos)
        .updateAttributes('image', { src: res.url, alt: file.name })
        .run()
    }
  } catch (err: any) {
    // Upload failed: remove the placeholder node
    let foundPos: number | null = null
    let nodeSize = 0
    editor.state.doc.descendants((node, pos) => {
      if (node.type.name === 'image' && node.attrs.alt === tempId) {
        foundPos = pos
        nodeSize = node.nodeSize
        return false
      }
    })

    if (foundPos !== null) {
      editor.chain().deleteRange({ from: foundPos, to: foundPos + nodeSize }).run()
    }

    const msg = err?.message || '图片上传失败'
    showUploadToast(msg.includes('5MB') ? '图片大小不能超过 5MB' : msg, 'error')
  }
}

export function triggerImageUpload(editor: Editor): void {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = 'image/png,image/jpeg,image/gif,image/webp'
  input.onchange = () => {
    const file = input.files?.[0]
    if (file) {
      uploadAndInsertImage(editor, file)
    }
  }
  input.click()
}
