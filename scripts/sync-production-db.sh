#!/usr/bin/env bash
# 从生产环境安全导出 SQLite 数据并同步到本地开发数据库。
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TMP_DIR="${ROOT_DIR}/tmp"
LOCAL_DB_PATH="${ROOT_DIR}/server/data/weave.db"

if [[ -f "${ROOT_DIR}/deploy/deploy.env" ]]; then
  # shellcheck disable=SC1091
  source "${ROOT_DIR}/deploy/deploy.env"
fi

DEPLOY_HOST="${DEPLOY_HOST:-}"
DEPLOY_PATH="${DEPLOY_PATH:-/opt/weave}"
REMOTE_DB_PATH="${REMOTE_DB_PATH:-${DEPLOY_PATH}/data/weave.db}"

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

if [[ -z "${DEPLOY_HOST}" ]]; then
  log_error "请设置 DEPLOY_HOST（在 deploy/deploy.env 或环境变量中）。"
  exit 1
fi

if ! command -v sqlite3 >/dev/null 2>&1; then
  log_error "本地未找到 sqlite3，请先安装。"
  exit 1
fi

mkdir -p "${TMP_DIR}"
mkdir -p "$(dirname "${LOCAL_DB_PATH}")"

TIMESTAMP="$(date +%Y%m%d%H%M%S)"
REMOTE_SNAPSHOT="/tmp/weave-sync-${TIMESTAMP}.db"
NEW_DB="${TMP_DIR}/weave-production-${TIMESTAMP}.db"

SSH_EXTRA_OPTS=()
if [[ -f "${HOME}/.ssh/config" ]]; then
  SSH_EXTRA_OPTS+=(-F "${HOME}/.ssh/config")
fi

log_info "正在从 ${DEPLOY_HOST}:${REMOTE_DB_PATH} 安全导出 SQLite 快照..."
ssh "${SSH_EXTRA_OPTS[@]}" -o BatchMode=yes "${DEPLOY_HOST}" bash -s >"${NEW_DB}" <<EOF
set -euo pipefail
REMOTE_DB='${REMOTE_DB_PATH}'
SNAPSHOT='${REMOTE_SNAPSHOT}'
trap 'rm -f "\${SNAPSHOT}"' EXIT
sqlite3 "\${REMOTE_DB}" ".backup '\${SNAPSHOT}'"
cat "\${SNAPSHOT}"
EOF

if [[ ! -s "${NEW_DB}" ]]; then
  log_error "拉取失败，生产数据库快照为空（请确认生产服务已初始化或存在数据）。"
  rm -f "${NEW_DB}"
  exit 1
fi

if ! sqlite3 "${NEW_DB}" "PRAGMA quick_check;" | grep -qx "ok"; then
  log_error "数据库快照未通过完整性检查！"
  rm -f "${NEW_DB}"
  exit 1
fi

log_info "已成功拉取快照: ${NEW_DB}"

if [[ -f "${LOCAL_DB_PATH}" ]]; then
  LOCAL_BACKUP="${LOCAL_DB_PATH}.bak.${TIMESTAMP}"
  cp "${LOCAL_DB_PATH}" "${LOCAL_BACKUP}"
  log_info "已备份本地原有数据库: ${LOCAL_BACKUP}"
fi

rm -f "${LOCAL_DB_PATH}-wal" "${LOCAL_DB_PATH}-shm"
mv -f "${NEW_DB}" "${LOCAL_DB_PATH}"

log_info "本地数据库已更新: ${LOCAL_DB_PATH}"
if command -v gum >/dev/null 2>&1; then
  gum style --foreground 46 --bold "✓ 生产数据库快照同步完成！"
else
  echo "✓ 生产数据库快照同步完成！"
fi
