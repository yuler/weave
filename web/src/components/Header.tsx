import React from 'react'
import { LogIn } from 'lucide-react'
import { Logo } from './Logo'
import { UserSwitcher } from './UserSwitcher'
import { useAuth } from '../context/AuthContext'
import { navigateToHome } from '../utils/route'

interface HeaderProps {
  leftContent?: React.ReactNode
  rightContent?: React.ReactNode
  isVisible?: boolean
  className?: string
  showLogo?: boolean
  position?: 'sticky' | 'fixed'
}

export const Header: React.FC<HeaderProps> = ({
  leftContent,
  rightContent,
  isVisible = true,
  className = '',
  showLogo = true,
  position = 'sticky',
}) => {
  const { currentUser, openLoginModal } = useAuth()
  const isGuest = currentUser?.id.startsWith('guest-')

  const posClass =
    position === 'fixed'
      ? 'fixed top-0 right-0 left-0 z-40'
      : 'sticky top-0 z-40 w-full'

  return (
    <header
      className={`${posClass} h-14 border-b border-slate-200 bg-white/90 backdrop-blur-md px-2.5 sm:px-4 md:px-6 pt-[env(safe-area-inset-top,0px)] flex items-center justify-between shrink-0 transition-all duration-300 ease-in-out shadow-xs ${
        isVisible
          ? 'translate-y-0 opacity-100 pointer-events-auto'
          : '-translate-y-full opacity-0 pointer-events-none'
      } ${className}`}
    >
      <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
        {showLogo && (
          <a
            href="/"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey) return
              e.preventDefault()
              navigateToHome()
            }}
            className="flex items-center gap-2 group select-none shrink-0"
            title="Weave 首页"
          >
            <Logo size={24} className="sm:w-7 sm:h-7 transition-transform group-hover:scale-110 active:scale-95 duration-200" />
            <span className="hidden sm:inline font-semibold text-slate-900 tracking-tight text-base">Weave</span>
          </a>
        )}

        {showLogo && leftContent && (
          <div className="h-4 w-px bg-slate-200 shrink-0" />
        )}

        {leftContent}
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        {rightContent}
        {isGuest && (
          <button
            type="button"
            onClick={openLoginModal}
            className="hidden sm:flex h-8 px-2.5 rounded-md bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-medium items-center gap-1.5 transition-colors cursor-pointer"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>登录</span>
          </button>
        )}
        <UserSwitcher />
      </div>
    </header>
  )
}
