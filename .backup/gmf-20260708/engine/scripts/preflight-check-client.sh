#!/bin/bash
# Preflight Check - Client Only
# Kills Metro/Expo, closes simulators, reports database status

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
echo "  Client Preflight Check Results"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# ============================================================================
# Client Process Status
# ============================================================================

echo "🔍 Client Process Status:"

# Metro bundler ports
kill_port 8081 "Metro bundler" || echo "  ℹ️  Port 8081 clear"
kill_port 8080 "Metro fallback" || true
kill_port 8082 "Metro fallback" || true
kill_port 8083 "Metro fallback" || true

# Storybook
kill_port 7007 "Storybook WebSocket" || echo "  ℹ️  Port 7007 clear"

# Pattern-based processes
kill_pattern 'expo start' "Expo processes" || echo "  ℹ️  No Expo processes"
kill_pattern 'react-native.*metro' "Metro processes" || echo "  ℹ️  No Metro processes"

echo ""

# ============================================================================
# iOS Simulators
# ============================================================================

echo "📱 iOS Simulators:"

booted=$(xcrun simctl list devices 2>/dev/null | grep -c "Booted" | tr -d ' \n' || echo "0")

if [ "$booted" -gt 0 ]; then
    xcrun simctl shutdown all 2>/dev/null
    echo "  ✅ Closed $booted iOS simulator(s)"
else
    echo "  ℹ️  No iOS simulators running"
fi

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

echo "  ℹ️  Client preflight does not modify database"

echo ""

# ============================================================================
# Storybook Toggle Status
# ============================================================================

echo "📚 Storybook Toggle:"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
GMF_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
CONFIG_FILE="$GMF_ROOT/gql-mcp-fullstack-code-designer.config.json"

if [ -f "$CONFIG_FILE" ]; then
    CLIENT_ROOT=$(node -e "const c=JSON.parse(require('fs').readFileSync('$CONFIG_FILE','utf8')); const p=require('path'); console.log(p.resolve('$GMF_ROOT', c.client?.root || ''))" 2>/dev/null)
else
    CLIENT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)/client"
fi

TOGGLE_FILE="$CLIENT_ROOT/.storybook/toggle.ts"
if [ -f "$TOGGLE_FILE" ]; then
    STORYBOOK_VALUE=$(grep -o 'LOAD_STORYBOOK = \(true\|false\)' "$TOGGLE_FILE" | awk '{print $3}')
    if [ "$STORYBOOK_VALUE" = "true" ]; then
        echo "  LOAD_STORYBOOK = true (Storybook mode)"
    else
        echo "  LOAD_STORYBOOK = false (Normal app mode)"
    fi
else
    echo "  ⚠️  toggle.ts not found"
fi

echo ""

# ============================================================================
# Footer
# ============================================================================

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  Client Preflight Complete ✅"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
