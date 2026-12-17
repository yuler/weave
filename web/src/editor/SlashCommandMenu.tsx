import React, { useEffect, useState, useRef, useMemo, useCallback } from 'react'
import type { Editor } from '@tiptap/react'
import {
  Pilcrow,
  Heading1,
  Heading2,
  Heading3,
  Table as TableIcon,
  Image as ImageIcon,
  Info,
  ChevronRight,
  FileCode,
  Workflow,
  Network,
  PieChart,
  CalendarRange,
  GitFork,
  Sigma,
  Radical,
  List,
  ListOrdered,
  CheckSquare,
  Quote,
  Code2,
  Minus,
  MessageSquarePlus,
} from 'lucide-react'
import { triggerImageUpload } from './upload'

interface SlashCommandMenuProps {
  editor: Editor | null
}

type CommandGroup = 'basic' | 'list'

interface CommandItem {
  id: string
  title: string
  group: CommandGroup
  icon: React.ComponentType<{ className?: string }>
  hint?: string
  aliases: string[]
  action: (editor: Editor) => void
}

const COMMANDS: CommandItem[] = [
  // --- Basic Blocks ---
  {
    id: 'paragraph',
    title: 'Paragraph',
    group: 'basic',
    icon: Pilcrow,
    aliases: ['text', 'paragraph', 'p', 'body', 'plain', 'zhengwen', 'zw', 'wenben', '正文', '文本'],
    action: (editor) => editor.chain().focus().setParagraph().run(),
  },
  {
    id: 'h1',
    title: 'Heading 1',
    group: 'basic',
    icon: Heading1,
    hint: '#',
    aliases: ['h1', 'heading1', 'heading 1', 'heading', 'title', 'biaoti1', 'biaoti', 'bt', 'bt1', '1', '一级标题', '#'],
    action: (editor) => editor.chain().focus().toggleHeading({ level: 1 }).run(),
  },
  {
    id: 'h2',
    title: 'Heading 2',
    group: 'basic',
    icon: Heading2,
    hint: '##',
    aliases: ['h2', 'heading2', 'heading 2', 'heading', 'subtitle', 'biaoti2', 'biaoti', 'bt', 'bt2', '2', '二级标题', '##'],
    action: (editor) => editor.chain().focus().toggleHeading({ level: 2 }).run(),
  },
  {
    id: 'h3',
    title: 'Heading 3',
    group: 'basic',
    icon: Heading3,
    hint: '###',
    aliases: ['h3', 'heading3', 'heading 3', 'heading', 'biaoti3', 'biaoti', 'bt', 'bt3', '3', '三级标题', '###'],
    action: (editor) => editor.chain().focus().toggleHeading({ level: 3 }).run(),
  },
  {
    id: 'table',
    title: 'Table',
    group: 'basic',
    icon: TableIcon,
    aliases: ['table', 'grid', 'biaoge', 'bg', 'tb', '表格'],
    action: (editor) =>
      (editor.chain().focus() as any)
        .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
        .run(),
  },
  {
    id: 'image',
    title: 'Image',
    group: 'basic',
    icon: ImageIcon,
    hint: '5MB',
    aliases: ['image', 'img', 'picture', 'photo', 'upload', 'tupian', 'tp', 'shangchuan', '图片'],
    action: (editor) => {
      triggerImageUpload(editor)
    },
  },
  {
    id: 'callout',
    title: 'Callout',
    group: 'basic',
    icon: Info,
    hint: '[!NOTE]',
    aliases: ['callout', 'alert', 'note', 'tip', 'warning', 'admonition', 'tishi', 'tsk', 'ts', '[!', '提示框'],
    action: (editor) => (editor.chain().focus() as any).setCallout().run(),
  },
  {
    id: 'toggle',
    title: 'Toggle',
    group: 'basic',
    icon: ChevronRight,
    aliases: ['toggle', 'details', 'collapse', 'fold', 'zhedie', 'zdk', 'zd', '折叠列表'],
    action: (editor) => (editor.chain().focus() as any).setToggle().run(),
  },
  {
    id: 'svg',
    title: 'SVG drawing',
    group: 'basic',
    icon: FileCode,
    aliases: ['svg', 'vector', 'illustration', 'drawing', 'shiliang', '矢量', '向量', 'draw'],
    action: (editor) =>
      editor
        .chain()
        .focus()
        .insertContent({
          type: 'codeBlock',
          attrs: { language: 'svg' },
          content: [
            {
              type: 'text',
              text: '<svg width="240" height="120" viewBox="0 0 240 120">\n  <rect width="240" height="120" rx="10" fill="#6366f1" />\n  <text x="120" y="65" fill="#ffffff" font-size="16" text-anchor="middle">SVG Drawing</text>\n</svg>',
            },
          ],
        })
        .run(),
  },
  {
    id: 'mermaid',
    title: 'Mermaid diagram',
    group: 'basic',
    icon: Workflow,
    hint: '```mermaid',
    aliases: ['mermaid', 'diagram', 'chart', 'sequence', 'gantt', 'graph', 'tubiao', 'tb', 'liucheng', '```mermaid', '流程图'],
    action: (editor) =>
      editor
        .chain()
        .focus()
        .insertContent({
          type: 'codeBlock',
          attrs: { language: 'mermaid' },
          content: [
            {
              type: 'text',
              text: 'graph TD\n  A[Start] --> B{Decision}\n  B -->|Yes| C[Success]\n  B -->|No| D[Retry]',
            },
          ],
        })
        .run(),
  },
  {
    id: 'flowchart',
    title: 'Flowchart',
    group: 'basic',
    icon: Network,
    aliases: ['flowchart', 'flow', 'flowchat', 'process', 'liuchengtu', 'lct', 'liucheng', '关系图'],
    action: (editor) =>
      editor
        .chain()
        .focus()
        .insertContent({
          type: 'codeBlock',
          attrs: { language: 'mermaid' },
          content: [
            {
              type: 'text',
              text: 'flowchart LR\n  Input[Input Data] --> Process[Processing Engine] --> Output[Generated Output]',
            },
          ],
        })
        .run(),
  },
  {
    id: 'sequence',
    title: 'Sequence diagram',
    group: 'basic',
    icon: GitFork,
    aliases: ['sequence', 'seq', 'uml', 'shixutu', '时序图', '序列图', 'liucheng'],
    action: (editor) =>
      editor
        .chain()
        .focus()
        .insertContent({
          type: 'codeBlock',
          attrs: { language: 'sequence' },
          content: [
            {
              type: 'text',
              text: 'sequenceDiagram\n  autonumber\n  Client->>Server: Request Data\n  Server-->>Database: Query\n  Database-->>Server: Result\n  Server-->>Client: Response JSON',
            },
          ],
        })
        .run(),
  },
  {
    id: 'pie-chart',
    title: 'Pie chart',
    group: 'basic',
    icon: PieChart,
    aliases: ['pie', 'bingtu', '饼图', 'tubiao', 'chart', 'proportion', '比例图'],
    action: (editor) =>
      editor
        .chain()
        .focus()
        .insertContent({
          type: 'codeBlock',
          attrs: { language: 'pie' },
          content: [
            {
              type: 'text',
              text: 'pie title 资源分配占比\n  "前端开发" : 40\n  "后端服务" : 35\n  "测试与运维" : 25',
            },
          ],
        })
        .run(),
  },
  {
    id: 'gantt-chart',
    title: 'Gantt chart',
    group: 'basic',
    icon: CalendarRange,
    aliases: ['gantt', 'gantetu', '甘特图', 'schedule', 'jindu', '进度表', 'timeline'],
    action: (editor) =>
      editor
        .chain()
        .focus()
        .insertContent({
          type: 'codeBlock',
          attrs: { language: 'gantt' },
          content: [
            {
              type: 'text',
              text: 'gantt\n  title 项目研发排期\n  dateFormat YYYY-MM-DD\n  section 需求阶段\n  需求评审 :done, 2026-10-01, 2026-10-04\n  原型设计 :done, 2026-10-05, 2026-10-09\n  section 开发阶段\n  核心架构 :active, 2026-10-10, 2026-10-15\n  功能交付 : 2026-10-16, 2026-10-22',
            },
          ],
        })
        .run(),
  },
  {
    id: 'math-block',
    title: 'Math block',
    group: 'basic',
    icon: Sigma,
    hint: '$$',
    aliases: ['math', 'equation', 'formula', 'latex', 'tex', 'mathjax', 'katex', 'gongshi', 'gs', 'shuxue', '$$', '数学公式'],
    action: (editor) =>
      editor
        .chain()
        .focus()
        .insertContent({
          type: 'codeBlock',
          attrs: { language: 'latex' },
          content: [{ type: 'text', text: 'E = mc^2\n\\int_{0}^{\\infty} e^{-x^2} dx = \\frac{\\sqrt{\\pi}}{2}' }],
        })
        .run(),
  },
  {
    id: 'inline-math',
    title: 'Inline math',
    group: 'basic',
    icon: Radical,
    hint: '$x$',
    aliases: ['inline math', 'inlinemath', 'math', 'formula', 'latex', 'hangnei', 'gongshi', 'hngs', '$', '行内公式'],
    action: (editor) =>
      editor
        .chain()
        .focus()
        .insertContent([
          { type: 'text', text: '$' },
          { type: 'text', text: 'f(x) = x^2' },
          { type: 'text', text: '$ ' },
        ])
        .run(),
  },

  // --- Lists & Structure ---
  {
    id: 'bulleted-list',
    title: 'Bulleted list',
    group: 'list',
    icon: List,
    hint: '-',
    aliases: ['bullet', 'list', 'ul', 'unordered', 'wuxu', 'liebiao', 'wxlb', 'lb', '-', '无序列表'],
    action: (editor) => editor.chain().focus().toggleBulletList().run(),
  },
  {
    id: 'numbered-list',
    title: 'Numbered list',
    group: 'list',
    icon: ListOrdered,
    hint: '1.',
    aliases: ['ordered', 'numbered', 'list', 'ol', 'number', 'youxu', 'liebiao', 'yxlb', 'lb', '1.', '有序列表'],
    action: (editor) => editor.chain().focus().toggleOrderedList().run(),
  },
  {
    id: 'todo-list',
    title: 'To-do list',
    group: 'list',
    icon: CheckSquare,
    hint: '[]',
    aliases: ['todo', 'task', 'check', 'checkbox', 'list', 'renwu', 'daiban', 'rwlb', 'rw', 'lb', '[]', '待办清单'],
    action: (editor) => editor.chain().focus().toggleTaskList().run(),
  },
  {
    id: 'quote',
    title: 'Quote',
    group: 'list',
    icon: Quote,
    hint: '>',
    aliases: ['quote', 'blockquote', 'citation', 'yinyong', 'yy', '>', '引用'],
    action: (editor) => editor.chain().focus().toggleBlockquote().run(),
  },
  {
    id: 'code-block',
    title: 'Code block',
    group: 'list',
    icon: Code2,
    hint: '```',
    aliases: ['code', 'codeblock', 'pre', 'snippet', 'daima', 'dmk', 'dm', '```', '代码块'],
    action: (editor) => editor.chain().focus().toggleCodeBlock().run(),
  },
  {
    id: 'divider',
    title: 'Divider',
    group: 'list',
    icon: Minus,
    hint: '---',
    aliases: ['divider', 'hr', 'rule', 'line', 'separator', 'fengexian', 'fgx', '---', '分割线'],
    action: (editor) => editor.chain().focus().setHorizontalRule().run(),
  },
  {
    id: 'comment',
    title: 'Comment',
    group: 'list',
    icon: MessageSquarePlus,
    hint: 'Ctrl+Alt+M',
    aliases: ['comment', 'pinglun', 'pl', 'note', 'ai', '评论'],
    action: () => {
      window.dispatchEvent(new CustomEvent('weave:open-comment'))
    },
  },
]

