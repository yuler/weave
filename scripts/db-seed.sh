#!/usr/bin/env bash
# 用 Markdown 源文件重新生成 Yjs seed 并写入 SQLite（覆盖式重 seed）。
# 流程: scripts/seed-<doc>.md -> node scripts/seed-doc.mjs -> hex -> document_updates
# 用法: ./scripts/db-seed.sh [welcome|tmesh|all] [--db PATH] [--no-backup]
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$PROJECT_ROOT"

if [[ -f .env ]]; then
  set -a
  # shellcheck disable=SC1091
  source .env
  set +a
fi

log_info() {
  if command -v gum >/dev/null 2>&1; then gum log --level info "$@"; else echo "[INFO] $*"; fi
}
log_ok() {
  if command -v gum >/dev/null 2>&1; then gum log --level info "✅ $*"; else echo "[OK] $*"; fi
}
log_error() {
  if command -v gum >/dev/null 2>&1; then gum log --level error "$@"; else echo "[ERROR] $*" >&2; fi
}

TARGET="all"
DB_PATH=""
NO_BACKUP=0
while [[ $# -gt 0 ]]; do
  case "$1" in
    welcome|tmesh|all) TARGET="$1"; shift ;;
    --db=*) DB_PATH="${1#--db=}"; shift ;;
    --db) DB_PATH="${2:-}"; shift 2 ;;
    --no-backup) NO_BACKUP=1; shift ;;
    -h|--help) echo "用法: $0 [welcome|tmesh|all] [--db PATH] [--no-backup]"; exit 0 ;;
    *) log_error "未知参数: $1"; exit 1 ;;
  esac
done

# 默认库路径与 Go server 一致（server/ 下相对路径 ./data/weave.db）。
if [[ -z "$DB_PATH" ]]; then
  if [[ -n "${DATABASE_PATH:-}" ]]; then
    case "$DATABASE_PATH" in
      /*) DB_PATH="$DATABASE_PATH" ;;
      data/*|./data/*) DB_PATH="server/${DATABASE_PATH#./}" ;;
      *) DB_PATH="$DATABASE_PATH" ;;
    esac
  else
    DB_PATH="server/data/weave.db"
  fi
fi

if ! command -v node >/dev/null 2>&1; then log_error "未找到 node，请先安装。"; exit 1; fi
if ! command -v sqlite3 >/dev/null 2>&1; then log_error "未找到 sqlite3，请先安装。"; exit 1; fi
if [[ ! -f "$DB_PATH" ]]; then log_error "数据库不存在: $DB_PATH（先启动一次后端生成，或检查 --db）。"; exit 1; fi

# 后端正在跑会持有 WAL：提醒确认，避免写一半被覆盖。
SERVER_PORT="${SERVER_PORT:-4101}"
if (command -v lsof >/dev/null 2>&1 && lsof -ti :"$SERVER_PORT" -sTCP:LISTEN >/dev/null 2>&1) || \
   (command -v ss >/dev/null 2>&1 && ss -tln 2>/dev/null | grep -q ":$SERVER_PORT "); then
  if command -v gum >/dev/null 2>&1; then
    gum style --foreground 214 "⚠️  检测到后端仍在监听 $SERVER_PORT，重 seed 会清空目标文档的现有协同记录。"
    if ! gum confirm "确定现在重 seed 吗？" --affirmative="继续重 seed" --negative="取消"; then
      exit 1
    fi
  else
    log_info "后端仍在监听 $SERVER_PORT，继续将覆盖目标文档内容。"
  fi
fi

if [[ "$NO_BACKUP" -eq 0 ]]; then
  BACKUP="${DB_PATH}.bak.$(date +%Y%m%d%H%M%S)"
  cp "$DB_PATH" "$BACKUP"
  log_info "已备份数据库: $BACKUP"
fi

# seed_one <doc_id> <title> <icon> <md_file>
seed_one() {
  local doc_id="$1" title="$2" icon="$3" md="$4"
  local hex_file
  hex_file="$(mktemp)"
  # shellcheck disable=SC2064
  trap "rm -f '$hex_file' '$hex_file.sql'" RETURN

  log_info "正在生成 $doc_id <- $md ..."
  # seed-doc.mjs 的自校验输出不需要；stderr 的 yjs/node 噪音直接丢弃（写入后有 sqlite 校验）。
  node scripts/seed-doc.mjs "$md" "$hex_file" > /dev/null 2>/dev/null
  local hex
  hex="$(tr -d ' \t\r\n' < "$hex_file")"
  local bytes=$(( ${#hex} / 2 ))
  log_info "$doc_id hex: $bytes bytes"

  {
    echo "INSERT OR IGNORE INTO users (id, name, avatar, color) VALUES ('alex@example.com', 'Alex', 'https://api.dicebear.com/7.x/avataaars/svg?seed=Alex', '#6366f1');"
    echo "INSERT OR IGNORE INTO documents (id, title, icon, cover, parent_id, sort_order, owner_id) VALUES ('$doc_id', '$title', '$icon', '', NULL, 0, 'alex@example.com');"
    echo "UPDATE documents SET title = '$title', icon = '$icon', owner_id = 'alex@example.com' WHERE id = '$doc_id';"
    echo "DELETE FROM document_updates WHERE doc_id = '$doc_id';"
    echo "INSERT INTO document_updates (doc_id, update_data) VALUES ('$doc_id', x'$hex');"
  } > "$hex_file.sql"
  sqlite3 "$DB_PATH" < "$hex_file.sql"

  local n len
  n="$(sqlite3 "$DB_PATH" "SELECT COUNT(*) FROM document_updates WHERE doc_id = '$doc_id';")"
  len="$(sqlite3 "$DB_PATH" "SELECT COALESCE(SUM(LENGTH(update_data)),0) FROM document_updates WHERE doc_id = '$doc_id';")"
  if [[ "$n" != "1" || "$len" != "$bytes" ]]; then
    log_error "$doc_id 写入校验失败: count=$n bytes=$len (期望 1 / $bytes)。"
    exit 1
  fi
  log_ok "$doc_id 已重 seed ($len bytes)。"
}

case "$TARGET" in
  welcome) seed_one "doc-welcome" "欢迎使用 Weave 👋" "👋" "scripts/seed-welcome.md" ;;
  tmesh) seed_one "doc-tmesh-migration" "Weave 协同架构设计与实践" "📦" "scripts/seed-tmesh.md" ;;
  all)
    seed_one "doc-welcome" "欢迎使用 Weave 👋" "👋" "scripts/seed-welcome.md"
    seed_one "doc-tmesh-migration" "Weave 协同架构设计与实践" "📦" "scripts/seed-tmesh.md"
    ;;
esac

if command -v gum >/dev/null 2>&1; then
  gum style --foreground 46 --bold "✓ Seed 完成: $TARGET"
else
  echo "✓ Seed 完成: $TARGET"
fi
