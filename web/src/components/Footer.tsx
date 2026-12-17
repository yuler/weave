import React from 'react'
import { WEAVE_ASCII_LOGO } from '../version'

interface FooterProps {
  className?: string
  maxWidth?: string
}

export const Footer: React.FC<FooterProps> = ({
  className = '',
  maxWidth = 'max-w-3xl',
}) => {
  return (
    <footer
      className={`w-full py-2.5 border-t border-slate-100 select-none mt-3 shrink-0 ${className}`}
    >
      <div className={`w-full ${maxWidth} mx-auto px-4 sm:px-10 flex items-end justify-start gap-3`}>
        <pre className="font-mono text-[7px] sm:text-[7.5px] leading-[1.1] text-slate-400 hover:text-indigo-600 transition-colors select-none text-left shrink-0 m-0">
          {WEAVE_ASCII_LOGO}
        </pre>
        <div className="h-3.5 w-px bg-slate-200/80 shrink-0 mb-0.5" />
        <span className="text-[10px] sm:text-[11px] text-slate-400 tracking-wide select-none pb-0.5 leading-none">
          Weave · Real-time Collaborative Workspace
        </span>
      </div>
    </footer>
  )
}
