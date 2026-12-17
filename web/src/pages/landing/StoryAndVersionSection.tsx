import React from 'react'
import { ArrowRight } from 'lucide-react'
import { GIT_HASH } from '../../version'
import { Logo } from '../../components/Logo'
import { navigateToWorkspace } from '../../utils/route'

export const StoryAndVersionSection: React.FC = () => {
  const handleLaunch = () => {
    navigateToWorkspace()
  }

  const shortHash = GIT_HASH && GIT_HASH !== 'local' ? GIT_HASH.slice(0, 7) : 'local'

  return (
    <section id="about" className="py-20 md:py-24 bg-slate-50/60 border-t border-slate-200/80">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        {/* Philosophy Statement */}
        <div className="text-center max-w-2xl mx-auto space-y-4">
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            把创作重心交还给画布
          </h2>
          <blockquote className="text-base sm:text-lg text-slate-700 italic font-serif leading-relaxed pt-2">
            “未来的创作不应该是人对机器的单向指令下发，而是团队成员与 AI 在同一画布内的并肩起草与演进。”
          </blockquote>
          <p className="text-sm text-slate-500 leading-relaxed pt-2">
            我们厌倦了在狭窄聊天框与编辑器之间来回复制代码的割裂。Weave 致力于打造一个沉浸、克制、宁静的内容工作台，
            让思考、结构与智能真正融合在一起。
          </p>

          <div className="pt-6">
            <button
              type="button"
              onClick={handleLaunch}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 active:bg-slate-950 text-white font-medium text-sm transition-colors cursor-pointer shadow-xs"
            >
              <span>立即进入工作台</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Clean, Restrained Footer */}
        <footer className="pt-8 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2.5">
            <Logo size={20} />
            <span className="font-semibold text-slate-800">Weave</span>
            <span className="text-slate-300">|</span>
            <span>Real-time Workspace for Living Docs</span>
          </div>

          <div className="flex items-center gap-4 text-slate-400 font-mono text-[11px]">
            <span>v0.4 · {shortHash} · Go + SQLite</span>
            <span className="text-slate-300">•</span>
            <span>© 2026 Weave</span>
          </div>
        </footer>
      </div>
    </section>
  )
}
