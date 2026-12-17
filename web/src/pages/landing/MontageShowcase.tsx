import React from 'react'
import { Sparkles, MessageSquare, Check, Bold, Italic, Code2 } from 'lucide-react'

export const MontageShowcase: React.FC = () => {
  return (
    <section id="preview" className="pb-20 md:pb-28">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Workspace Preview Window Frame */}
        <div className="rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-200/50 overflow-hidden">
          {/* Window Titlebar */}
          <div className="h-11 px-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between select-none">
            {/* Traffic Dots + Document Path */}
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
              <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
              <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
              <span className="hidden sm:inline font-mono text-xs text-slate-500 ml-2">
                weave / architecture.md
              </span>
            </div>

            {/* Collaborator Presence */}
            <div className="flex items-center gap-3">
              <div className="flex items-center -space-x-1.5">
                <div
                  className="w-6 h-6 rounded-full bg-slate-800 text-white font-mono text-[10px] font-bold flex items-center justify-center border-2 border-white shadow-2xs"
                  title="Alice"
                >
                  A
                </div>
                <div
                  className="w-6 h-6 rounded-full bg-slate-600 text-white font-mono text-[10px] font-bold flex items-center justify-center border-2 border-white shadow-2xs"
                  title="Bob"
                >
                  B
                </div>
                <div
                  className="w-6 h-6 rounded-full bg-slate-400 text-white font-mono text-[9px] font-bold flex items-center justify-center border-2 border-white shadow-2xs"
                  title="AI Agent"
                >
                  AI
                </div>
              </div>
              <span className="hidden sm:inline text-[11px] font-mono text-slate-400">
                实时协同中
              </span>
            </div>
          </div>

          {/* Canvas Body */}
          <div className="p-6 sm:p-10 md:p-12 max-w-3xl mx-auto space-y-6">
            {/* Document Title Block */}
            <div className="space-y-1 border-b border-slate-100 pb-4">
              <span className="text-[11px] font-mono text-slate-400">
                Block ID: #blk-spec-01
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                现代协作画布与 AI 原地共创
              </h2>
            </div>

            {/* Normal paragraph */}
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              传统编辑器将 AI 交互禁锢在屏幕边缘狭长的对话框中，协作者不仅需要反复复制粘贴，
              还容易在割裂的聊天记录中遗失上下文。
            </p>

            {/* Inline Selection with Bubble Menu */}
            <div className="relative pt-6">
              {/* Floating Bubble Menu */}
              <div className="absolute -top-3 left-2 sm:left-4 z-10 flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900 text-white text-xs shadow-lg select-none">
                <button
                  type="button"
                  className="flex items-center gap-1 px-2 py-1 rounded hover:bg-slate-800 text-slate-200 cursor-default"
                >
                  <Sparkles className="w-3.5 h-3.5 text-slate-300" />
                  <span>AI 原地润色</span>
                </button>
                <span className="w-px h-3 bg-slate-700" />
                <button
                  type="button"
                  className="flex items-center gap-1 px-2 py-1 rounded hover:bg-slate-800 text-slate-300 cursor-default"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>@AI 提问</span>
                </button>
                <span className="w-px h-3 bg-slate-700" />
                <div className="flex items-center text-slate-400 px-1 gap-1">
                  <Bold className="w-3 h-3" />
                  <Italic className="w-3 h-3" />
                </div>
              </div>

              {/* Highlighted text paragraph */}
              <div className="p-4 rounded-xl border border-slate-200 bg-white text-sm sm:text-base text-slate-800 leading-relaxed">
                而在 Weave 中，
                <span className="bg-slate-100 text-slate-900 px-1 py-0.5 rounded font-medium border-b-2 border-slate-800">
                  多名团队成员与 AI Agent 共同置身于同一张活文档画布上，以选区气泡与划词内联原地驱动内容演进。
                </span>
              </div>
            </div>

            {/* AI Suggestion Card - Clean Neutral Tone */}
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2.5">
              <div className="flex items-center justify-between text-xs text-slate-700 font-medium">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-slate-600" />
                  <span>AI 建议润色结果</span>
                </div>
                <span className="text-[11px] font-mono text-slate-400">已就绪</span>
              </div>

              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                “建议精炼表述为：‘在共享画布上直接划词润色与提问，杜绝上下文与视线割裂。’”
              </p>

              <div className="flex items-center gap-2 pt-1">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-900 text-white text-xs font-medium shadow-2xs">
                  <Check className="w-3 h-3" />
                  <span>采纳替换</span>
                </span>
                <span className="px-2 py-1 rounded text-slate-500 text-xs">
                  放弃
                </span>
              </div>
            </div>

            {/* Clean Code Block */}
            <div className="rounded-xl border border-slate-200 bg-slate-900 text-slate-200 overflow-hidden text-xs font-mono">
              <div className="px-4 py-2 bg-slate-800/80 border-b border-slate-800 flex items-center justify-between text-slate-400 text-[11px]">
                <div className="flex items-center gap-2">
                  <Code2 className="w-3.5 h-3.5" />
                  <span>server/collab/room.go</span>
                </div>
                <span>Yjs CRDT 协同</span>
              </div>
              <div className="p-4 space-y-1">
                <div className="text-slate-400">// 多人与 AI 并发合并收敛</div>
                <div>
                  <span className="text-slate-400">func</span>{' '}
                  <span className="text-slate-100 font-semibold">ApplyUpdate</span>(doc *YDoc, update []byte) error {'{'}
                </div>
                <div className="pl-4 text-slate-300">
                  return doc.ApplyUpdate(update)
                </div>
                <div>{'}'}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
