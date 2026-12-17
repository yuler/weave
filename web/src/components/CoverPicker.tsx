import React, { useState, useRef, useEffect } from 'react'
import { Link2, X, Check } from 'lucide-react'

interface CoverPickerProps {
  currentCover?: string
  onSelectCover: (coverUrl: string) => void
  onRemoveCover: () => void
  onClose: () => void
}

const COVER_PRESETS = [
  {
    name: '极简冷灰',
    url: 'linear-gradient(135deg, #f1f5f9 0%, #cbd5e1 100%)',
    preview: 'bg-gradient-to-br from-slate-100 to-slate-300',
  },
  {
    name: '晨曦微光',
    url: 'linear-gradient(135deg, #e0e7ff 0%, #fae8ff 100%)',
    preview: 'bg-gradient-to-br from-indigo-100 to-fuchsia-100',
  },
  {
    name: '清润薄荷',
    url: 'linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%)',
    preview: 'bg-gradient-to-br from-emerald-50 to-emerald-100',
  },
  {
    name: '日暖琥珀',
    url: 'linear-gradient(135deg, #fef3c7 0%, #fed7aa 100%)',
    preview: 'bg-gradient-to-br from-amber-100 to-orange-100',
  },
  {
    name: '深邃夜空',
    url: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%)',
    preview: 'bg-gradient-to-br from-slate-900 to-indigo-950',
  },
  {
    name: '雪山之巅',
    url: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1600&q=80',
    preview: 'bg-slate-200',
  },
  {
    name: '静水流深',
    url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1600&q=80',
    preview: 'bg-sky-200',
  },
  {
    name: '极简建筑',
    url: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=1600&q=80',
    preview: 'bg-stone-300',
  },
]

export const CoverPicker: React.FC<CoverPickerProps> = ({
  currentCover,
  onSelectCover,
  onRemoveCover,
  onClose,
}) => {
  const [customUrl, setCustomUrl] = useState('')
  const [tab, setTab] = useState<'presets' | 'custom'>('presets')
  const pickerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        onClose()
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [onClose])

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (customUrl.trim()) {
      onSelectCover(customUrl.trim())
      onClose()
    }
  }

  return (
    <div
      ref={pickerRef}
      className="w-full max-w-[calc(100vw-2rem)] sm:w-80 bg-white rounded-xl shadow-xl border border-slate-200 overflow-hidden z-50 text-slate-800 animate-in fade-in zoom-in-95 duration-100"
    >
      {/* Header Tabs */}
      <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('presets')}
            className={`text-xs font-medium px-2 py-1 rounded transition-colors cursor-pointer ${
              tab === 'presets' ? 'bg-slate-100 text-slate-900' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            精选壁纸与渐变
          </button>
          <button
            type="button"
            onClick={() => setTab('custom')}
            className={`text-xs font-medium px-2 py-1 rounded transition-colors cursor-pointer ${
              tab === 'custom' ? 'bg-slate-100 text-slate-900' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            自定义链接
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="p-1 text-slate-400 hover:text-slate-600 rounded transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Content */}
      <div className="p-3">
        {tab === 'presets' ? (
          <div className="grid grid-cols-4 gap-2">
            {COVER_PRESETS.map((preset) => {
              const isSelected = currentCover === preset.url
              const isGradient = preset.url.startsWith('linear-gradient')

              return (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => {
                    onSelectCover(preset.url)
                    onClose()
                  }}
                  title={preset.name}
                  className={`group relative h-14 rounded-lg overflow-hidden border transition-all cursor-pointer ${
                    isSelected ? 'ring-2 ring-indigo-500 border-indigo-500' : 'border-slate-200 hover:opacity-90'
                  }`}
                  style={isGradient ? { background: preset.url } : undefined}
                >
                  {!isGradient && (
                    <img
                      src={preset.url}
                      alt={preset.name}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  )}
                  {isSelected && (
                    <div className="absolute inset-0 bg-black/20 flex items-center justify-center text-white">
                      <Check className="w-4 h-4" />
                    </div>
                  )}
                  <span className="absolute bottom-0 inset-x-0 bg-black/40 text-[9px] text-white text-center py-0.5 truncate opacity-0 group-hover:opacity-100 transition-opacity">
                    {preset.name}
                  </span>
                </button>
              )
            })}
          </div>
        ) : (
          <form onSubmit={handleCustomSubmit} className="space-y-2.5">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                图片网络链接 (URL)
              </label>
              <div className="relative">
                <Link2 className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
                <input
                  type="url"
                  placeholder="https://example.com/cover.jpg"
                  value={customUrl}
                  onChange={(e) => setCustomUrl(e.target.value)}
                  className="w-full h-8 pl-8 pr-2.5 rounded-md border border-slate-200 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500"
                  autoFocus
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={!customUrl.trim()}
              className="w-full h-8 rounded-md bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition-colors disabled:opacity-50 cursor-pointer"
            >
              应用封面
            </button>
          </form>
        )}
      </div>

      {/* Footer Remove Button */}
      {currentCover && (
        <div className="px-3 py-2 bg-slate-50 border-t border-slate-100 flex justify-end">
          <button
            type="button"
            onClick={() => {
              onRemoveCover()
              onClose()
            }}
            className="text-xs text-rose-600 hover:text-rose-700 font-medium cursor-pointer"
          >
            移除封面
          </button>
        </div>
      )}
    </div>
  )
}
