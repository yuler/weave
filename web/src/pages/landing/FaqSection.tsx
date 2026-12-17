import React, { useState } from 'react'
import { ChevronDown } from 'lucide-react'

interface FaqItem {
  question: string
  answer: string
}

const FAQ_ITEMS: FaqItem[] = [
  {
    question: 'Weave 与传统的对话式 AI（如 ChatGPT / Claude 侧边聊天）有什么本质不同？',
    answer:
      '传统的对话模型中，内容被打散在孤立的聊天气泡流中，用户必须反复“提问-等待-复制代码-粘贴到编辑器”，上下文容易遗失，其他团队成员更是无法共享同一份思考过程。Weave 将交互重心彻底转移到活文档画布与智能内联交互上。多名成员与 AI Agent 共同置身于同一文档中，选区气泡与划词评论直接原地改写，所见即所得。',
  },
  {
    question: '对比现有传统文档工具，Weave 的核心定位是什么？',
    answer:
      '现有文档工具通常是“事后 AI 插件化”，而 Weave 从底层就是为“人机深度并肩协同”量身打造：每个段落均有持久唯一的 Block ID，AI 能单独精确重构局部，避免全文重写的迟钝与吞字；同时支持 Mermaid 流程图、KaTeX 数学公式与折叠代码块，天然适应现代知识工程。',
  },
  {
    question: '多人与 AI 并发编辑会不会冲突或丢失数据？',
    answer:
      'Weave 底层基于成熟的 Yjs CRDT（无冲突复制数据类型）算法，即使多人或多 AI Agent 同时在同一个段落输入，也能在毫秒内实现数学级一致性收敛，杜绝覆盖风险。同时配有本地哈希校验与断线自愈机制，弱网或断线重连后无感增量合并。',
  },
  {
    question: '为什么坚持单体 Go + SQLite 架构？私有化部署是否复杂？',
    answer:
      '绝大多数协同系统依赖庞杂的外部中间件（如 Redis、PostgreSQL、消息队列等），运维门槛与故障率居高不下。Weave 坚持极致轻量的单体设计：单个 Go 二进制搞定所有路由、静态资源、WebSocket 房间与 WAL 模式 SQLite 存储。单机直接执行单个二进制文件或一条 Docker 命令即可完成交付，备份单个数据库文件即备份全部数据。',
  },
]

export const FaqSection: React.FC = () => {
  const [openIndex, setOpenIndex] = useState<number | null>(0)

  const toggle = (idx: number) => {
    setOpenIndex(openIndex === idx ? null : idx)
  }

  return (
    <section id="faq" className="py-20 md:py-24 bg-white border-t border-slate-200/80">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-xl mx-auto mb-12">
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            常见问题
          </h2>
          <p className="mt-3 text-slate-600 text-sm sm:text-base leading-relaxed">
            关于交互范式、多人协同算法与单体部署的解答。
          </p>
        </div>

        {/* Accordion List */}
        <div className="space-y-3">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openIndex === idx
            return (
              <div
                key={item.question}
                className="rounded-xl border border-slate-200 bg-white overflow-hidden transition-colors"
              >
                <button
                  type="button"
                  onClick={() => toggle(idx)}
                  className="w-full text-left p-5 flex items-center justify-between gap-4 cursor-pointer select-none"
                  aria-expanded={isOpen}
                >
                  <h3 className="text-sm sm:text-base font-semibold text-slate-900 leading-snug">
                    {item.question}
                  </h3>
                  <div
                    className={`p-1 text-slate-400 transition-transform duration-200 shrink-0 ${
                      isOpen ? 'rotate-180 text-slate-700' : ''
                    }`}
                  >
                    <ChevronDown className="w-4 h-4" />
                  </div>
                </button>

                {isOpen && (
                  <div className="px-5 pb-5 pt-1 text-sm text-slate-600 leading-relaxed border-t border-slate-100">
                    <p>{item.answer}</p>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
