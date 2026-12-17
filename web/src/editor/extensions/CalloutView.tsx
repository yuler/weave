import React, { useState, useRef, useEffect } from 'react'
import { NodeViewWrapper, NodeViewContent } from '@tiptap/react'
import type { NodeViewProps } from '@tiptap/react'
import { Palette } from 'lucide-react'
import { Popover } from '@base-ui/react'
import { EmojiPicker } from '../../components/EmojiPicker'

export type CalloutTheme = 'amber' | 'blue' | 'emerald' | 'rose' | 'purple' | 'gray'

const THEME_STYLES: Record<CalloutTheme, { border: string; bg: string; dot: string; label: string }> = {
  amber: {
    border: 'border-amber-200/90',
    bg: 'bg-amber-50/50',
    dot: 'bg-amber-400',
    label: '琥珀黄',
  },
  blue: {
    border: 'border-blue-200/90',
    bg: 'bg-blue-50/50',
    dot: 'bg-blue-400',
    label: '静谧蓝',
  },
  emerald: {
    border: 'border-emerald-200/90',
    bg: 'bg-emerald-50/50',
    dot: 'bg-emerald-400',
    label: '清新绿',
  },
  rose: {
    border: 'border-rose-200/90',
    bg: 'bg-rose-50/50',
    dot: 'bg-rose-400',
    label: '柔和红',
  },
  purple: {
    border: 'border-purple-200/90',
    bg: 'bg-purple-50/50',
    dot: 'bg-purple-400',
    label: '高雅紫',
  },
  gray: {
    border: 'border-slate-200',
    bg: 'bg-slate-50/70',
    dot: 'bg-slate-400',
    label: '简约灰',
  },
}

export const CalloutView: React.FC<NodeViewProps> = ({ node, updateAttributes }) => {
  const [isEmojiOpen, setIsEmojiOpen] = useState(false)
  const [isPaletteOpen, setIsPaletteOpen] = useState(false)
  const paletteRef = useRef<HTMLDivElement>(null)

  const emoji = (node.attrs.emoji as string) || '💡'
  const theme = (node.attrs.theme as CalloutTheme) || 'amber'
  const currentTheme = THEME_STYLES[theme] || THEME_STYLES.amber

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (paletteRef.current && !paletteRef.current.contains(e.target as Node)) {
        setIsPaletteOpen(false)
      }
    }
    if (isPaletteOpen) {
      document.addEventListener('mousedown', handleOutside)
      return () => document.removeEventListener('mousedown', handleOutside)
    }
  }, [isPaletteOpen])

  return (
    <NodeViewWrapper
      className={`callout-box group/callout relative my-3 p-3.5 rounded-lg border ${currentTheme.border} ${currentTheme.bg} flex items-start gap-3 text-slate-800 transition-colors`}
      data-type="callout"
      data-callout-emoji={emoji}
      data-callout-theme={theme}
    >
      {/* Emoji Button */}
      <div className="relative select-none shrink-0 leading-none pt-0.5" contentEditable={false}>
        <Popover.Root open={isEmojiOpen} onOpenChange={setIsEmojiOpen}>
          <Popover.Trigger
            type="button"
            title="更换提示框图标"
            className="text-base p-1 -m-1 rounded hover:bg-black/5 transition-colors cursor-pointer"
          >
            {emoji}
          </Popover.Trigger>

          <Popover.Portal>
            <Popover.Positioner side="bottom" align="start" sideOffset={4} className="z-[60]">
              <Popover.Popup className="focus:outline-none animate-in fade-in zoom-in-95 duration-100">
                <EmojiPicker
                  currentEmoji={emoji}
                  onSelect={(newEmoji) => {
                    updateAttributes({ emoji: newEmoji })
                    setIsEmojiOpen(false)
                  }}
                  onClose={() => setIsEmojiOpen(false)}
                />
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      </div>

      {/* Editable Content */}
      <NodeViewContent className="callout-content flex-1 min-w-0 text-sm leading-relaxed" />

      {/* Theme Color Picker Button (appears on hover) */}
      <div
        ref={paletteRef}
        className="relative shrink-0 select-none opacity-0 group-hover/callout:opacity-100 transition-opacity"
        contentEditable={false}
      >
        <button
          type="button"
          onClick={() => setIsPaletteOpen(!isPaletteOpen)}
          title="更改提示框颜色"
          className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-black/5 transition-colors cursor-pointer"
        >
          <Palette className="w-3.5 h-3.5" />
        </button>

        {isPaletteOpen && (
          <div className="absolute right-0 top-full mt-1 w-32 p-1.5 bg-white rounded-lg shadow-lg border border-slate-200 z-50 flex flex-col gap-0.5">
            {(Object.keys(THEME_STYLES) as CalloutTheme[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  updateAttributes({ theme: t })
                  setIsPaletteOpen(false)
                }}
                className={`w-full flex items-center gap-2 px-2 py-1 rounded text-xs text-left cursor-pointer transition-colors ${
                  theme === t ? 'bg-slate-100 font-medium text-slate-900' : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span className={`w-2.5 h-2.5 rounded-full ${THEME_STYLES[t].dot}`} />
                <span>{THEME_STYLES[t].label}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </NodeViewWrapper>
  )
}
