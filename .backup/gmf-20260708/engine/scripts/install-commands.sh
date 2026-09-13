#!/bin/bash
# GMF Commands Installer
# Copies GMF command definitions to a project's .cursor/commands/ folder
#
# For full synchronization (Cursor + Claude + docs), use sync-commands.sh instead.
#
# Usage:
#   ./install-commands.sh                    # Install to current project
#   ./install-commands.sh /path/to/project   # Install to specified project
#   ./install-commands.sh --symlink          # Create symlinks instead of copies (dev mode)
#   ./install-commands.sh --full             # Full sync (same as sync-commands.sh)

set -e

# Get script directory (where GMF extension lives)
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
GMF_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
COMMANDS_SOURCE="$GMF_ROOT/commands"

# Parse arguments
TARGET_PROJECT=""
USE_SYMLINKS=false
FULL_SYNC=false

for arg in "$@"; do
    case $arg in
        --symlink)
            USE_SYMLINKS=true
            ;;
        --full)
            FULL_SYNC=true
            ;;
        *)
            TARGET_PROJECT="$arg"
            ;;
    esac
done

# If full sync requested, delegate to sync-commands.sh
if [ "$FULL_SYNC" = true ]; then
    echo "Running full synchronization..."
    if [ "$USE_SYMLINKS" = true ]; then
        exec "$SCRIPT_DIR/sync-commands.sh" --symlink
    else
        exec "$SCRIPT_DIR/sync-commands.sh"
    fi
fi

# Default to current working directory if no project specified
if [ -z "$TARGET_PROJECT" ]; then
    TARGET_PROJECT="$(pwd)"
fi

# Resolve to absolute path
TARGET_PROJECT="$(cd "$TARGET_PROJECT" && pwd)"
COMMANDS_TARGET="$TARGET_PROJECT/.cursor/commands"

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  GMF Commands Installer"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "  Source: $COMMANDS_SOURCE"
echo "  Target: $COMMANDS_TARGET"
echo "  Mode:   $([ "$USE_SYMLINKS" = true ] && echo 'Symlinks' || echo 'Copy')"
echo ""
echo "  💡 Tip: Use --full for complete sync (Cursor + Claude + docs)"
echo ""

# Verify source exists
if [ ! -d "$COMMANDS_SOURCE" ]; then
    echo "❌ Error: Commands source not found at $COMMANDS_SOURCE"
    exit 1
fi

# Create target directory if it doesn't exist
mkdir -p "$COMMANDS_TARGET"

# Count commands
COMMAND_COUNT=$(ls "$COMMANDS_SOURCE"/gmf*.md 2>/dev/null | wc -l | tr -d ' ')
echo "📋 Installing $COMMAND_COUNT GMF commands..."
echo ""

# Install commands
INSTALLED=0
for cmd in "$COMMANDS_SOURCE"/gmf*.md; do
    if [ -f "$cmd" ]; then
        filename=$(basename "$cmd")
        target="$COMMANDS_TARGET/$filename"
        
        # Remove existing file/symlink
        rm -f "$target"
        
        if [ "$USE_SYMLINKS" = true ]; then
            # Create relative symlink
            # Calculate relative path from target to source
            rel_path=$(python3 -c "import os.path; print(os.path.relpath('$cmd', '$COMMANDS_TARGET'))")
            ln -s "$rel_path" "$target"
            echo "  🔗 $filename (symlink)"
        else
            # Copy file
            cp "$cmd" "$target"
            echo "  📄 $filename"
        fi
        INSTALLED=$((INSTALLED + 1))
    fi
done

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  ✅ Installed $INSTALLED GMF commands"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "  Commands are now available in Cursor."
echo "  Type /gmf- in chat to see available commands."
echo ""
