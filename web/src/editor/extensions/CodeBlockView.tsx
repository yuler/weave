import React, { useState, useEffect } from 'react'
import { NodeViewWrapper, NodeViewContent } from '@tiptap/react'
import type { NodeViewProps } from '@tiptap/react'
import { Check, Copy, Eye, Code2, AlertCircle } from 'lucide-react'
import mermaid from 'mermaid'
import katex from 'katex'

// Initialize Mermaid once
try {
  mermaid.initialize({
    startOnLoad: false,
    theme: 'default',
    securityLevel: 'loose',
    fontFamily: 'ui-sans-serif, system-ui, sans-serif',
  })
} catch {
  // ignore if re-initialized
}

const LANGUAGES = [
  { value: 'plaintext', label: 'Plain Text' },
  { value: 'mermaid', label: 'Mermaid 图表' },
  { value: 'flowchart', label: '流程图 (Flowchart)' },
  { value: 'sequence', label: '时序图 (Sequence)' },
  { value: 'gantt', label: '甘特图 (Gantt)' },
  { value: 'pie', label: '饼图 (Pie Chart)' },
  { value: 'latex', label: 'LaTeX 公式' },
  { value: 'math', label: '数学公式 (Math)' },
  { value: 'svg', label: 'SVG 图形' },
  { value: 'typescript', label: 'TypeScript' },
  { value: 'javascript', label: 'JavaScript' },
  { value: 'go', label: 'Go' },
  { value: 'python', label: 'Python' },
  { value: 'rust', label: 'Rust' },
  { value: 'html', label: 'HTML' },
  { value: 'css', label: 'CSS' },
  { value: 'json', label: 'JSON' },
  { value: 'sql', label: 'SQL' },
  { value: 'bash', label: 'Bash / Shell' },
  { value: 'markdown', label: 'Markdown' },
]

function sanitizeSvg(rawSvg: string): string {
  try {
    const parser = new DOMParser()
    const doc = parser.parseFromString(rawSvg, 'image/svg+xml')
    if (doc.querySelector('parsererror')) {
      return ''
    }
    const svgEl = doc.querySelector('svg')
    if (!svgEl) {
      return ''
    }

    // Remove dangerous elements that can execute scripts or load external resources
    const dangerousTags = ['script', 'foreignobject', 'iframe', 'embed', 'object', 'use', 'meta', 'link']
    for (const tag of dangerousTags) {
      svgEl.querySelectorAll(tag).forEach((el) => el.remove())
    }

    // Strip inline event listeners (on*) and javascript: / data: URIs
    const sanitizeAttributes = (el: Element) => {
      for (let i = el.attributes.length - 1; i >= 0; i--) {
        const attr = el.attributes[i]
        const name = attr.name.toLowerCase()
        const val = attr.value.trim().toLowerCase()
        if (
          name.startsWith('on') ||
          val.startsWith('javascript:') ||
          val.startsWith('vbscript:') ||
          (val.startsWith('data:') && !val.startsWith('data:image/'))
        ) {
          el.removeAttribute(attr.name)
        }
      }
    }

    sanitizeAttributes(svgEl)
    svgEl.querySelectorAll('*').forEach(sanitizeAttributes)

    return svgEl.outerHTML
  } catch {
    return ''
  }
}

