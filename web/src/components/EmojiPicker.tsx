import React, { useEffect, useRef } from 'react'

export interface EmojiPickerProps {
  currentEmoji?: string
  onSelect: (emoji: string) => void
  onClose?: () => void
  className?: string
}

const POPULAR_EMOJIS = [
  '📄', '📝', '📋', '📌', '🚀', '💡', '🎯', '📊',
  '📈', '🎨', '🛠️', '💻', '📚', '🏷️', '⚡', '🌟',
  '🔥', '☕', '🔍', '🧭', '📦', '🏗️', '🧠', '💬',
  '📅', '📁', '🔑', '💎', '🎉', '🏆', '🌿', '✨',
]

export const EmojiPicker: React.FC<EmojiPickerProps> = ({
  currentEmoji = '📄',
  onSelect,
  onClose,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!onClose) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [onClose])

  const handleRandom = () => {
    const random = POPULAR_EMOJIS[Math.floor(Math.random() * POPULAR_EMOJIS.length)]
    onSelect(random)
  }

  return (
    <div
      ref={containerRef}
      className={`w-72 max-w-[calc(100vw-2rem)] sm:w-64 bg-white rounded-xl shadow-xl border border-slate-200 p-3 select-none ${className}`}
    >
      <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100 text-xs font-medium text-slate-600">
        <span>选择图标</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleRandom}
            title="随机图标"
            className="px-2 py-1 text-xs rounded-md hover:bg-slate-100 text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
          >
            随机
          </button>
          <button
            type="button"
            onClick={() => onSelect('📄')}
            title="恢复默认"
            className="px-2 py-1 text-xs rounded-md hover:bg-slate-100 text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
          >
            重置
          </button>
        </div>
      </div>

      <div className="grid grid-cols-8 gap-1">
        {POPULAR_EMOJIS.map((emoji) => (
          <button
            key={emoji}
            type="button"
            onClick={() => onSelect(emoji)}
            className={`w-8 h-8 sm:w-7 sm:h-7 flex items-center justify-center text-base sm:text-sm rounded-md transition-colors hover:bg-slate-100 cursor-pointer touch-manipulation ${
              currentEmoji === emoji ? 'bg-slate-100 ring-1 ring-slate-300' : ''
            }`}
          >
            {emoji}
          </button>
        ))}
      </div>
    </div>
  )
}