function scoreCommand(cmd: CommandItem, rawQuery: string): number {
  const q = rawQuery.trim().toLowerCase().replace(/\s+/g, '')
  if (!q) return 0

  const titleNorm = cmd.title.toLowerCase().replace(/\s+/g, '')
  const hintNorm = cmd.hint ? cmd.hint.toLowerCase().replace(/\s+/g, '') : ''
  const aliasesNorm = cmd.aliases.map((a) => a.toLowerCase().replace(/\s+/g, ''))

  if (titleNorm === q || hintNorm === q || aliasesNorm.includes(q)) return 3
  if (titleNorm.startsWith(q) || hintNorm.startsWith(q) || aliasesNorm.some((a) => a.startsWith(q))) return 2
  if (titleNorm.includes(q) || aliasesNorm.some((a) => a.length >= 2 && a.includes(q))) return 1
  return -1
}

export const SlashCommandMenu: React.FC<SlashCommandMenuProps> = ({ editor }) => {
  const [isOpen, setIsOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [position, setPosition] = useState<{ top: number; left: number }>({ top: 0, left: 0 })
  const [slashRange, setSlashRange] = useState<{ from: number; to: number } | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const selectedItemRef = useRef<HTMLButtonElement>(null)

  // Filter and score commands by query matching allsum.io scoring
  const filteredCommands = useMemo(() => {
    if (!query) return COMMANDS

    return COMMANDS.map((cmd) => ({
      cmd,
      score: scoreCommand(cmd, query),
    }))
      .filter((item) => item.score >= 0)
      .sort((a, b) => b.score - a.score)
      .map((item) => item.cmd)
  }, [query])

  // Scroll active item into view
  useEffect(() => {
    if (selectedItemRef.current) {
      selectedItemRef.current.scrollIntoView({
        block: 'nearest',
        behavior: 'smooth',
      })
    }
  }, [selectedIndex])

  // Track editor selection and input
  useEffect(() => {
    if (!editor) return

    const handleUpdate = () => {
      const { state } = editor
      const { selection } = state
      const { $from, empty } = selection

      if (!empty) {
        setIsOpen(false)
        return
      }

      // Check current text in the node before cursor
      const textBefore = $from.parent.textBetween(0, $from.parentOffset, undefined, '\ufffc')
      const lastSlashIndex = textBefore.lastIndexOf('/')

      if (lastSlashIndex !== -1) {
        // Ensure slash is preceded by whitespace or at line start
        const charBeforeSlash = lastSlashIndex > 0 ? textBefore[lastSlashIndex - 1] : ' '
        if (charBeforeSlash === ' ' || charBeforeSlash === '\n' || lastSlashIndex === 0) {
          const typedQuery = textBefore.slice(lastSlashIndex + 1)
          if (!typedQuery.includes(' ')) {
            const fromPos = $from.pos - (textBefore.length - lastSlashIndex)
            const toPos = $from.pos

            try {
              const coords = editor.view.coordsAtPos(toPos)
              const menuHeight = 352
              const below = coords.bottom + 6
              const top =
                below + menuHeight > window.innerHeight
                  ? Math.max(8, coords.top - menuHeight - 6)
                  : below
              setPosition({
                top,
                left: Math.max(16, Math.min(coords.left, window.innerWidth - 304)),
              })
              setSlashRange({ from: fromPos, to: toPos })
              setQuery(typedQuery)
              setSelectedIndex(0)
              setIsOpen(true)
              return
            } catch {
              // coordsAtPos might fail if out of bounds
            }
          }
        }
      }

      setIsOpen(false)
    }

    editor.on('transaction', handleUpdate)
    return () => {
      editor.off('transaction', handleUpdate)
    }
  }, [editor])

  const executeCommand = useCallback(
    (cmd: CommandItem) => {
      if (!editor || !slashRange) return

      // Delete the slash and query text
      editor.chain().focus().deleteRange(slashRange).run()
      // Execute command
      cmd.action(editor)
      setIsOpen(false)
    },
    [editor, slashRange]
  )

  // Keyboard navigation within the slash menu
  useEffect(() => {
    if (!isOpen || !editor) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (filteredCommands.length === 0) {
        if (e.key === 'Escape') {
          e.preventDefault()
          setIsOpen(false)
        }
        return
      }

      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setSelectedIndex((prev) => (prev + 1) % filteredCommands.length)
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setSelectedIndex((prev) => (prev - 1 + filteredCommands.length) % filteredCommands.length)
      } else if (e.key === 'Enter') {
        e.preventDefault()
        if (filteredCommands[selectedIndex]) {
          executeCommand(filteredCommands[selectedIndex])
        }
      } else if (e.key === 'Escape') {
        e.preventDefault()
        setIsOpen(false)
      }
    }

    window.addEventListener('keydown', handleKeyDown, true)
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true)
    }
  }, [isOpen, editor, filteredCommands, selectedIndex, executeCommand])

  if (!isOpen) return null

  // Group commands for structured rendering when no query is typed
  const basicCommands = filteredCommands.filter((c) => c.group === 'basic')
  const listCommands = filteredCommands.filter((c) => c.group === 'list')

  return (
    <div
      ref={menuRef}
      style={{ top: `${position.top}px`, left: `${position.left}px` }}
      className="fixed z-50 w-72 max-h-88 overflow-y-auto bg-white text-slate-800 rounded-xl shadow-xl border border-slate-200/90 p-1.5 select-none animate-in fade-in zoom-in-95 duration-100"
    >
      {filteredCommands.length === 0 ? (
        <div className="px-3 py-6 text-center text-xs text-slate-400 select-none">
          无匹配命令
        </div>
      ) : (
        <div className="space-y-1">
          {/* If query typed: render flat list sorted by match relevance */}
          {query ? (
            <div className="space-y-0.5">
              {filteredCommands.map((cmd, index) => {
                const Icon = cmd.icon
                const isSelected = index === selectedIndex

                return (
                  <button
                    key={cmd.id}
                    ref={isSelected ? selectedItemRef : null}
                    type="button"
                    onClick={() => executeCommand(cmd)}
                    onMouseEnter={() => setSelectedIndex(index)}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-slate-100 text-slate-900 font-medium'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={`w-4 h-4 shrink-0 transition-colors ${
                          isSelected ? 'text-slate-900' : 'text-slate-500'
                        }`}
                      />
                      <span className="text-[13px] font-normal truncate leading-tight tracking-tight">
                        {cmd.title}
                      </span>
                    </div>

                    {cmd.hint && (
                      <span className="text-[11px] font-mono text-slate-400 tabular-nums select-none shrink-0 ml-2">
                        {cmd.hint}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          ) : (
            // No query: render structured groups matching allsum.io
            <>
              {basicCommands.length > 0 && (
                <div>
                  <div className="px-2.5 pt-1.5 pb-1 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                    基础模块
                  </div>
                  <div className="space-y-0.5">
                    {basicCommands.map((cmd) => {
                      const index = filteredCommands.indexOf(cmd)
                      const Icon = cmd.icon
                      const isSelected = index === selectedIndex

                      return (
                        <button
                          key={cmd.id}
                          ref={isSelected ? selectedItemRef : null}
                          type="button"
                          onClick={() => executeCommand(cmd)}
                          onMouseEnter={() => setSelectedIndex(index)}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-slate-100 text-slate-900 font-medium'
                              : 'text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Icon
                              className={`w-4 h-4 shrink-0 transition-colors ${
                                isSelected ? 'text-slate-900' : 'text-slate-500'
                              }`}
                            />
                            <span className="text-[13px] font-normal truncate leading-tight tracking-tight">
                              {cmd.title}
                            </span>
                          </div>

                          {cmd.hint && (
                            <span className="text-[11px] font-mono text-slate-400 tabular-nums select-none shrink-0 ml-2">
                              {cmd.hint}
                            </span>
                          )}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              {listCommands.length > 0 && (
                <div className="pt-1">
                  <div className="h-[1px] bg-slate-100 mb-1 mx-1.5" />
                  <div className="px-2.5 pt-1 pb-1 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                    列表与结构
                  </div>
                  <div className="space-y-0.5">
                    {listCommands.map((cmd) => {
                      const index = filteredCommands.indexOf(cmd)
                      const Icon = cmd.icon
                      const isSelected = index === selectedIndex

                      return (
                        <button
                          key={cmd.id}
                          ref={isSelected ? selectedItemRef : null}
                          type="button"
                          onClick={() => executeCommand(cmd)}
                          onMouseEnter={() => setSelectedIndex(index)}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-slate-100 text-slate-900 font-medium'
                              : 'text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Icon
                              className={`w-4 h-4 shrink-0 transition-colors ${
                                isSelected ? 'text-slate-900' : 'text-slate-500'
                              }`}
                            />
                            <span className="text-[13px] font-normal truncate leading-tight tracking-tight">
                              {cmd.title}
                            </span>
                          </div>

                          {cmd.hint && (
                            <span className="text-[11px] font-mono text-slate-400 tabular-nums select-none shrink-0 ml-2">
                              {cmd.hint}
                            </span>
                          )}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}
