#!/bin/bash
# GMF Command Synchronization Script
# Syncs commands from the GMF extension to Cursor and Claude formats
#
# Usage:
#   ./sync-commands.sh                    # Full sync (commands + docs)
#   ./sync-commands.sh --commands-only    # Only sync command files
#   ./sync-commands.sh --docs-only        # Only regenerate documentation
#   ./sync-commands.sh --check            # Check what would be synced (dry run)
#   ./sync-commands.sh --symlink          # Use symlinks for commands (dev mode)

set -e

# Get script directory (where GMF extension lives)
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
GMF_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
PROJECT_ROOT="$(cd "$GMF_ROOT/../.." && pwd)"

# Paths
COMMANDS_SOURCE="$GMF_ROOT/commands"
REGISTRY_FILE="$GMF_ROOT/docs/COMMAND_REGISTRY.json"
CURSOR_COMMANDS="$PROJECT_ROOT/.cursor/commands"
CLAUDE_SKILL="$PROJECT_ROOT/.claude/skills/gmf"
LEGACY_COMMANDS_JSON="$GMF_ROOT/docs/GMF_COMMANDS.json"

# Parse arguments
SYNC_COMMANDS=true
SYNC_DOCS=true
DRY_RUN=false
USE_SYMLINKS=false

for arg in "$@"; do
    case $arg in
        --commands-only)
            SYNC_DOCS=false
            ;;
        --docs-only)
            SYNC_COMMANDS=false
            ;;
        --check)
            DRY_RUN=true
            ;;
        --symlink)
            USE_SYMLINKS=true
            ;;
        *)
            ;;
    esac
done

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  GMF Command Synchronization"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "  Registry: $REGISTRY_FILE"
echo "  Source:   $COMMANDS_SOURCE"
echo "  Cursor:   $CURSOR_COMMANDS"
echo "  Claude:   $CLAUDE_SKILL"
echo "  Mode:     $([ "$DRY_RUN" = true ] && echo 'Dry Run' || echo 'Live')"
echo ""

# Verify registry exists
if [ ! -f "$REGISTRY_FILE" ]; then
    echo "❌ Error: Registry not found at $REGISTRY_FILE"
    exit 1
fi

# Verify source exists
if [ ! -d "$COMMANDS_SOURCE" ]; then
    echo "❌ Error: Commands source not found at $COMMANDS_SOURCE"
    exit 1
fi

#############################################
# SYNC COMMAND FILES
#############################################

if [ "$SYNC_COMMANDS" = true ]; then
    echo "📋 Syncing command files to Cursor..."
    echo ""

    # Create target directory if it doesn't exist
    if [ "$DRY_RUN" = false ]; then
        mkdir -p "$CURSOR_COMMANDS"
    fi

    # Count commands
    COMMAND_COUNT=$(ls "$COMMANDS_SOURCE"/gmf*.md 2>/dev/null | wc -l | tr -d ' ')
    
    if [ "$DRY_RUN" = true ]; then
        echo "  Would sync $COMMAND_COUNT commands:"
        for cmd in "$COMMANDS_SOURCE"/gmf*.md; do
            if [ -f "$cmd" ]; then
                filename=$(basename "$cmd")
                echo "    - $filename"
            fi
        done
    else
        INSTALLED=0
        for cmd in "$COMMANDS_SOURCE"/gmf*.md; do
            if [ -f "$cmd" ]; then
                filename=$(basename "$cmd")
                target="$CURSOR_COMMANDS/$filename"
                
                # Remove existing file/symlink
                rm -f "$target"
                
                if [ "$USE_SYMLINKS" = true ]; then
                    # Create relative symlink
                    rel_path=$(python3 -c "import os.path; print(os.path.relpath('$cmd', '$CURSOR_COMMANDS'))")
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
        echo "  ✓ Synced $INSTALLED command files to Cursor"
    fi
    echo ""
fi

#############################################
# GENERATE CLAUDE COMMAND-DOCS.MD
#############################################

if [ "$SYNC_DOCS" = true ]; then
    echo "📚 Generating Claude command documentation..."
    echo ""

    COMMAND_DOCS_FILE="$CLAUDE_SKILL/command-docs.md"

    if [ "$DRY_RUN" = true ]; then
        echo "  Would regenerate: $COMMAND_DOCS_FILE"
    else
        # Create directory if needed
        mkdir -p "$CLAUDE_SKILL"

        # Generate the command-docs.md file using Node.js
        node -e "
const fs = require('fs');
const path = require('path');

const registry = JSON.parse(fs.readFileSync('$REGISTRY_FILE', 'utf8'));
const categories = registry.categories;
const commands = registry.commands;

// Group commands by category
const byCategory = {};
for (const cmd of commands) {
    if (!byCategory[cmd.category]) byCategory[cmd.category] = [];
    byCategory[cmd.category].push(cmd);
}

let output = '# GMF Command Documentation Mapping\n\n';
output += 'This document shows exactly which documentation files are automatically loaded for each \`/gmf-*\` command.\n\n';
output += '## Command Reference Table\n\n';
output += '| Command | Category | Memory ID | Docs Loaded | Priority |\n';
output += '|---------|----------|-----------|-------------|----------|\n';

