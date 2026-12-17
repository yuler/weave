#!/usr/bin/env bash
# 本地构建镜像，通过临时 Registry + SSH 隧道推送到内网服务器（蓝绿部署）
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REGISTRY_NAME="weave-local-registry"
REGISTRY_ADDR=""
TUNNEL_PID=""

log_info() {
  if command -v gum >/dev/null 2>&1; then
    gum log --level info "$@"
  else
    echo "[INFO] $*"
  fi
}

log_warn() {
  if command -v gum >/dev/null 2>&1; then
    gum log --level warn "$@"
  else
    echo "[WARN] $*" >&2
  fi
}

log_error() {
  if command -v gum >/dev/null 2>&1; then
    gum log --level error "$@"
  else
    echo "[ERROR] $*" >&2
  fi
}

print_header() {
  local title=" Weave 蓝绿部署 "
  if [[ "${DEPLOY_TARGET:-all}" != "all" ]]; then
    title=" Weave 单服务部署（${DEPLOY_TARGET}） "
  fi
  if command -v gum >/dev/null 2>&1; then
    gum style \
      --bold \
      --foreground 212 \
      --margin "1 0" \
      --padding "1 2" \
      --border double \
      "${title}"
  else
    echo "=========================================="
    echo "${title}"
    echo "=========================================="
  fi
}

run_step() {
  local title="$1"
  shift
  log_info "正在执行: ${title}"
  if ! "$@"; then
    log_error "步骤失败: ${title}"
    exit 1
  fi
  return 0
}

usage() {
  cat <<'EOF'
用法: ./scripts/deploy.sh [web|server|all]

在本地构建 Docker 镜像，经临时本地 Registry 和 SSH 反向隧道推送到内网服务器（蓝绿部署）。

目标（默认 all）:
  all     完整蓝绿部署：构建并切换 backend + web（零停机）
  web     仅部署前端：原地重建活跃组的 web 容器，backend 不动，不切换 nginx
  server  仅部署后端：原地重建活跃组的 backend 容器，并重启同组 web
          （刷新其缓存的 backend IP），不切换 nginx

选项:
  -h, --help  显示帮助

配置（按优先级：环境变量 > deploy/deploy.env）:
  DEPLOY_HOST       必填，SSH 目标，如 user@your-server-ip
  DEPLOY_PATH       服务器部署目录，默认 /opt/weave
  REGISTRY_PORT     本地 Registry 端口，默认 5555
  REGISTRY_IMAGE    本地 Registry 镜像，默认 registry:2（需已拉取或可访问 Docker Hub）
  IMAGE_TAG         镜像标签，默认当前 git 短 commit，无 git 时用 latest
  DOCKER_PLATFORM   可选，交叉编译平台，如 linux/amd64
  DOCKER_REGISTRY   可选，镜像加速源前缀（需以 / 结尾）

示例:
  ./scripts/deploy.sh           # 完整蓝绿部署
  ./scripts/deploy.sh web       # 只更新前端
  ./scripts/deploy.sh server    # 只更新后端
EOF
}

load_config() {
  if [[ -f "${ROOT_DIR}/deploy/deploy.env" ]]; then
    # shellcheck disable=SC1091
    source "${ROOT_DIR}/deploy/deploy.env"
  fi

  DEPLOY_HOST="${DEPLOY_HOST:-}"
  DEPLOY_PATH="${DEPLOY_PATH:-/opt/weave}"
  REGISTRY_PORT="${REGISTRY_PORT:-5555}"
  REGISTRY_IMAGE="${REGISTRY_IMAGE:-registry:2}"
  IMAGE_TAG="${IMAGE_TAG:-}"
  DOCKER_PLATFORM="${DOCKER_PLATFORM:-}"
  DOCKER_REGISTRY="${DOCKER_REGISTRY:-}"

  # 检查本地 Docker 可用性
  if ! docker info >/dev/null 2>&1; then
    log_error "本地 Docker 无法连接（可能服务未启动或权限不足）。"
    log_warn "解决方案："
    log_warn "  1. 临时授权: sudo systemctl start docker && sudo chmod 666 /var/run/docker.sock"
    log_warn "  2. 加入用户组: sudo usermod -aG docker \$USER && newgrp docker"
    log_warn "  3. 或使用 sudo 运行部署: sudo ./scripts/deploy.sh"
    exit 1
  fi

  # 若未配置镜像源且 Docker Hub 不可用，自动回退到镜像加速前缀
  if [[ -z "${DOCKER_REGISTRY}" ]]; then
    local docker_hub_status="000"
    docker_hub_status="$(
      curl -s -o /dev/null -w '%{http_code}' --max-time 3 "https://registry-1.docker.io/v2/" 2>/dev/null || echo "000"
    )"

    if [[ "${docker_hub_status}" != "200" && "${docker_hub_status}" != "401" ]]; then
      DOCKER_REGISTRY="docker.m.daocloud.io/"
      log_warn "检测到 Docker Hub 直连不可用，已自动使用镜像加速源: ${DOCKER_REGISTRY}"
    fi
  fi

  if [[ -z "${IMAGE_TAG}" ]]; then
    if git -C "${ROOT_DIR}" rev-parse --short HEAD >/dev/null 2>&1; then
      IMAGE_TAG="$(git -C "${ROOT_DIR}" rev-parse --short HEAD)"
    else
      IMAGE_TAG="latest"
    fi
  fi

  if [[ -z "${DEPLOY_HOST}" ]]; then
    log_error "请设置 DEPLOY_HOST（在 deploy/deploy.env 或环境变量中）。"
    exit 1
  fi

  # 本地 push 使用 127.0.0.1，避免 localhost IPv6 解析问题
  REGISTRY_ADDR="127.0.0.1:${REGISTRY_PORT}"
}

