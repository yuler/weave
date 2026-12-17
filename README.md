# Weave

**Next-Gen AI Collaborative Space for Living Docs & Sites**  
人与 AI 在同一画布上实时协作写文档、构建多页面原型。

参考产品与设计范式：
- **[ChatGPT Space](https://openai.com)**（空间协同、Intelligent UI 与画布人机共创）
- **[allsum.io](https://allsum.io)**（Docs + Sites 实时人机协作）
- **[ChatGPT Sites](https://chatgpt.com/features/sites/)**（交互式多页面站点生成）
- **[Claude Docs](https://claude.ai)**（文档上下文聚焦创作）

---

## 空间交互范式（The Space Paradigm）

传统的 AI 辅助工具通常局限于单一的“对话框（Chat Box）”，用户在孤立的长会话流中提问、复制、粘贴，多位协作者更是无法共享同一份上下文。

**Weave 借鉴了 ChatGPT Space 的交互理念**：告别纯文本问答回合制，将交互重心彻底转移到**沉浸式共享工作空间（Space & Living Canvas）**与**智能交互界面（Intelligent UI）**。在 Weave 中，多名团队成员与 AI Agent 共同置身于同一张活文档画布上，以可视化、内联化、强协同的方式驱动内容演进。

| 对比维度   | 传统 AI 聊天窗口 (Chat Thread)     | Weave 协作空间 (Space & Living Canvas)  |
| ---------- | ---------------------------------- | --------------------------------------- |
| 交互载体   | 单向问答聊天流，内容分散在气泡中   | 沉浸式文档画布，结构化内容所见即所得    |
| 修改方式   | 反复让 AI 全文重写或手动复制代码   | 原地选区 BubbleMenu / 划词评论直接改写  |
| 协同能力   | 单人私密会话，其他人无法实时参与   | 多人 + AI 共同在场，光标选区与状态同步  |
| 内容形态   | 纯 Markdown 文本，展示能力有限     | 表格/代码高亮/Mermaid 图表/公式/Callout |
| 上下文关联 | 受限于聊天历史长度，容易丢失上下文 | 以当前文档为工作上下文，意图更精准      |

---

## 核心特性

### 1. 沉浸式文档画布 (Living Canvas)
- **块级架构（Stable Block ID）**：每个段落、标题、表格或代码块均拥有唯一且持久的块 ID，为 AI 精准引用、操作与定位提供基础。
- **现代化富文本与专业工程块**：
  - **表格系统（Custom Table）**：自由插入与调整行列，悬浮控制菜单一键增删与高亮。
  - **代码块（Custom Code Block）**：语法高亮、语言切换、代码折叠与一键快速复制。
  - **动态图表（Mermaid）**：内置实时 Mermaid 渲染引擎，支持流程图、时序图、架构图、类图与甘特图。
  - **数学公式（KaTeX）**：支持行内与独立块级数学公式排版。
  - **结构化组件**：支持 Notion 风格的 Callout 提示框、折叠块（Toggle）、待办清单（Task List）。

### 2. 智能内联交互 (Intelligent Inline UI)
- **选区气泡工具栏（Bubble Menu）**：圈选任意正文或代码，直接在原地唤起浮动菜单进行格式调整或发起 AI 指令，无需跳出工作流。
- **划词评论与 AI 问答（Inline Comments with AI）**：锚定任意文本段落添加评论；支持向 `@AI` 提问，AI 结合所选段落与整篇文档上下文实时解答，评论讨论可直接驱动正文迭代。
- **斜杠快速指令（Slash Command `/`）**：在空行输入 `/` 即可调出快捷插入面板，快速创建各类块级内容。
- **直观块把手（Block Handle）**：每块左侧配有悬停把手，支持直接拖拽重新排序、一键复制、删除或类型转换。
- **动态大纲轨（Rail Outline）**：右侧平滑追踪浏览视野，实时高亮当前小节，支持丝滑定位。
- **微光骨架屏（Shimmer Skeleton）**：SPA 文档与列表加载全程配备柔和的微光扫光占位动画，告别白屏与生硬跳闪。

### 3. 多人 + AI 同室协同 (Multiplayer & Presence)
- **无冲突并发编辑（CRDT）**：底层基于 Yjs 算法，多人同时输入、改写互不覆盖，毫秒级网络状态同步。
- **实时在场感知（Presence）**：协同者专属彩色光标、实时选区高亮展示以及在线头像感知。
- **稳健断网续传**：本地增量 Fnv1a Hash 确认机制，断网重连后无感合并，实时持久化至服务端。

### 4. Sites 站点原型（演进中）
- **画布即原型**：在协作空间内直接将文档结构编译为多页面站点或交互式产品原型。
- **圈选反馈**：支持在原型页面上直接划选元素留评论，AI 根据反馈继续二次迭代并一键发布为静态站点。

---

## 技术栈

| 层级     | 技术栈                         | 核心作用与设计考量                         |
| -------- | ------------------------------ | ------------------------------------------ |
| 编辑器   | Tiptap 3 + ProseMirror         | 块级驱动、自定义扩展（Mermaid/公式/表格）  |
| 实时协同 | Yjs + y-websocket / 自定义 Ack | CRDT 强一致性合并、多人光标选区与在线状态  |
| 前端界面 | React 19 + TypeScript + Vite   | 极速热更、Tailwind v4 样式、Framer Motion  |
| 服务端   | Go 1.22+                       | 高性能单体、毫秒级启动、编译发布极快       |
| 数据库   | SQLite (WAL 模式)              | 零运维、单文件数据快照、安全备份极简       |
| AI 接入  | Claude / OpenAI / 兼容端点     | 服务端代理、上下文精准注入、统一控制配额   |
| 部署交付 | 单个 Go Binary / 蓝绿 Docker   | 零依赖无感切换，直接部署至内网或公网服务器 |

**为什么坚持 Go + SQLite 单体架构？**
- **开发与部署极简**：一个 Go 进程搞定所有路由、静态文件托管、WebSocket 协同房间与 SQLite 存储，不依赖 Redis、Postgres 或外部复杂中间件。
- **轻量可控**：编译后的单一二进制文件结合单个 `.db` 文件，方便本地直接运行，也极其适合私有化快速交付。

---

## 系统架构（单体）

```
┌────────────────────────────────────────────────────────┐
│                        Frontend                        │
│   React 19 + Tiptap 3 + Tailwind v4 + Yjs Provider     │
│   - Living Canvas (Blocks, Tables, Code, Mermaid)      │
│   - Intelligent Inline UI (BubbleMenu, Comment, Slash) │
└───────────────────────────┬────────────────────────────┘
                            │ WebSocket (Yjs Sync) + HTTP API
┌───────────────────────────▼────────────────────────────┐
│                    Go Server (单体)                    │
│   - HTTP API (文档与块 CRUD、历史版本、静态托管)       │
│   - WebSocket Room Manager (房间路由、感知广播)        │
│   - AI Proxy Service (统一 Token 计量、上下文注入)     │
│   - SQLite (WAL 模式，增量更新与文档元数据持久化)      │
└────────────────────────────────────────────────────────┘
```

---

## 快速开始

### 1. 环境准备
- Go 1.22+
- Node.js 20+
- pnpm

### 2. 克隆与依赖安装
```bash
git clone <your-repo> weave
cd weave

# 前端依赖
cd web
pnpm install

# 后端依赖
cd ../server
go mod tidy
```

### 3. 本地启动开发
```bash
# 终端 1：启动 Go 服务（默认运行在 :8080）
cd server
go run .

# 终端 2：启动前端 Vite 开发服务器
cd web
pnpm dev
```

浏览器访问 `http://localhost:5173` 即可进入 Weave 协作空间。

### 4. 生产构建
```bash
# 前端生产打包
cd web
pnpm build

# Go 编译为单个独立二进制
cd ../server
go build -o weave .

# 运行二进制（数据文件自动存放于 ./data/weave.db）
./weave
```

---

## 生产部署（内网蓝绿部署）

支持同域部署（Nginx 网关对外暴露单个端口，静态资源与 `/api/`、`/ws/` 反代同域），本地构建镜像后经临时 Registry + SSH 反向隧道推送到服务器，无感平滑切换。

### 1. 部署配置
- 部署配置模板：[`deploy/deploy.env.example`](file:///home/yule/Projects/weave/deploy/deploy.env.example)（本地开发机 SSH 与发布参数）
- 运行时配置模板：[`deploy/server.env.example`](file:///home/yule/Projects/weave/deploy/server.env.example)（服务器生产运行时配置）
- 私有配置已被 `.gitignore` 严格忽略，发布到公共仓库零泄漏风险。

### 2. 执行部署
```bash
# 完整蓝绿部署 backend + web（默认对外统一端口 8011）
./scripts/deploy.sh
# 或使用 mise
mise run deploy
```

#### 分开部署（只改动前端或后端时）
```bash
# 仅前端：原地重建活跃组的 web 容器，backend 不动，不切换 nginx
./scripts/deploy.sh web
# 或使用 mise
mise run deploy:web

# 仅后端：原地重建活跃组的 backend 容器，并重启同组 web
./scripts/deploy.sh server
# 或使用 mise
mise run deploy:server
```

### 3. 数据备份与同步
```bash
# 从生产服务器安全同步 SQLite 数据库快照到本地开发环境
./scripts/sync-production-db.sh
# 或使用 mise
mise run db:sync-from-prod
```

---

## License

MIT