for (const cmd of commands) {
    const criticalCount = (cmd.docs?.critical || []).length;
    const highCount = (cmd.docs?.high || []).length;
    const docsLoaded = \`\${criticalCount} CRITICAL + \${highCount} HIGH\`;
    const priority = criticalCount > 0 ? 'CRITICAL→HIGH' : (highCount > 0 ? 'HIGH' : '—');
    const memId = cmd.memoryId || '—';
    const catName = categories[cmd.category]?.name || cmd.category;
    output += \`| \\\`\${cmd.name}\\\` | \${catName} | \${memId} | \${docsLoaded} | \${priority} |\n\`;
}

output += '\n---\n\n## Detailed Mapping\n\n';

for (const [catKey, catInfo] of Object.entries(categories)) {
    const catCommands = byCategory[catKey] || [];
    if (catCommands.length === 0) continue;

    output += \`### \${catInfo.icon} \${catInfo.name}\n\n\`;

    for (const cmd of catCommands) {
        output += \`#### \\\`\${cmd.name}\\\`\n\`;
        output += \`**Purpose:** \${cmd.description}\n\n\`;
        
        if (cmd.memoryId) {
            output += \`**Memory ID:** \${cmd.memoryId}\n\n\`;
        }

        const criticalDocs = cmd.docs?.critical || [];
        const highDocs = cmd.docs?.high || [];

        if (criticalDocs.length > 0) {
            output += '**CRITICAL Docs:**\n';
            for (const doc of criticalDocs) {
                output += \`- \${doc}\n\`;
            }
            output += '\n';
        }

        if (highDocs.length > 0) {
            output += '**HIGH Docs:**\n';
            for (const doc of highDocs) {
                output += \`- \${doc}\n\`;
            }
            output += '\n';
        }

        if (cmd.note) {
            output += \`**Note:** \${cmd.note}\n\n\`;
        }

        output += '---\n\n';
    }
}

output += '## Context Loading Strategy\n\n';
output += 'The system loads documentation in this order:\n\n';
output += '1. **CRITICAL docs first** - Most relevant and foundational information\n';
output += '2. **HIGH docs second** - Supporting context and best practices\n';
output += '3. **Caching** - Loaded docs are cached for 1 hour to reduce overhead\n';
output += '4. **Memory injection** - Associated Claude memories are loaded based on \`memoryId\`\n\n';

output += '## Documentation Locations\n\n';
output += '| Category | Path |\n';
output += '|----------|------|\n';
output += '| GMF Framework | \`resources/gql-mcp-fullstack-code-designer/docs/\` |\n';
output += '| Application Guides | \`resources/docs/\` |\n';
output += '| Server | \`<server-root>/README.md\` |\n';
output += '| Client | \`<client-root>/README.md\` |\n';
output += '| WebApps | \`webApps/{app-name}/README.md\` |\n';
output += '| UI/Design | \`UIDesign/docs/\` |\n\n';

output += '## Testing Context Loading\n\n';
output += 'To verify what docs are loaded for any command, run:\n\n';
output += '\`\`\`bash\n';
output += 'bash resources/gql-mcp-fullstack-code-designer/scripts/gmf-hook.sh \"/gmf-fullstack\"\n';
output += '\`\`\`\n\n';
output += 'This will show you exactly which documentation files would be injected into context.\n\n';

output += '## Notes\n\n';
output += '- Commands with \`memoryId\` have Claude memories that provide additional context beyond documentation\n';
output += '- Some commands reference docs that may be in multiple locations (system searches automatically)\n';
output += '- The caching system prevents redundant file reads for frequently used commands\n';
output += '- All \`isUtilityCommand\` entries are handled specially and may have different context loading strategies\n';

fs.writeFileSync('$COMMAND_DOCS_FILE', output);
console.log('  ✓ Generated command-docs.md');
"
    fi
    echo ""
fi

#############################################
# UPDATE LEGACY GMF_COMMANDS.JSON
#############################################

if [ "$SYNC_DOCS" = true ]; then
    echo "📝 Updating legacy GMF_COMMANDS.json..."
    echo ""

    if [ "$DRY_RUN" = true ]; then
        echo "  Would update: $LEGACY_COMMANDS_JSON"
    else
        # Generate legacy format from registry
        node -e "
const fs = require('fs');

const registry = JSON.parse(fs.readFileSync('$REGISTRY_FILE', 'utf8'));

const legacyFormat = {
    '_instructions': 'Edit the COMMAND_REGISTRY.json instead. This file is auto-generated for backward compatibility.',
    'commands': registry.commands.map(cmd => ({
        'currentName': cmd.name,
        'newName': null,
        'memoryId': cmd.memoryId || null,
        'description': cmd.description,
        ...(cmd.isUtilityCommand && { 'isUtilityCommand': true }),
        ...(cmd.dataRepository && { 'dataRepository': cmd.dataRepository })
    })),
    '_meta': {
        'indexFile': 'resources/docs/GMF_CONTEXT_INDEX.md',
        'rootMemoryId': registry._meta.rootMemoryId,
        'rootMemoryDescription': 'The master memory that triggers reading GMF_CONTEXT_INDEX.md for ANY /gmf-* command',
        'lastUpdated': new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
        'generatedFrom': 'COMMAND_REGISTRY.json'
    }
};

fs.writeFileSync('$LEGACY_COMMANDS_JSON', JSON.stringify(legacyFormat, null, 2));
console.log('  ✓ Updated GMF_COMMANDS.json');
"
    fi
    echo ""
fi

#############################################
# SUMMARY
#############################################

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
if [ "$DRY_RUN" = true ]; then
    echo "  Dry run complete. No changes made."
else
    echo "  ✅ Synchronization complete!"
fi
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "  Commands are now synchronized across:"
echo "    - Cursor:  .cursor/commands/"
echo "    - Claude:  .claude/skills/gmf/command-docs.md"
echo "    - GMF:     resources/gql-mcp-fullstack-code-designer/docs/GMF_COMMANDS.json"
echo ""
echo "  Source of truth: COMMAND_REGISTRY.json"
echo ""
