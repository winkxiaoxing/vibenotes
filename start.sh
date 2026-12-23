#!/usr/bin/env bash
set -euo pipefail

APP_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd -- "$APP_DIR"

if ! command -v node >/dev/null 2>&1; then
  echo "未找到 Node.js，请先安装 Node.js 22 或更新版本。" >&2
  exit 1
fi
if (( $(node -p 'Number(process.versions.node.split(".")[0])') < 22 )); then
  echo "需要 Node.js 22 或更新版本，当前版本为 $(node --version)。" >&2
  exit 1
fi
if ! command -v npm >/dev/null 2>&1; then
  echo "未找到 npm，请先安装 npm。" >&2
  exit 1
fi

needs_build=0
if [[ ! -d node_modules ]]; then
  echo "首次启动，正在安装锁定版本的依赖……"
  npm ci
  needs_build=1
fi

for asset in \
  web/editor.bundle.js \
  web/vendor/motion.js \
  web/vendor/mermaid.js \
  web/vendor/pdf.mjs \
  web/vendor/pdf.worker.mjs \
  library-previews/plates/index.html \
  library-previews/plates/graphics.zip \
  shared/catalog.json; do
  if [[ ! -f "$asset" ]]; then
    needs_build=1
    break
  fi
done
if (( needs_build )); then
  echo "正在构建前端资源……"
  npm run build
fi

echo "正在启动 VibeNotes，按 Ctrl+C 停止。"
node_options=()
if [[ -f .env ]]; then
  node_options+=(--env-file=.env)
fi
exec node "${node_options[@]}" scripts/start.js "$@"
