#!/bin/zsh
set -eu
cd -P -- "${0:A:h}"
port=${1:-8000}
if [[ "$port" != <1-65535> || "$port" == 0* ]]; then
  print -u2 '请输入 1 至 65535 之间的端口号。'
  exit 1
fi
dir=data
if [[ $port != 8000 ]]; then dir="data-$port"; fi
state="$dir/service.json"
if [[ ! -f "$state" ]]; then
  print "没有找到端口 $port 的服务记录。"
  exit 0
fi
# A stale service.json can point at a reused PID. Check the script and socket.
pid=$(/usr/bin/plutil -extract pid raw -o - "$state")
if [[ "$pid" != <2-> || "$pid" == 0* ]]; then exit 1; fi
cmd=$(/bin/ps -ww -p "$pid" -o command= 2>/dev/null || true)
if [[ " $cmd " != *"node --no-warnings $PWD/server.cjs "* ]] ||
   ! /usr/sbin/lsof -nP -a -p "$pid" -iTCP:"$port" -sTCP:LISTEN >/dev/null; then
  print "端口 $port 没有运行本目录启动的服务器。"
  exit 0
fi
kill -TERM "$pid"
print "已通知端口 $port 的服务器停止。"