cleanup() {
  if [[ -n "${TUNNEL_PID}" ]] && kill -0 "${TUNNEL_PID}" 2>/dev/null; then
    log_info "正在关闭 SSH 隧道..."
    kill "${TUNNEL_PID}" 2>/dev/null || true
    wait "${TUNNEL_PID}" 2>/dev/null || true
    TUNNEL_PID=""
  fi

  if docker ps -aq -f "name=^${REGISTRY_NAME}$" 2>/dev/null | grep -q .; then
    log_info "正在停止本地 Registry..."
    docker rm -f "${REGISTRY_NAME}" >/dev/null 2>&1 || true
  fi
}

registry_container_exists() {
  docker ps -aq -f "name=^${REGISTRY_NAME}$" 2>/dev/null | grep -q .
}

registry_http_ready() {
  curl -fsS --max-time 2 "http://${REGISTRY_ADDR}/v2/" >/dev/null 2>&1
}

wait_for_registry() {
  local max_attempts=30
  local attempt

  log_info "等待 Registry 就绪（${REGISTRY_ADDR}）..."
  for ((attempt = 1; attempt <= max_attempts; attempt++)); do
    if registry_http_ready; then
      return 0
    fi
    sleep 0.5
  done

  log_error "Registry 未能在 ${max_attempts} 次尝试内就绪。"
  if registry_container_exists; then
    log_error "Registry 容器日志："
    docker logs "${REGISTRY_NAME}" 2>&1 | tail -20 >&2 || true
  else
    log_error "Registry 容器未运行，请检查端口 ${REGISTRY_PORT} 是否被占用。"
  fi
  exit 1
}

ensure_registry_port_available() {
  if registry_http_ready; then
    return 0
  fi

  if command -v ss >/dev/null 2>&1 && ss -tlnH "sport = :${REGISTRY_PORT}" 2>/dev/null | grep -q .; then
    log_error "端口 ${REGISTRY_PORT} 已被占用，且不是可用的 Docker Registry。"
    ss -tlnp 2>/dev/null | grep ":${REGISTRY_PORT} " >&2 || true
    exit 1
  fi
}

ensure_docker_image() {
  local image="$1"
  local hint="${2:-}"

  if docker image inspect "${image}" >/dev/null 2>&1; then
    return 0
  fi

  log_info "本地未找到镜像 ${image}，正在拉取..."
  local pull_err=""

  if [[ -n "${DOCKER_REGISTRY:-}" && "${image}" != *"/"* ]]; then
    local mirror_image="${DOCKER_REGISTRY}${image}"
    log_info "尝试从镜像源拉取: ${mirror_image}"
    if pull_err="$(docker pull "${mirror_image}" 2>&1)"; then
      docker tag "${mirror_image}" "${image}"
      docker rmi "${mirror_image}" 2>/dev/null || true
      return 0
    fi
    log_warn "从镜像源拉取失败，尝试直接拉取官方镜像..."
  fi

  if pull_err="$(docker pull "${image}" 2>&1)"; then
    return 0
  fi

  log_error "无法拉取镜像 ${image}。"
  if [[ -n "${pull_err}" ]]; then
    echo "${pull_err}" >&2
  fi
  if [[ -n "${hint}" ]]; then
    log_error "${hint}"
  fi
  exit 1
}

docker_push_with_retry() {
  local image_ref="$1"
  local max_attempts=3
  local attempt

  for ((attempt = 1; attempt <= max_attempts; attempt++)); do
    if docker push "${image_ref}"; then
      return 0
    fi

    if [[ "${attempt}" -lt "${max_attempts}" ]]; then
      log_warn "推送 ${image_ref} 失败，等待后重试（${attempt}/${max_attempts}）..."
      wait_for_registry
    fi
  done

  log_error "推送 ${image_ref} 失败。"
  exit 1
}

