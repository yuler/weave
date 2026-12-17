import React from 'react'
import { ArrowRight, ChevronDown } from 'lucide-react'
import { navigateToWorkspace } from '../../utils/route'

export const HeroSection: React.FC = () => {
  const handleLaunch = () => {
    navigateToWorkspace()
  }

  const handleScrollToPreview = (e: React.MouseEvent) => {
    e.preventDefault()
    const el = document.getElementById('preview')
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' })
    }
  }

  return (
    <section className="pt-16 pb-12 md:pt-24 md:pb-16 text-center">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Simple muted pill */}
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-slate-200 bg-slate-50 text-xs text-slate-600 font-medium mb-6">
          <span className="w-1.5 h-1.5 rounded-full bg-slate-500" />
          <span>面向团队与 AI 的实时协作空间</span>
        </div>

        {/* Hero Main Heading - Solid, crisp typography */}
        <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold text-slate-900 tracking-tight leading-[1.14]">
          在共享活画布上，
          <br />
          与团队和 AI 并肩共创
        </h1>

        {/* Hero Subtitle */}
        <p className="mt-5 text-base sm:text-lg text-slate-600 max-w-2xl mx-auto leading-relaxed">
          告别孤立狭窄的问答气泡。Weave 将沉浸式文档与内联智能交互深度融合，
          支持块级精准定位、原地划词润色与多人毫秒级无冲突协同。
        </p>

        {/* CTA Buttons */}
        <div className="mt-8 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={handleLaunch}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 active:bg-slate-950 text-white font-medium text-sm transition-colors cursor-pointer shadow-xs"
          >
            <span>进入工作台</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <a
            href="#preview"
            onClick={handleScrollToPreview}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium text-sm transition-colors cursor-pointer"
          >
            <span>查看预览</span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          </a>
        </div>
      </div>
    </section>
  )
}
