#!/bin/bash
# ─── Terminal SDK: Sync Client to App ────────────────────────────────────
#
# Usage:
#   bash patterns/otto-gmf/tools/terminal-sdk/scripts/sync-to-app.sh <app-path>
#
# Examples:
#   bash patterns/otto-gmf/tools/terminal-sdk/scripts/sync-to-app.sh webApps/todo-admin
#   bash patterns/otto-gmf/tools/terminal-sdk/scripts/sync-to-app.sh client
#
# This copies the client SDK files into <app-path>/src/_sdk/terminal/
# and checks for required dependencies in the target app's package.json.
# ──────────────────────────────────────────────────────────────────────────

set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
SDK_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
PATTERN_ROOT="$(cd "$SDK_ROOT/../.." && pwd)"
eval "$(node "$PATTERN_ROOT/scripts/resolve-roles.mjs" --shell)"
CLIENT_SRC="$SDK_ROOT/client"

if [ -z "$1" ]; then
  echo "Usage: $0 <app-path>"
  echo "  e.g.: $0 webApps/todo-admin"
  exit 1
fi

APP_PATH="$PROJECT_ROOT/$1"

if [ ! -d "$APP_PATH" ]; then
  echo "Error: App directory not found: $APP_PATH"
  exit 1
fi

TARGET_DIR="$APP_PATH/src/_sdk/terminal"
VERSION=$(date +%Y%m%d.%H%M%S)

echo ""
echo "Terminal SDK Sync"
echo "─────────────────────────────────────────────"
echo "  Source:  $CLIENT_SRC"
echo "  Target:  $TARGET_DIR"
echo "  Version: $VERSION"
echo ""

# Create target directory
mkdir -p "$TARGET_DIR"

# Copy all client SDK files
cp "$CLIENT_SRC"/protocol.ts "$TARGET_DIR/"
cp "$CLIENT_SRC"/types.ts "$TARGET_DIR/"
cp "$CLIENT_SRC"/TerminalClient.ts "$TARGET_DIR/"
cp "$CLIENT_SRC"/useTerminal.ts "$TARGET_DIR/"
cp "$CLIENT_SRC"/TerminalView.web.tsx "$TARGET_DIR/"
cp "$CLIENT_SRC"/TerminalToolbar.tsx "$TARGET_DIR/"
cp "$CLIENT_SRC"/index.ts "$TARGET_DIR/"

# Write version marker
echo "$VERSION" > "$TARGET_DIR/.sdk-version"

echo "  Copied $(ls "$TARGET_DIR"/*.ts "$TARGET_DIR"/*.tsx 2>/dev/null | wc -l | tr -d ' ') files"
echo ""

# Check for required dependencies
PKG_JSON="$APP_PATH/package.json"
MISSING_DEPS=()

if [ -f "$PKG_JSON" ]; then
  check_dep() {
    if ! grep -q "\"$1\"" "$PKG_JSON"; then
      MISSING_DEPS+=("$1")
    fi
  }

  check_dep "@xterm/xterm"
  check_dep "@xterm/addon-fit"

  if [ ${#MISSING_DEPS[@]} -gt 0 ]; then
    echo "  Missing dependencies in $1/package.json:"
    echo ""
    echo "    cd $1 && npm install ${MISSING_DEPS[*]}"
    echo ""
  else
    echo "  All required dependencies present."
  fi
else
  echo "  Warning: No package.json found at $PKG_JSON"
fi

echo ""
echo "  Done. Import from: '../_sdk/terminal' (or adjust path)"
echo "─────────────────────────────────────────────"
echo ""