export const CodeBlockView: React.FC<NodeViewProps> = ({ node, updateAttributes }) => {
  const [copied, setCopied] = useState(false)
  const language = (node.attrs.language as string) || 'plaintext'
  const isDiagram = [
    'mermaid',
    'flowchart',
    'sequence',
    'gantt',
    'pie',
    'latex',
    'math',
    'svg',
  ].includes(language.toLowerCase())

  // Default to preview mode for diagrams/math if code exists, otherwise code mode
  const [mode, setMode] = useState<'preview' | 'code'>(() => (isDiagram ? 'preview' : 'code'))
  const [renderedSvg, setRenderedSvg] = useState<string | null>(null)
  const [renderedMath, setRenderedMath] = useState<string | null>(null)
  const [renderError, setRenderError] = useState<string | null>(null)

  const codeText = node.textContent

  // When language switches to diagram, auto switch mode
  useEffect(() => {
    if (isDiagram) {
      setMode('preview')
    } else {
      setMode('code')
    }
  }, [isDiagram, language])

  // Live rendering for Mermaid, KaTeX, and SVG
  useEffect(() => {
    if (!isDiagram || !codeText.trim()) {
      setRenderedSvg(null)
      setRenderedMath(null)
      setRenderError(null)
      return
    }

    const lang = language.toLowerCase()
    let isMounted = true

    if (lang === 'latex' || lang === 'math') {
      try {
        const html = katex.renderToString(codeText.trim(), {
          displayMode: true,
          throwOnError: false,
        })
        if (isMounted) {
          setRenderedMath(html)
          setRenderedSvg(null)
          setRenderError(null)
        }
      } catch (err: any) {
        if (isMounted) {
          setRenderError(err?.message || 'LaTeX 渲染错误')
          setRenderedMath(null)
        }
      }
      return
    }

    if (lang === 'svg') {
      const trimmed = codeText.trim()
      const sanitized = sanitizeSvg(trimmed)
      if (sanitized) {
        setRenderedSvg(sanitized)
        setRenderedMath(null)
        setRenderError(null)
      } else {
        setRenderError('无效或包含不安全内容的 SVG 格式，请检查代码')
        setRenderedSvg(null)
      }
      return
    }

    if (['mermaid', 'flowchart', 'sequence', 'gantt', 'pie'].includes(lang)) {
      const renderMermaid = async () => {
        const uniqueId = `mermaid-${Math.random().toString(36).substring(2, 9)}`
        try {
          // Normalize diagram code if needed
          let code = codeText.trim()
          if (lang === 'flowchart' && !code.startsWith('graph') && !code.startsWith('flowchart')) {
            code = `flowchart TD\n${code}`
          } else if (lang === 'sequence' && !code.startsWith('sequenceDiagram')) {
            code = `sequenceDiagram\n${code}`
          } else if (lang === 'gantt' && !code.startsWith('gantt')) {
            code = `gantt\n${code}`
          } else if (lang === 'pie' && !code.startsWith('pie')) {
            code = `pie title 比例分布\n${code}`
          }

          const { svg } = await mermaid.render(uniqueId, code)
          if (isMounted) {
            setRenderedSvg(svg)
            setRenderedMath(null)
            setRenderError(null)
          }
        } catch (err: any) {
          if (isMounted) {
            // Clean up possible dangling DOM nodes left by Mermaid
            const d = document.getElementById(`d${uniqueId}`)
            if (d) d.remove()
            setRenderError(err?.message || 'Mermaid 语法错误')
            setRenderedSvg(null)
          }
        }
      }

      const timer = setTimeout(renderMermaid, 150)
      return () => {
        isMounted = false
        clearTimeout(timer)
      }
    }
  }, [language, codeText, isDiagram])

  const handleCopy = () => {
    const text = node.textContent
    if (!text) return
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <NodeViewWrapper className="code-block-wrapper my-4 rounded-xl overflow-hidden border border-slate-200/90 bg-white shadow-xs select-text">
      {/* Code / Diagram Header Bar */}
      <div
        className="flex items-center justify-between px-3 py-1.5 bg-slate-50 border-b border-slate-200/80 select-none text-xs text-slate-600"
        contentEditable={false}
      >
        <div className="flex items-center gap-2">
          {/* Language selector */}
          <select
            value={language}
            onChange={(e) => updateAttributes({ language: e.target.value })}
            className="bg-transparent text-slate-700 text-xs font-mono font-medium outline-none cursor-pointer hover:text-slate-900 transition-colors py-0.5 px-1 rounded hover:bg-slate-200/60"
          >
            {LANGUAGES.map((l) => (
              <option key={l.value} value={l.value} className="bg-white text-slate-800">
                {l.label}
              </option>
            ))}
          </select>

          {/* Diagram Preview / Code Toggle Buttons */}
          {isDiagram && (
            <div className="flex items-center bg-slate-200/70 p-0.5 rounded-lg text-[11px] font-medium">
              <button
                type="button"
                onClick={() => setMode('preview')}
                className={`flex items-center gap-1 px-2 py-0.5 rounded-md transition-all cursor-pointer ${
                  mode === 'preview'
                    ? 'bg-white text-blue-600 shadow-2xs font-semibold'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Eye className="w-3 h-3" />
                <span>图表预览</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('code')}
                className={`flex items-center gap-1 px-2 py-0.5 rounded-md transition-all cursor-pointer ${
                  mode === 'code'
                    ? 'bg-white text-blue-600 shadow-2xs font-semibold'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Code2 className="w-3 h-3" />
                <span>编辑代码</span>
              </button>
            </div>
          )}
        </div>

        {/* Copy button */}
        <button
          type="button"
          onClick={handleCopy}
          className="flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] text-slate-500 hover:text-slate-800 hover:bg-slate-200/60 transition-colors cursor-pointer"
          title="复制代码到剪贴板"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-600" />
              <span className="text-emerald-600 font-medium">已复制</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5 text-slate-400" />
              <span>复制代码</span>
            </>
          )}
        </button>
      </div>

      {/* 1. Live Rendered Diagram / Math Preview */}
      {isDiagram && mode === 'preview' && (
        <div
          onClick={() => setMode('code')}
          title="点击切换至代码编辑模式"
          className="p-5 flex flex-col items-center justify-center min-h-[90px] bg-slate-50/30 hover:bg-slate-50/60 transition-colors cursor-pointer select-none group/preview"
        >
          {/* Render Error Alert */}
          {renderError && (
            <div className="flex items-center gap-2 text-xs text-rose-600 bg-rose-50 border border-rose-200/80 px-3 py-2 rounded-lg max-w-full">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <div className="flex-1 overflow-hidden text-ellipsis whitespace-nowrap">
                {renderError}
              </div>
              <span className="text-[11px] text-slate-400 underline">点击修正代码</span>
            </div>
          )}

          {/* Rendered Math Formula */}
          {renderedMath && !renderError && (
            <div
              className="overflow-x-auto max-w-full py-2 text-slate-900 text-lg leading-relaxed select-text"
              dangerouslySetInnerHTML={{ __html: renderedMath }}
            />
          )}

          {/* Rendered SVG / Mermaid Diagram */}
          {renderedSvg && !renderError && (
            <div
              className="overflow-x-auto max-w-full py-2 flex justify-center [&>svg]:max-w-full [&>svg]:h-auto select-none"
              dangerouslySetInnerHTML={{ __html: renderedSvg }}
            />
          )}

          {/* Empty hint */}
          {!renderError && !renderedMath && !renderedSvg && (
            <div className="text-xs text-slate-400 py-4 flex items-center gap-2">
              <Code2 className="w-4 h-4" />
              <span>点击输入图表或公式数据代码</span>
            </div>
          )}
        </div>
      )}

      {/* 2. Editable Code Content (MUST ALWAYS STAY MOUNTED FOR TIP TAP) */}
      <div style={{ display: !isDiagram || mode === 'code' ? 'block' : 'none' }}>
        <pre className="!bg-slate-900 !text-slate-100 !m-0 !p-4 overflow-x-auto text-[13px] leading-relaxed font-mono">
          <NodeViewContent className="font-mono" />
        </pre>
      </div>
    </NodeViewWrapper>
  )
}
