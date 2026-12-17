#!/usr/bin/env bash
set -eo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$PROJECT_ROOT"

# Load environment variables from .env if present
if [ -f .env ]; then
  set -a
  # shellcheck disable=SC1091
  source .env
  set +a
fi

SERVER_PORT="${SERVER_PORT:-4101}"
WEB_PORT="${WEB_PORT:-4100}"

# Banner styling with gum
gum style \
  --foreground 212 --border-foreground 212 --border rounded \
  --margin "1 0" --padding "0 2" \
  "🚀 Weave 开发服务启动器" \
  "前端 (Vite): http://localhost:$WEB_PORT  |  后端 (Go): http://localhost:$SERVER_PORT"

# Helper to find processes listening on a port
get_listening_pids() {
  local port="$1"
  local pids
  pids=$(lsof -ti :"$port" -sTCP:LISTEN 2>/dev/null || true)
  if [ -z "$pids" ]; then
    pids=$(ss -tulpn "sport = :$port" 2>/dev/null | grep -oP 'pid=\K[0-9]+' | sort -u || true)
  fi
  echo "$pids"
}

# Check and resolve port conflicts
check_and_resolve_port() {
  local port="$1"
  local service_name="$2"
  local pids
  pids=$(get_listening_pids "$port")

  if [ -n "$pids" ]; then
    gum style --foreground 214 "⚠️  端口 $port ($service_name) 已被以下进程占用:"
    for pid in $pids; do
      local proc_info
      proc_info=$(ps -fp "$pid" -o pid,comm,args --no-headers 2>/dev/null || echo "$pid (未知进程)")
      gum style --foreground 245 "   ↳ $proc_info"
    done

    if gum confirm "是否终止该进程以释放端口 $port 继续启动？" \
      --default \
      --affirmative="终止进程并继续" \
      --negative="取消并退出"; then
      gum log --level info "正在终止进程: $pids..."
      # shellcheck disable=SC2086
      kill $pids 2>/dev/null || true
      sleep 0.5
      local remaining
      remaining=$(get_listening_pids "$port")
      if [ -n "$remaining" ]; then
        gum log --level warn "进程未响应，正在强制终止 (SIGKILL): $remaining..."
        # shellcheck disable=SC2086
        kill -9 $remaining 2>/dev/null || true
        sleep 0.2
      fi
      gum log --level info "✅ 端口 $port 已成功释放"
    else
      gum log --level error "❌ 端口 $port 被占用且未释放，启动已终止。"
      exit 1
    fi
  else
    gum log --level info "✅ 端口 $port ($service_name) 空闲可用"
  fi
}

# Check both server and web ports before starting
check_and_resolve_port "$SERVER_PORT" "Go Server"
check_and_resolve_port "$WEB_PORT" "Vite Web"

echo ""

# Graceful cleanup on exit
cleanup() {
  echo ""
  gum log --level info "正在停止开发服务..."
  kill $(jobs -p) 2>/dev/null || true
  wait 2>/dev/null || true
  gum log --level info "所有开发服务已安全退出。"
}
trap cleanup EXIT INT TERM

# Start backend server
gum log --level info "正在启动 Go 后端服务..."
(cd server && go run .) &

# Start frontend dev server
gum log --level info "正在启动 Vite 前端服务..."
(cd web && pnpm dev) &

gum style --foreground 82 "✨ Weave 开发服务已全部就绪！按 Ctrl+C 可停止全部服务。"

wait
