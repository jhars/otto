#!/bin/bash
# Preflight Check - Full
# Kills server + client processes, checks database, runs tests, analyzes snapshots

# Get script directory for relative paths
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
GMF_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
CONFIG_FILE="$GMF_ROOT/gql-mcp-fullstack-code-designer.config.json"
if [ -f "$CONFIG_FILE" ]; then
    SERVER_ROOT=$(node -e "const c=JSON.parse(require('fs').readFileSync('$CONFIG_FILE','utf8')); console.log(c.server?.root || 'server')" 2>/dev/null)
    CLIENT_ROOT=$(node -e "const c=JSON.parse(require('fs').readFileSync('$CONFIG_FILE','utf8')); console.log(c.client?.root || 'client')" 2>/dev/null)
    SERVER_NAME=$(node -e "const c=JSON.parse(require('fs').readFileSync('$CONFIG_FILE','utf8')); console.log(c.server?.processName || require('path').basename(c.server?.root || ''))" 2>/dev/null)
fi
SERVER_ROOT=${SERVER_ROOT:-"server"}
CLIENT_ROOT=${CLIENT_ROOT:-"client"}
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
echo "  Preflight Check Results"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# ============================================================================
# Process Status
# ============================================================================

echo "🔍 Process Status:"

# Server ports
kill_port 4000 "GraphQL server" || echo "  ℹ️  Port 4000 clear"
kill_port 3000 "server fallback" || true
kill_port 5000 "server fallback" || true
kill_port 8000 "server fallback" || true
kill_port 9000 "server fallback" || true

# Debugger ports
kill_port 9229 "Node.js debugger" || echo "  ℹ️  Port 9229 clear"
kill_port 9230 "debugger fallback" || true
kill_port 9231 "debugger fallback" || true

# Client ports
kill_port 8081 "Metro bundler" || echo "  ℹ️  Port 8081 clear"
kill_port 8080 "Metro fallback" || true
kill_port 8082 "Metro fallback" || true
kill_port 8083 "Metro fallback" || true
kill_port 7007 "Storybook" || echo "  ℹ️  Port 7007 clear"

# Pattern-based processes
# Kill npm run watch and tsc watch for server
kill_pattern "$SERVER_NAME.*tsc.*--watch" "TypeScript watch" || echo "  ℹ️  No TypeScript watch"
kill_pattern 'npm run watch' "npm watch" || echo "  ℹ️  No npm watch"
kill_pattern 'graphql-codegen.*watch' "codegen watch" || echo "  ℹ️  No codegen watch"
kill_pattern "nodemon.*$SERVER_NAME" "nodemon" || echo "  ℹ️  No nodemon"
kill_pattern "node.*$SERVER_NAME.*app.mjs" "server app" || echo "  ℹ️  No server app"
kill_pattern 'expo start' "Expo" || echo "  ℹ️  No Expo"
kill_pattern 'react-native.*metro' "Metro" || echo "  ℹ️  No Metro"

echo ""

# ============================================================================
# Database Status
# ============================================================================

echo "💾 Database Status:"

if [ -d "/Applications/Postgres.app" ]; then
    echo "  Adapter: postgres-app (menu bar elephant)"
fi

if pg_isready -h localhost -p 5432 >/dev/null 2>&1; then
    echo "  ✅ PostgreSQL running"
else
    echo "  ⚠️  PostgreSQL not running"
fi

echo ""

# ============================================================================
# Run Tests
# ============================================================================

echo "🧪 Test Results:"

# Server tests
echo "  Running server tests..."
cd "$PROJECT_ROOT/$SERVER_ROOT"
server_output=$(npm test 2>&1 || true)
server_summary=$(echo "$server_output" | grep -E "^Tests:" | tail -1)
if [ -n "$server_summary" ]; then
    echo "  Server: $server_summary"
else
    echo "  Server: (check output for details)"
fi

# Client tests (excluding snapshots)
echo "  Running client tests..."
cd "$PROJECT_ROOT/$CLIENT_ROOT"
client_output=$(npm test -- --testPathIgnorePatterns="snapshot" --passWithNoTests 2>&1 || true)
client_summary=$(echo "$client_output" | grep -E "^Tests:" | tail -1)
if [ -n "$client_summary" ]; then
    echo "  Client: $client_summary"
else
    echo "  Client: (check output for details)"
fi

echo ""

# ============================================================================
# Snapshot Analysis
# ============================================================================

echo "📸 Snapshot Analysis:"

cd "$PROJECT_ROOT"
changed=$(git diff --name-only HEAD 2>/dev/null | wc -l | tr -d ' ')
staged=$(git diff --name-only --cached 2>/dev/null | wc -l | tr -d ' ')
total=$((changed + staged))

echo "  ℹ️  $total files changed since last commit"

# Count snapshot tests
snapshot_count=$(find "$PROJECT_ROOT/$CLIENT_ROOT" -name "*.test.tsx" -o -name "*.test.ts" 2>/dev/null | xargs grep -l "toMatchSnapshot" 2>/dev/null | wc -l | tr -d ' ')
echo "  ℹ️  $snapshot_count snapshot test file(s) found"

echo ""

# ============================================================================
# Debugger Configuration
# ============================================================================

echo "🔧 Debugger Configuration:"

issues=0

if grep -q "brew services stop postgresql" "$PROJECT_ROOT/.vscode/launch.json" 2>/dev/null; then
    echo "  ⚠️  launch.json may stop PostgreSQL"
    issues=$((issues+1))
fi

if grep -v '^[[:space:]]*\/\/' "$PROJECT_ROOT/.vscode/tasks.json" 2>/dev/null | grep -q "brew services stop postgresql"; then
    echo "  ⚠️  tasks.json may stop PostgreSQL"
    issues=$((issues+1))
fi

if [ $issues -eq 0 ]; then
    echo "  ✅ No PSQL interference found"
fi

echo ""

# ============================================================================
# Footer
# ============================================================================

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  Preflight Complete ✅"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
