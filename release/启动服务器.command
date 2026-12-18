#!/bin/zsh
set -eu
cd -P -- "${0:A:h}"
engine="$PWD/runtime/node"
if [[ ! -f "$engine" ]]; then
  # Finder does not always inherit the Homebrew search path.
  export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
  engine="$(command -v node || true)"
fi
if [[ ! -x "$engine" ]]; then
  print -u2 '未找到可执行的 Node.js，请解压完整的 Mac 免安装包或安装 Node.js 24。'
  exit 1
fi
exec "$engine" --no-warnings "$PWD/server.cjs" "$@"
