#!/usr/bin/env bash
# 安全清洗生产环境 SQLite 中的文档数据，清除所有 block 头尾的空 block
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TMP_DIR="${ROOT_DIR}/tmp"

if [[ -f "${ROOT_DIR}/deploy/deploy.env" ]]; then
  # shellcheck disable=SC1091
  source "${ROOT_DIR}/deploy/deploy.env"
fi

DEPLOY_HOST="${DEPLOY_HOST:-}"
DEPLOY_PATH="${DEPLOY_PATH:-/opt/weave}"
REMOTE_DB_PATH="${REMOTE_DB_PATH:-${DEPLOY_PATH}/data/weave.db}"

if [[ -z "$DEPLOY_HOST" ]]; then
  echo "[ERROR] 请设置 DEPLOY_HOST 环境变量或在 deploy/deploy.env 中配置（例如 DEPLOY_HOST=user@your-server-ip）" >&2
  exit 1
fi

log_info() {
  if command -v gum >/dev/null 2>&1; then
    gum log --level info "$@"
  else
    echo "[INFO] $*"
  fi
}

log_error() {
  if command -v gum >/dev/null 2>&1; then
    gum log --level error "$@"
  else
    echo "[ERROR] $*" >&2
  fi
}

mkdir -p "${TMP_DIR}"

TIMESTAMP="$(date +%Y%m%d%H%M%S)"
REMOTE_BACKUP="${REMOTE_DB_PATH}.bak.${TIMESTAMP}"
LOCAL_RAW="${TMP_DIR}/weave-prod-raw-${TIMESTAMP}.db"
LOCAL_CLEANED="${TMP_DIR}/weave-prod-cleaned-${TIMESTAMP}.db"

SSH_EXTRA_OPTS=()
if [[ -f "${HOME}/.ssh/config" ]]; then
  SSH_EXTRA_OPTS+=(-F "${HOME}/.ssh/config")
fi

log_info "1. 在生产环境执行 WAL checkpoint 并创建安全备份..."
ssh "${SSH_EXTRA_OPTS[@]}" -o BatchMode=yes "${DEPLOY_HOST}" bash -s <<EOF
set -euo pipefail
sqlite3 "${REMOTE_DB_PATH}" "PRAGMA wal_checkpoint(TRUNCATE);"
sqlite3 "${REMOTE_DB_PATH}" ".backup '${REMOTE_BACKUP}'"
echo "生产端备份已保存: ${REMOTE_BACKUP}"
EOF

log_info "2. 导出生产快照到本地进行清洗..."
ssh "${SSH_EXTRA_OPTS[@]}" -o BatchMode=yes "${DEPLOY_HOST}" "cat '${REMOTE_BACKUP}'" > "${LOCAL_RAW}"

if ! sqlite3 "${LOCAL_RAW}" "PRAGMA quick_check;" | grep -qx "ok"; then
  log_error "导出的生产数据库未通过完整性检查！"
  exit 1
fi

cp "${LOCAL_RAW}" "${LOCAL_CLEANED}"

log_info "3. 执行本地 Yjs & Blocks 清洗脚本..."
node "${ROOT_DIR}/scripts/trim-empty-blocks.mjs" "${LOCAL_CLEANED}" all

if ! sqlite3 "${LOCAL_CLEANED}" "PRAGMA quick_check;" | grep -qx "ok"; then
  log_error "清洗后的数据库未通过完整性检查！"
  exit 1
fi

log_info "4. 暂停生产后端服务，将清洗后的数据写回生产环境..."
# 检查当前运行的 backend 容器
BACKEND_CONTAINER="$(ssh "${SSH_EXTRA_OPTS[@]}" -o BatchMode=yes "${DEPLOY_HOST}" "docker ps --format '{{.Names}}' | grep -E '^weave-backend-(green|blue)$' | head -n 1 || true")"

if [[ -n "${BACKEND_CONTAINER}" ]]; then
  log_info "暂时停止后端容器 ${BACKEND_CONTAINER} 以防写入冲突..."
  ssh "${SSH_EXTRA_OPTS[@]}" -o BatchMode=yes "${DEPLOY_HOST}" "docker stop ${BACKEND_CONTAINER}"
fi

# 上传清洗后的 DB
scp "${SSH_EXTRA_OPTS[@]}" -q "${LOCAL_CLEANED}" "${DEPLOY_HOST}:${REMOTE_DB_PATH}.tmp"

# 原子替换并清理 wal/shm
ssh "${SSH_EXTRA_OPTS[@]}" -o BatchMode=yes "${DEPLOY_HOST}" bash -s <<EOF
set -euo pipefail
mv -f "${REMOTE_DB_PATH}.tmp" "${REMOTE_DB_PATH}"
rm -f "${REMOTE_DB_PATH}-wal" "${REMOTE_DB_PATH}-shm"
sqlite3 "${REMOTE_DB_PATH}" "PRAGMA quick_check;"
EOF

if [[ -n "${BACKEND_CONTAINER}" ]]; then
  log_info "重新启动后端容器 ${BACKEND_CONTAINER}..."
  ssh "${SSH_EXTRA_OPTS[@]}" -o BatchMode=yes "${DEPLOY_HOST}" "docker start ${BACKEND_CONTAINER}"
fi

# 同步一份到本地开发库以便本地调试
cp "${LOCAL_CLEANED}" "${ROOT_DIR}/server/data/weave.db"
rm -f "${ROOT_DIR}/server/data/weave.db-wal" "${ROOT_DIR}/server/data/weave.db-shm"

if command -v gum >/dev/null 2>&1; then
  gum style --foreground 46 --bold "✓ 线上数据清洗完成，已恢复服务！"
else
  echo "✓ 线上数据清洗完成，已恢复服务！"
fi
