#!/bin/bash
# Preflight Check - Server Only
# Kills GraphQL/nodemon/tsc watch, reports database status

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
GMF_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
CONFIG_FILE="$GMF_ROOT/gql-mcp-fullstack-code-designer.config.json"
if [ -f "$CONFIG_FILE" ]; then
    SERVER_NAME=$(node -e "const c=JSON.parse(require('fs').readFileSync('$CONFIG_FILE','utf8')); console.log(c.server?.processName || require('path').basename(c.server?.root || ''))" 2>/dev/null)
fi
SERVER_NAME=${SERVER_NAME:-"server"}

# ============================================================================
# Helper Functions
# ============================================================================

kill_port() {
    local port=$1
    local desc=$2
    local pids=$(lsof -ti:$port 2>/dev/null)
    if [ -n "$pids" ]; then
        echo "$pids" | xargs kill -9 2>/dev/null
        echo "  ✅ Killed port $port ($desc)"
        return 0
    fi
    return 1
}

kill_pattern() {
    local pattern=$1
    local desc=$2
    if pgrep -f "$pattern" >/dev/null 2>&1; then
        pkill -9 -f "$pattern" 2>/dev/null
        echo "  ✅ Killed $desc"
        return 0
    fi
    return 1
}

# ============================================================================
# Header
# ============================================================================

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  Server Preflight Check Results"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# ============================================================================
# Server Process Status
# ============================================================================

echo "🔍 Server Process Status:"

# Server ports
kill_port 4000 "GraphQL server" || echo "  ℹ️  Port 4000 clear"
kill_port 3000 "server fallback" || true
kill_port 5000 "server fallback" || true
kill_port 8000 "server fallback" || true
kill_port 9000 "server fallback" || true

echo ""

# ============================================================================
# Debugger Ports
# ============================================================================

echo "🔧 Debugger Ports:"

kill_port 9229 "Node.js debugger" || echo "  ℹ️  Port 9229 clear"
kill_port 9230 "debugger fallback" || true
kill_port 9231 "debugger fallback" || true

echo ""

# ============================================================================
# Watch Processes
# ============================================================================

echo "⚙️  Watch Processes:"

# Kill npm run watch and tsc watch for server
kill_pattern "$SERVER_NAME.*tsc.*--watch" "TypeScript watch" || echo "  ℹ️  No TypeScript watch"
kill_pattern 'npm run watch' "npm watch" || echo "  ℹ️  No npm watch"
kill_pattern 'graphql-codegen.*watch' "codegen watch" || echo "  ℹ️  No codegen watch"
kill_pattern "nodemon.*$SERVER_NAME" "nodemon" || echo "  ℹ️  No nodemon"
kill_pattern "node.*$SERVER_NAME.*app.mjs" "server app" || echo "  ℹ️  No server app"

echo ""

# ============================================================================
# Database Status (informational only)
# ============================================================================

echo "💾 Database Status:"

if [ -d "/Applications/Postgres.app" ]; then
    echo "  Adapter: postgres-app (menu bar elephant)"
fi

if pg_isready -h localhost -p 5432 >/dev/null 2>&1; then
    echo "  Status: running ✅"
else
    echo "  Status: stopped ⚠️"
fi

echo "  ℹ️  Server preflight does not modify database"

echo ""

# ============================================================================
# Footer
# ============================================================================

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  Server Preflight Complete ✅"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
