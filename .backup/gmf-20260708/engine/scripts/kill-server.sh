#!/bin/bash
#
# Kill all processes for the server application
# Targets: port 4000, TypeScript watch, GraphQL codegen watch, nodemon, server app processes
#
# The server process name is read from the GMF config file.
# Override with: GMF_SERVER_NAME=myServer ./kill-server.sh
#

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
GMF_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
CONFIG_FILE="$GMF_ROOT/gql-mcp-fullstack-code-designer.config.json"

# Resolve server name from config or env
if [ -n "$GMF_SERVER_NAME" ]; then
    SERVER_NAME="$GMF_SERVER_NAME"
elif [ -f "$CONFIG_FILE" ]; then
    SERVER_NAME=$(node -e "const c=JSON.parse(require('fs').readFileSync('$CONFIG_FILE','utf8')); console.log(c.server?.processName || require('path').basename(c.server?.root || ''))" 2>/dev/null)
fi

if [ -z "$SERVER_NAME" ]; then
    echo "⚠️  No server name resolved. Set GMF_SERVER_NAME or configure server.processName in config."
    exit 1
fi

SERVER_PORT=4000

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  Killing Server Processes ($SERVER_NAME)"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

killed=0

# Kill port 4000 (GraphQL server)
pids=$(lsof -ti:$SERVER_PORT 2>/dev/null)
if [ -n "$pids" ]; then
    echo "$pids" | xargs kill -9 2>/dev/null
    echo "✅ Killed port $SERVER_PORT (GraphQL server)"
    killed=$((killed + 1))
fi

# Kill TypeScript watch processes
if pgrep -f "tsc.*watch.*$SERVER_NAME" >/dev/null 2>&1; then
    pkill -9 -f "tsc.*watch.*$SERVER_NAME" 2>/dev/null
    echo "✅ Killed TypeScript watch processes"
    killed=$((killed + 1))
fi

# Kill GraphQL codegen watch processes
if pgrep -f "graphql-codegen.*watch.*$SERVER_NAME" >/dev/null 2>&1; then
    pkill -9 -f "graphql-codegen.*watch.*$SERVER_NAME" 2>/dev/null
    echo "✅ Killed GraphQL codegen watch processes"
    killed=$((killed + 1))
fi

# Kill nodemon processes
if pgrep -f "nodemon.*$SERVER_NAME" >/dev/null 2>&1; then
    pkill -9 -f "nodemon.*$SERVER_NAME" 2>/dev/null
    echo "✅ Killed nodemon processes"
    killed=$((killed + 1))
fi

# Kill server app processes
if pgrep -f "node.*$SERVER_NAME.*app.mjs" >/dev/null 2>&1; then
    pkill -9 -f "node.*$SERVER_NAME.*app.mjs" 2>/dev/null
    echo "✅ Killed server app processes"
    killed=$((killed + 1))
fi

echo ""
if [ $killed -eq 0 ]; then
    echo "ℹ️  No server processes were running"
else
    echo "🧹 Killed $killed process group(s)"
fi

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  Server Processes Killed ✅"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