trap cleanup EXIT INT TERM

SSH_EXTRA_OPTS=()
if [[ -f "${HOME}/.ssh/config" ]]; then
  SSH_EXTRA_OPTS+=(-F "${HOME}/.ssh/config")
fi

remote() {
  ssh "${SSH_EXTRA_OPTS[@]}" -o BatchMode=yes "${DEPLOY_HOST}" "$@"
}

sync_server_files() {
  remote "mkdir -p '${DEPLOY_PATH}/data' '${DEPLOY_PATH}/nginx/conf.d'"

  scp "${SSH_EXTRA_OPTS[@]}" -q "${ROOT_DIR}/docker-compose.yml" "${DEPLOY_HOST}:${DEPLOY_PATH}/docker-compose.yml"

  # 同步 nginx 基础配置（如果本地有除 default.conf 之外的配置）
  local nginx_src="${ROOT_DIR}/deploy/nginx"
  if [[ -d "${nginx_src}" ]]; then
    for f in "${nginx_src}"/*; do
      [[ ! -e "$f" ]] && continue
      local base="$(basename "${f}")"
      if [[ "${base}" == "conf.d" ]]; then
        continue
      fi
      scp "${SSH_EXTRA_OPTS[@]}" -q -r "${f}" "${DEPLOY_HOST}:${DEPLOY_PATH}/nginx/${base}"
    done
  fi

  # 仅在服务器上不存在 default.conf 时，写入初始版本
  if ! remote "test -f '${DEPLOY_PATH}/nginx/conf.d/default.conf'"; then
    log_info "服务器上无 nginx 路由配置，创建初始版本..."
    if [[ -f "${nginx_src}/conf.d/default.conf" ]]; then
      scp "${SSH_EXTRA_OPTS[@]}" -q "${nginx_src}/conf.d/default.conf" "${DEPLOY_HOST}:${DEPLOY_PATH}/nginx/conf.d/default.conf"
    fi
  fi

  local env_src="${ROOT_DIR}/deploy/server.env"
  if [[ ! -f "${env_src}" ]]; then
    env_src="${ROOT_DIR}/deploy/server.env.example"
    log_warn "未找到 deploy/server.env，已回退使用 server.env.example。"
  fi
  scp "${SSH_EXTRA_OPTS[@]}" -q "${env_src}" "${DEPLOY_HOST}:${DEPLOY_PATH}/.env.server.merge"

  # 合并 server.env，保留部署元数据
  remote "bash -s" "${DEPLOY_PATH}" <<'REMOTE_EOF'
set -euo pipefail
SERVER_PATH="$1"
ENV_FILE="${SERVER_PATH}/.env"
MERGE_FILE="${SERVER_PATH}/.env.server.merge"
touch "${ENV_FILE}"

upsert_env() {
  local key="$1"
  local value="$2"
  if grep -q "^${key}=" "${ENV_FILE}" 2>/dev/null; then
    sed -i "s|^${key}=.*|${key}=${value}|" "${ENV_FILE}"
  else
    echo "${key}=${value}" >> "${ENV_FILE}"
  fi
}

while IFS= read -r line || [[ -n "${line}" ]]; do
  [[ -z "${line}" || "${line}" =~ ^[[:space:]]*# ]] && continue
  key="${line%%=*}"
  value="${line#*=}"
  [[ -z "${key}" ]] && continue
  if [[ "${key}" =~ ^(WEAVE_|IMAGE_TAG_|DEPLOYED_AT_|APP_VERSION_) ]]; then
    if ! grep -q "^${key}=" "${ENV_FILE}" 2>/dev/null; then
      upsert_env "${key}" "${value}"
    fi
    continue
  fi
  upsert_env "${key}" "${value}"
done < "${MERGE_FILE}"

rm -f "${MERGE_FILE}"
REMOTE_EOF
}

detect_active_group() {
  local conf_file="${DEPLOY_PATH}/nginx/conf.d/default.conf"
  
  local active
  active=$(remote "grep 'set \$active_web' '${conf_file}' 2>/dev/null | grep -o 'web-[a-z]*' | head -n1" || true)
  
  if [[ "${active}" == "web-blue" ]]; then
    echo "blue"
  elif [[ "${active}" == "web-green" ]]; then
    echo "green"
  else
    echo "none"
  fi
}

update_server_image_env() {
  local backend_image="localhost:${REGISTRY_PORT}/weave-backend:${IMAGE_TAG}"
  local web_image="localhost:${REGISTRY_PORT}/weave-web:${IMAGE_TAG}"
  local group_upper
  group_upper=$(echo "${TARGET_GROUP}" | tr '[:lower:]' '[:upper:]')
  local deployed_at
  deployed_at=$(date -u +%Y-%m-%dT%H:%M:%SZ)

  remote "bash -s" "${DEPLOY_PATH}" "${group_upper}" "${backend_image}" "${web_image}" "${IMAGE_TAG}" "${deployed_at}" "${REGISTRY_PORT}" <<'REMOTE_EOF'
set -euo pipefail
SERVER_PATH="$1"
GROUP_UPPER="$2"
BACKEND_IMAGE="$3"
WEB_IMAGE="$4"
TAG="$5"
DEPLOYED_AT="$6"
PORT="$7"

ENV_FILE="${SERVER_PATH}/.env"
touch "${ENV_FILE}"

upsert_env() {
  local key="$1"
  local value="$2"
  if grep -q "^${key}=" "${ENV_FILE}" 2>/dev/null; then
    sed -i "s|^${key}=.*|${key}=${value}|" "${ENV_FILE}"
  else
    echo "${key}=${value}" >> "${ENV_FILE}"
  fi
}

upsert_env "WEAVE_BACKEND_IMAGE_${GROUP_UPPER}" "${BACKEND_IMAGE}"
upsert_env "WEAVE_WEB_IMAGE_${GROUP_UPPER}" "${WEB_IMAGE}"
upsert_env "WEAVE_NGINX_GATEWAY_IMAGE" "localhost:${PORT}/nginx-gateway:1.27-alpine"
upsert_env "IMAGE_TAG_${GROUP_UPPER}" "${TAG}"
upsert_env "DEPLOYED_AT_${GROUP_UPPER}" "${DEPLOYED_AT}"
upsert_env "APP_VERSION_${GROUP_UPPER}" "${TAG}"
REMOTE_EOF
}

build_images() {
  export DOCKER_BUILDKIT=1
  export IMAGE_TAG
  export DOCKER_REGISTRY

  local platform_args=()
  if [[ -n "${DOCKER_PLATFORM:-}" ]]; then
    platform_args=(--platform "${DOCKER_PLATFORM}")
    log_info "目标平台: ${DOCKER_PLATFORM}"
  fi

  local group_upper
  group_upper=$(echo "${TARGET_GROUP}" | tr '[:lower:]' '[:upper:]')
  export WEAVE_BACKEND_IMAGE_${group_upper}="weave-backend:${IMAGE_TAG}"
  export WEAVE_WEB_IMAGE_${group_upper}="weave-web:${IMAGE_TAG}"
  export IMAGE_TAG_${group_upper}="${IMAGE_TAG}"

  log_info "构建镜像标签: ${IMAGE_TAG}"

  if [[ "${DEPLOY_TARGET}" == "server" || "${DEPLOY_TARGET}" == "all" ]]; then
    log_info "正在构建服务: backend-${TARGET_GROUP} (weave-backend:${IMAGE_TAG})"
    docker build --network=host "${platform_args[@]}" \
      --build-arg DOCKER_REGISTRY="${DOCKER_REGISTRY:-}" \
      --build-arg GOPROXY="${GOPROXY:-https://goproxy.cn,direct}" \
      -t "weave-backend:${IMAGE_TAG}" \
      -f "${ROOT_DIR}/Dockerfile.backend" "${ROOT_DIR}"
  fi

  if [[ "${DEPLOY_TARGET}" == "web" || "${DEPLOY_TARGET}" == "all" ]]; then
    log_info "正在构建服务: web-${TARGET_GROUP} (weave-web:${IMAGE_TAG})"
    docker build --network=host "${platform_args[@]}" \
      --build-arg DOCKER_REGISTRY="${DOCKER_REGISTRY:-}" \
      -t "weave-web:${IMAGE_TAG}" \
      -f "${ROOT_DIR}/Dockerfile.frontend" "${ROOT_DIR}"
  fi
}

start_local_registry() {
  if registry_http_ready; then
    log_info "复用现有的 Registry: ${REGISTRY_ADDR}"
    return 0
  fi

  ensure_registry_port_available

  if registry_container_exists; then
    log_info "清理未运行的同名 Registry 容器..."
    docker rm -f "${REGISTRY_NAME}" >/dev/null
  fi

  ensure_docker_image "${REGISTRY_IMAGE}" \
    "请确认网络通畅，或手动拉取 registry 镜像: docker pull ${REGISTRY_IMAGE}"

  log_info "启动本地临时 Registry（127.0.0.1:${REGISTRY_PORT}）..."
  docker run -d \
    --name "${REGISTRY_NAME}" \
    -p "127.0.0.1:${REGISTRY_PORT}:5000" \
    "${REGISTRY_IMAGE}" >/dev/null

  wait_for_registry
  log_info "本地 Registry 已就绪。"
}

push_to_local_registry() {
  local backend_ref="${REGISTRY_ADDR}/weave-backend:${IMAGE_TAG}"
  local web_ref="${REGISTRY_ADDR}/weave-web:${IMAGE_TAG}"
  local gateway_ref="${REGISTRY_ADDR}/nginx-gateway:1.27-alpine"

  local images=()
  case "${DEPLOY_TARGET}" in
    web)    images=("weave-web:${IMAGE_TAG}") ;;
    server) images=("weave-backend:${IMAGE_TAG}") ;;
    *)      images=("weave-backend:${IMAGE_TAG}" "weave-web:${IMAGE_TAG}") ;;
  esac

  for image in "${images[@]}"; do
    if ! docker image inspect "${image}" >/dev/null 2>&1; then
      log_error "找不到本地镜像 ${image}，请确认镜像构建已成功。"
      exit 1
    fi
  done

  export NO_PROXY="127.0.0.1,localhost,${NO_PROXY:-}"
  export no_proxy="${NO_PROXY}"

  if [[ "${DEPLOY_TARGET}" == "web" || "${DEPLOY_TARGET}" == "all" ]]; then
    docker tag "weave-web:${IMAGE_TAG}" "${web_ref}"
    docker_push_with_retry "${web_ref}"
  fi

  if [[ "${DEPLOY_TARGET}" == "server" || "${DEPLOY_TARGET}" == "all" ]]; then
    docker tag "weave-backend:${IMAGE_TAG}" "${backend_ref}"
    docker_push_with_retry "${backend_ref}"
  fi

  # 网关镜像极少变化，仅完整部署时推送
  if [[ "${DEPLOY_TARGET}" == "all" ]]; then
    ensure_docker_image "nginx:1.27-alpine" \
      "网关镜像需预先拉取：docker pull nginx:1.27-alpine"
    docker tag "nginx:1.27-alpine" "${gateway_ref}"
    docker_push_with_retry "${gateway_ref}"
  fi
}

start_ssh_tunnel() {
  ssh "${SSH_EXTRA_OPTS[@]}" -N -o BatchMode=yes -R "127.0.0.1:${REGISTRY_PORT}:127.0.0.1:${REGISTRY_PORT}" "${DEPLOY_HOST}" &
  TUNNEL_PID=$!
  sleep 1

  if ! kill -0 "${TUNNEL_PID}" 2>/dev/null; then
    log_error "SSH 反向隧道建立失败，请检查 SSH 免密登录配置或端口是否被占用。"
    exit 1
  fi

  local tunnel_ready=0
  for _ in $(seq 1 10); do
    if remote "curl -fsS --max-time 2 'http://127.0.0.1:${REGISTRY_PORT}/v2/'" >/dev/null 2>&1; then
      tunnel_ready=1
      break
    fi
    sleep 0.5
  done

  if [[ "${tunnel_ready}" -ne 1 ]]; then
    log_error "SSH 隧道连通性检查未通过。"
    exit 1
  fi

  log_info "SSH 反向隧道已连通（服务器 127.0.0.1:${REGISTRY_PORT} -> 本地 Registry）"
}

pull_and_restart() {
  local backend_image="localhost:${REGISTRY_PORT}/weave-backend:${IMAGE_TAG}"
  local web_image="localhost:${REGISTRY_PORT}/weave-web:${IMAGE_TAG}"
  local group_upper
  group_upper=$(echo "${TARGET_GROUP}" | tr '[:lower:]' '[:upper:]')
  local deployed_at
  deployed_at=$(date -u +%Y-%m-%dT%H:%M:%SZ)

  remote "bash -s" "${DEPLOY_PATH}" "${TARGET_GROUP}" "${OLD_GROUP}" "${group_upper}" "${backend_image}" "${web_image}" "${IMAGE_TAG}" "${deployed_at}" "${REGISTRY_PORT}" <<'REMOTE_EOF'
set -euo pipefail
SERVER_PATH="$1"
GROUP_LOWER="$2"
OLD_GROUP_LOWER="$3"
GROUP_UPPER="$4"
BACKEND_IMAGE="$5"
WEB_IMAGE="$6"
TAG="$7"
DEPLOYED_AT="$8"
PORT="$9"

cd "${SERVER_PATH}"

ENV_FILE="${SERVER_PATH}/.env"
touch "${ENV_FILE}"

upsert_env() {
  local key="$1"
  local value="$2"
  if grep -q "^${key}=" "${ENV_FILE}" 2>/dev/null; then
    sed -i "s|^${key}=.*|${key}=${value}|" "${ENV_FILE}"
  else
    echo "${key}=${value}" >> "${ENV_FILE}"
  fi
}

upsert_env "WEAVE_BACKEND_IMAGE_${GROUP_UPPER}" "${BACKEND_IMAGE}"
upsert_env "WEAVE_WEB_IMAGE_${GROUP_UPPER}" "${WEB_IMAGE}"
upsert_env "WEAVE_NGINX_GATEWAY_IMAGE" "localhost:${PORT}/nginx-gateway:1.27-alpine"
upsert_env "IMAGE_TAG_${GROUP_UPPER}" "${TAG}"
upsert_env "DEPLOYED_AT_${GROUP_UPPER}" "${DEPLOYED_AT}"
upsert_env "APP_VERSION_${GROUP_UPPER}" "${TAG}"

BACKEND_REF="${BACKEND_IMAGE}"
WEB_REF="${WEB_IMAGE}"
GATEWAY_REF="localhost:${PORT}/nginx-gateway:1.27-alpine"

echo "拉取镜像: ${TAG}"
echo "  后端: ${BACKEND_REF}"
docker pull "${BACKEND_REF}"
echo "  前端: ${WEB_REF}"
docker pull "${WEB_REF}"
echo "  网关: ${GATEWAY_REF}"
docker pull "${GATEWAY_REF}"

for image_name in "${BACKEND_IMAGE}" "${WEB_IMAGE}"; do
  if ! docker image inspect "${image_name}" >/dev/null 2>&1; then
    echo "错误：镜像不存在: ${image_name}" >&2
    exit 1
  fi
done

# 确保网关正在运行
docker compose up -d --no-build nginx-gateway

echo "启动新服务组: ${GROUP_LOWER}"
docker compose --profile "${GROUP_LOWER}" up -d --no-build "backend-${GROUP_LOWER}" "web-${GROUP_LOWER}"

echo "等待后端健康检查 (backend-${GROUP_LOWER})..."
success=0
for i in $(seq 1 30); do
  if docker compose exec -T "backend-${GROUP_LOWER}" wget -qO- "http://localhost:8080/healthz" </dev/null 2>/dev/null | grep -q 'ok'; then
    success=1
    break
  fi
  sleep 1
done

if [ "${success}" -ne 1 ]; then
  echo "错误：后端健康检查失败！" >&2
  exit 1
fi
echo "后端健康检查通过！"

echo "等待 Web 服务 (web-${GROUP_LOWER})...."
web_success=0
for i in $(seq 1 15); do
  if docker compose exec -T nginx-gateway wget -qO- "http://web-${GROUP_LOWER}:80/healthz" </dev/null >/dev/null 2>&1; then
    web_success=1
    break
  fi
  sleep 1
done

if [ "${web_success}" -ne 1 ]; then
  echo "错误：Web 服务健康检查失败！" >&2
  exit 1
fi
echo "Web 服务健康检查通过！"

echo "切换 Nginx 路由至 web-${GROUP_LOWER}..."
cat > nginx/conf.d/default.conf <<EOF
server {
    listen 80;
    server_name _;
    client_max_body_size 100m;
    resolver 127.0.0.11 valid=5s;

    location / {
        set \$active_web web-${GROUP_LOWER};
        proxy_pass http://\$active_web:80;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
EOF

# 验证 nginx 配置
if ! grep -q "web-${GROUP_LOWER}" nginx/conf.d/default.conf; then
  echo "错误：nginx 配置写入验证失败！" >&2
  exit 1
fi
echo "nginx 配置已切换至 web-${GROUP_LOWER}"

echo "重载网关配置..."
docker compose exec -T nginx-gateway nginx -s reload </dev/null

sleep 1
if docker compose exec -T nginx-gateway wget -qO- "http://127.0.0.1:80/healthz" </dev/null >/dev/null 2>&1; then
  echo "网关路由验证通过！"
else
  echo "警告：网关路由验证未通过，尝试重启网关..." >&2
  docker compose restart nginx-gateway
fi

if [[ -n "${OLD_GROUP_LOWER}" && "${OLD_GROUP_LOWER}" != "none" ]]; then
  echo "移除旧服务组: ${OLD_GROUP_LOWER}"
  docker compose --profile "${OLD_GROUP_LOWER}" stop "backend-${OLD_GROUP_LOWER}" "web-${OLD_GROUP_LOWER}" || true
  docker compose --profile "${OLD_GROUP_LOWER}" rm -f "backend-${OLD_GROUP_LOWER}" "web-${OLD_GROUP_LOWER}" || true
fi

echo "当前容器运行状态:"
docker compose --profile "${GROUP_LOWER}" ps
REMOTE_EOF
}

# 单服务原地更新（deploy:web / deploy:server 用）：只重建活跃组的单个
# 服务，不切换 nginx。注意：server 目标重建 backend 后必须重启同组 web，
# 因为 web 内 nginx 在启动时解析 BACKEND_HOST，backend 重建会换容器 IP。
pull_and_restart_single() {
  local service=""
  local image_ref=""
  local env_key=""
  case "${DEPLOY_TARGET}" in
    web)
      service="web-${TARGET_GROUP}"
      image_ref="localhost:${REGISTRY_PORT}/weave-web:${IMAGE_TAG}"
      env_key="WEAVE_WEB_IMAGE_$(echo "${TARGET_GROUP}" | tr '[:lower:]' '[:upper:]')"
      ;;
    server)
      service="backend-${TARGET_GROUP}"
      image_ref="localhost:${REGISTRY_PORT}/weave-backend:${IMAGE_TAG}"
      env_key="WEAVE_BACKEND_IMAGE_$(echo "${TARGET_GROUP}" | tr '[:lower:]' '[:upper:]')"
      ;;
  esac
  local group_upper
  group_upper=$(echo "${TARGET_GROUP}" | tr '[:lower:]' '[:upper:]')
  local deployed_at
  deployed_at=$(date -u +%Y-%m-%dT%H:%M:%SZ)

  remote "bash -s" "${DEPLOY_PATH}" "${TARGET_GROUP}" "${service}" "${image_ref}" "${env_key}" "${group_upper}" "${IMAGE_TAG}" "${deployed_at}" "${DEPLOY_TARGET}" <<'REMOTE_EOF'
set -euo pipefail
SERVER_PATH="$1"
GROUP_LOWER="$2"
SERVICE="$3"
IMAGE_REF="$4"
ENV_KEY="$5"
GROUP_UPPER="$6"
TAG="$7"
DEPLOYED_AT="$8"
TARGET="$9"

cd "${SERVER_PATH}"

ENV_FILE="${SERVER_PATH}/.env"
touch "${ENV_FILE}"

upsert_env() {
  local key="$1"
  local value="$2"
  if grep -q "^${key}=" "${ENV_FILE}" 2>/dev/null; then
    sed -i "s|^${key}=.*|${key}=${value}|" "${ENV_FILE}"
  else
    echo "${key}=${value}" >> "${ENV_FILE}"
  fi
}

upsert_env "${ENV_KEY}" "${IMAGE_REF}"
upsert_env "IMAGE_TAG_${GROUP_UPPER}" "${TAG}"
upsert_env "DEPLOYED_AT_${GROUP_UPPER}" "${DEPLOYED_AT}"
upsert_env "APP_VERSION_${GROUP_UPPER}" "${TAG}"

echo "拉取镜像: ${IMAGE_REF}"
docker pull "${IMAGE_REF}"

if ! docker image inspect "${IMAGE_REF}" >/dev/null 2>&1; then
  echo "错误：镜像不存在: ${IMAGE_REF}" >&2
  exit 1
fi

echo "原地重建服务: ${SERVICE}"
docker compose --profile "${GROUP_LOWER}" up -d --no-build "${SERVICE}"

if [[ "${TARGET}" == "server" ]]; then
  echo "等待后端健康检查 (${SERVICE})..."
  success=0
  for i in $(seq 1 30); do
    if docker compose exec -T "${SERVICE}" wget -qO- "http://localhost:8080/healthz" </dev/null 2>/dev/null | grep -q 'ok'; then
      success=1
      break
    fi
    sleep 1
  done

  if [ "${success}" -ne 1 ]; then
    echo "错误：后端健康检查失败！" >&2
    exit 1
  fi
  echo "后端健康检查通过！"

  # backend 换了容器 IP，同组 web 必须重启以重新解析 BACKEND_HOST
  echo "重启同组前端以刷新 backend 解析 (web-${GROUP_LOWER})..."
  docker compose --profile "${GROUP_LOWER}" restart "web-${GROUP_LOWER}" </dev/null
else
  echo "等待 Web 服务 (${SERVICE})..."
  web_success=0
  for i in $(seq 1 15); do
    if docker compose exec -T nginx-gateway wget -qO- "http://web-${GROUP_LOWER}:80/healthz" </dev/null >/dev/null 2>&1; then
      web_success=1
      break
    fi
    sleep 1
  done

  if [ "${web_success}" -ne 1 ]; then
    echo "错误：Web 服务健康检查失败！" >&2
    exit 1
  fi
  echo "Web 服务健康检查通过！"
fi

echo "网关路由验证..."
if docker compose exec -T nginx-gateway wget -qO- "http://127.0.0.1:80/healthz" </dev/null >/dev/null 2>&1; then
  echo "网关路由验证通过！"
else
  echo "警告：网关路由验证未通过，请检查服务状态。" >&2
fi

echo "当前容器运行状态:"
docker compose --profile "${GROUP_LOWER}" ps
REMOTE_EOF
}

cleanup_local_images() {
  log_info "清理本地临时 registry 镜像标记..."
  for repo in "weave-backend" "weave-web" "nginx-gateway"; do
    local reg_tags
    reg_tags=$(docker images "${REGISTRY_ADDR}/${repo}" --format '{{.Tag}}' 2>/dev/null || true)
    for tag in ${reg_tags}; do
      if [[ "${tag}" != "<none>" ]]; then
        docker rmi "${REGISTRY_ADDR}/${repo}:${tag}" 2>/dev/null || true
      fi
    done
  done
}

# 部署目标：all（完整蓝绿）| web（仅前端）| server（仅后端）
# 命令行位置参数优先，其次 DEPLOY_TARGET 环境变量，默认 all
DEPLOY_TARGET="${DEPLOY_TARGET:-all}"

while [[ $# -gt 0 ]]; do
  case "$1" in
    -h|--help)
      usage
      exit 0
      ;;
    web|server|all)
      DEPLOY_TARGET="$1"
      shift
      ;;
    *)
      log_error "未知选项: $1"
      usage
      exit 1
      ;;
  esac
done

main() {
  print_header
  load_config

  log_info "目标服务器: ${DEPLOY_HOST}"
  log_info "部署路径:   ${DEPLOY_PATH}"
  log_info "镜像版本:   ${IMAGE_TAG}"
  log_info "部署目标:   ${DEPLOY_TARGET}"

  # 确认 SSH 连通性
  if ! remote "echo ok" >/dev/null 2>&1; then
    log_error "无法连接到目标服务器 ${DEPLOY_HOST}，请检查 SSH 权限与网络连接。"
    exit 1
  fi

  # 检测当前活跃组
  local active_group
  active_group="$(detect_active_group)"

  if [[ "${DEPLOY_TARGET}" != "all" ]]; then
    # 单服务部署：原地更新活跃组，不切换 nginx
    if [[ "${active_group}" == "none" ]]; then
      log_error "服务器上没有运行中的服务组，单服务部署（${DEPLOY_TARGET}）需要先做一次完整部署。"
      log_error "请先运行: ./scripts/deploy.sh all"
      exit 1
    fi
    TARGET_GROUP="${active_group}"
    OLD_GROUP=""
    log_info "单服务部署（${DEPLOY_TARGET}）：原地更新 ${TARGET_GROUP} 组，不切换 nginx"

    run_step "构建 Docker 镜像（${TARGET_GROUP} 组 ${DEPLOY_TARGET}）" build_images
    run_step "启动本地 Registry" start_local_registry
    run_step "推送镜像到本地 Registry" push_to_local_registry
    run_step "建立 SSH 镜像传输反向隧道" start_ssh_tunnel
    run_step "同步配置文件与环境变量到服务器" sync_server_files
    run_step "服务器拉取镜像并原地更新服务" pull_and_restart_single
    run_step "清理本地临时镜像" cleanup_local_images

    if command -v gum >/dev/null 2>&1; then
      gum style \
        --foreground 46 \
        --bold \
        --margin "1 0" \
        "✨ Weave ${DEPLOY_TARGET} 部署完成！${TARGET_GROUP} 组已原地更新（nginx 未切换）。"
    else
      echo "✨ Weave ${DEPLOY_TARGET} 部署完成！${TARGET_GROUP} 组已原地更新（nginx 未切换）。"
    fi
    return 0
  fi

  if [[ "${active_group}" == "blue" ]]; then
    TARGET_GROUP="green"
    OLD_GROUP="blue"
  else
    TARGET_GROUP="blue"
    OLD_GROUP="${active_group}"
  fi
  log_info "当前活跃组: ${active_group} -> 目标部署组: ${TARGET_GROUP}"

  run_step "构建 Docker 镜像（${TARGET_GROUP} 组）" build_images
  run_step "启动本地 Registry" start_local_registry
  run_step "推送镜像到本地 Registry" push_to_local_registry
  run_step "建立 SSH 镜像传输反向隧道" start_ssh_tunnel
  run_step "同步配置文件与环境变量到服务器" sync_server_files
  run_step "服务器拉取镜像并无缝切换服务" pull_and_restart
  run_step "清理本地临时镜像" cleanup_local_images

  if command -v gum >/dev/null 2>&1; then
    gum style \
      --foreground 46 \
      --bold \
      --margin "1 0" \
      "✨ Weave 蓝绿部署完成！服务已切换至 ${TARGET_GROUP} 组。"
  else
    echo "✨ Weave 蓝绿部署完成！服务已切换至 ${TARGET_GROUP} 组。"
  fi
}

main "$@"
