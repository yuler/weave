import React, { useState } from 'react'
import { ArrowRight, Menu, X } from 'lucide-react'
import { Logo } from '../../components/Logo'
import { navigateToWorkspace } from '../../utils/route'

export const LandingNavbar: React.FC = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const handleLaunch = () => {
    navigateToWorkspace()
  }

  const handleScrollTo = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault()
    setMobileMenuOpen(false)
    const el = document.getElementById(id)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' })
    }
  }

  return (
    <header className="sticky top-0 z-50 w-full border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between">
        {/* Brand Logo */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault()
            window.scrollTo({ top: 0, behavior: 'smooth' })
          }}
          className="flex items-center gap-2.5 group select-none cursor-pointer"
        >
          <Logo size={24} className="transition-transform group-hover:scale-105 duration-150" />
          <span className="font-semibold text-slate-900 tracking-tight text-base">Weave</span>
        </a>

        {/* Desktop Nav Links */}
        <nav className="hidden md:flex items-center gap-7 text-sm text-slate-600">
          <a
            href="#preview"
            onClick={(e) => handleScrollTo(e, 'preview')}
            className="hover:text-slate-900 transition-colors"
          >
            画布预览
          </a>
          <a
            href="#features"
            onClick={(e) => handleScrollTo(e, 'features')}
            className="hover:text-slate-900 transition-colors"
          >
            核心特性
          </a>
          <a
            href="#faq"
            onClick={(e) => handleScrollTo(e, 'faq')}
            className="hover:text-slate-900 transition-colors"
          >
            常见问题
          </a>
          <a
            href="#about"
            onClick={(e) => handleScrollTo(e, 'about')}
            className="hover:text-slate-900 transition-colors"
          >
            设计理念
          </a>
        </nav>

        {/* Right CTA */}
        <div className="hidden md:flex items-center gap-3">
          <button
            type="button"
            onClick={handleLaunch}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 active:bg-slate-950 text-white text-sm font-medium transition-colors cursor-pointer"
          >
            <span>进入工作台</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Mobile menu button */}
        <div className="flex md:hidden items-center gap-2">
          <button
            type="button"
            onClick={handleLaunch}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium cursor-pointer"
          >
            <span>进入工作台</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="切换菜单"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Dropdown */}
      {mobileMenuOpen && (
        <div className="md:hidden border-b border-slate-200 bg-white px-4 pt-2 pb-4 space-y-2">
          <div className="flex flex-col gap-1 text-sm text-slate-700">
            <a
              href="#preview"
              onClick={(e) => handleScrollTo(e, 'preview')}
              className="px-3 py-2 rounded-md hover:bg-slate-50 transition-colors"
            >
              画布预览
            </a>
            <a
              href="#features"
              onClick={(e) => handleScrollTo(e, 'features')}
              className="px-3 py-2 rounded-md hover:bg-slate-50 transition-colors"
            >
              核心特性
            </a>
            <a
              href="#faq"
              onClick={(e) => handleScrollTo(e, 'faq')}
              className="px-3 py-2 rounded-md hover:bg-slate-50 transition-colors"
            >
              常见问题
            </a>
            <a
              href="#about"
              onClick={(e) => handleScrollTo(e, 'about')}
              className="px-3 py-2 rounded-md hover:bg-slate-50 transition-colors"
            >
              设计理念
            </a>
          </div>
        </div>
      )}
    </header>
  )
}
