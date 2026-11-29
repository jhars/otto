#!/bin/bash
#
# Kill all processes running on webapp ports (3000 and below)
# Usage: ./kill-webapp-ports.sh [max-port]
#

MAX_PORT=${1:-3000}
MIN_PORT=$((MAX_PORT - 10))  # Kill up to 10 webapp ports

echo "🧹 Killing processes on webapp ports ($MAX_PORT down to $MIN_PORT)..."

for port in $(seq $MAX_PORT -1 $MIN_PORT); do
  pid=$(lsof -ti:$port 2>/dev/null)
  if [ -n "$pid" ]; then
    echo "✅ Killed process on port $port (PID: $pid)"
    kill -9 $pid 2>/dev/null
  fi
done

# Kill any Expo/Metro processes for webapps
pkill -9 -f 'expo start.*webApps' 2>/dev/null && echo "✅ Killed Expo processes for webApps" || true

echo "✅ Webapp ports cleaned up!"
