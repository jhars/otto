#!/bin/bash
# install-otto-cli.sh — make the `otto` command available on your PATH.
#
# Tries `npm link` first (registers the bin from otto/package.json). If that
# fails (permissions, no global prefix on PATH, etc.), falls back to symlinking
# cli/otto.js into a writable PATH directory.
#
# Usage:
#   tools/install-otto-cli.sh            # auto: npm link, else symlink fallback
#   tools/install-otto-cli.sh --symlink  # force the symlink fallback
#   tools/install-otto-cli.sh --dir DIR  # symlink into a specific PATH dir

set -e
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
OTTO_HOME="$(cd "$SCRIPT_DIR/.." && pwd)"
CLI="$OTTO_HOME/cli/otto.js"
OTTOLINE_CLI="$OTTO_HOME/cli/ottoline-bin.js"

FORCE_SYMLINK=false
TARGET_DIR=""
while [ $# -gt 0 ]; do
  case "$1" in
    --symlink) FORCE_SYMLINK=true ;;
    --dir) TARGET_DIR="$2"; shift ;;
    *) echo "unknown arg: $1"; exit 1 ;;
  esac
  shift
done

chmod +x "$CLI" "$OTTOLINE_CLI" 2>/dev/null || true

link_symlink() {
  local dir="$1"
  if [ -z "$dir" ]; then
    # Pick the first writable, PATH-listed candidate.
    for cand in "$HOME/.local/bin" "/usr/local/bin" "$HOME/bin"; do
      case ":$PATH:" in *":$cand:"*) if mkdir -p "$cand" 2>/dev/null && [ -w "$cand" ]; then dir="$cand"; break; fi ;; esac
    done
  fi
  if [ -z "$dir" ]; then
    echo "❌ No writable PATH dir found. Re-run with: tools/install-otto-cli.sh --dir <dir-on-your-PATH>"
    echo "   (e.g. mkdir -p ~/.local/bin && add it to PATH, then re-run)"
    exit 1
  fi
  mkdir -p "$dir"
  ln -sf "$CLI" "$dir/otto"
  ln -sf "$OTTOLINE_CLI" "$dir/ottoline"
  chmod +x "$CLI" "$OTTOLINE_CLI"
  echo "  ✓ symlinked $dir/otto -> $CLI"
  echo "  ✓ symlinked $dir/ottoline -> $OTTOLINE_CLI"
  echo "✅ 'otto' and 'ottoline' are available (ensure $dir is on your PATH). Try: otto help  /  ottoline"
}

if [ "$FORCE_SYMLINK" = true ] || [ -n "$TARGET_DIR" ]; then
  link_symlink "$TARGET_DIR"
  exit 0
fi

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  installing the 'otto' command"
echo "  otto home: $OTTO_HOME"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

if command -v npm >/dev/null 2>&1 && ( cd "$OTTO_HOME" && npm link >/dev/null 2>&1 ); then
  echo "  ✓ npm link registered the 'otto' and 'ottoline' bins"
  if command -v otto >/dev/null 2>&1; then
    echo "✅ 'otto' is on your PATH. Try: otto help  (and 'ottoline' to launch the console)"
    exit 0
  fi
  echo "  ! npm link succeeded but 'otto' is not on PATH; falling back to a symlink"
fi

echo "  ! npm link unavailable/failed — using symlink fallback"
link_symlink "$TARGET_DIR"
