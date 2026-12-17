import React from 'react'
import { Layers, Wand2, Users, Server } from 'lucide-react'

interface FeatureItem {
  icon: React.ComponentType<{ className?: string }>
  title: string
  subtitle: string
  description: string
}

const FEATURES: FeatureItem[] = [
  {
    icon: Layers,
    title: '块级架构',
    subtitle: 'Stable Block ID',
    description:
      '每个段落、标题、代码块与表格均拥有唯一且持久的 Block ID。AI 能精准定位并单独重构局部，无需反复全量重写正文。',
  },
  {
    icon: Wand2,
    title: '原地内联交互',
    subtitle: 'Inline Bubble UI',
    description:
      '划词即可浮出气泡菜单，直接在正文中呼出 AI 润色、定向提问或留存批注。目光始终专注于内容本身，消除视线割裂。',
  },
  {
    icon: Users,
    title: '实时无冲突协同',
    subtitle: 'Yjs CRDT Engine',
    description:
      '基于 Yjs 算法，多人与多 AI Agent 并发改写同一处内容也能数学级收敛一致。支持毫秒级光标在场感知与断网重连自愈。',
  },
  {
    icon: Server,
    title: '极简轻量单体',
    subtitle: 'Go 1.22 + SQLite WAL',
    description:
      '单个 Go 二进制集成 HTTP 接口、静态托管、WebSocket 房间与 WAL 模式 SQLite 存储。零外部依赖，极速秒启交付。',
  },
]

export const FeaturesBento: React.FC = () => {
  return (
    <section id="features" className="py-20 md:py-24 bg-slate-50/60 border-t border-slate-200/80">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-2xl mx-auto mb-14">
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            为深度人机共创打造的核心能力
          </h2>
          <p className="mt-3 text-slate-600 text-sm sm:text-base leading-relaxed">
            聚焦最基础而关键的协作要素，告别繁复的装饰与多余的交互层级。
          </p>
        </div>

        {/* 2x2 Clean Feature Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {FEATURES.map((item) => {
            const Icon = item.icon
            return (
              <div
                key={item.title}
                className="p-6 sm:p-7 rounded-xl border border-slate-200 bg-white hover:border-slate-300 transition-colors"
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-800 flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-mono text-slate-400">
                    {item.subtitle}
                  </span>
                </div>

                <h3 className="text-base sm:text-lg font-semibold text-slate-900 mb-2">
                  {item.title}
                </h3>
                <p className="text-slate-600 text-sm leading-relaxed">
                  {item.description}
                </p>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
