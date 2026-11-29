#!/bin/bash
# Double-clickable macOS launcher for ottoline.
#
# Opens a Terminal session running the ottoline console. By default it runs in
# the directory this file is launched from; pass a project path as the first
# argument when invoking from a terminal.
#
# For everyday use prefer the global bin: `npm link` (or `npm i -g`) in the
# package, then just run `ottoline` from any Otto project.

set -e

# Resolve the package root (parent of launcher/).
PKG_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENTRY="$PKG_DIR/dist/index.js"

if [ ! -f "$ENTRY" ]; then
  echo "ottoline is not built yet. Building..."
  (cd "$PKG_DIR" && npm install && npm run build)
fi

PROJECT_DIR="${1:-$PWD}"
exec node "$ENTRY" "$PROJECT_DIR"
