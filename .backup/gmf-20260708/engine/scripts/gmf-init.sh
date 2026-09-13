#!/bin/bash
# ============================================================================
# GMF (GraphQL Mobile Framework) - Project Initializer
# ============================================================================
#
# Bootstraps GMF into a new or existing Cursor project.
#
# Usage:
#   From the GMF extension directory:
#     bash scripts/gmf-init.sh /path/to/new-project
#
#   From the target project (GMF already copied to resources/):
#     bash resources/gql-mcp-fullstack-code-designer/scripts/gmf-init.sh .
#
#   Options:
#     --skip-npm        Skip npm install
#     --skip-config     Skip interactive config setup
#     --force           Overwrite existing GMF config files
#
# ============================================================================

set -e

# Parse arguments
TARGET_DIR=""
SKIP_NPM=false
SKIP_CONFIG=false
FORCE=false

for arg in "$@"; do
    case $arg in
        --skip-npm)    SKIP_NPM=true ;;
        --skip-config) SKIP_CONFIG=true ;;
        --force)       FORCE=true ;;
        *)             TARGET_DIR="$arg" ;;
    esac
done

if [ -z "$TARGET_DIR" ]; then
    echo "Usage: gmf-init.sh <target-project-directory> [--skip-npm] [--skip-config] [--force]"
    exit 1
fi

TARGET_DIR=$(cd "$TARGET_DIR" 2>/dev/null && pwd || echo "$TARGET_DIR")

# Determine where GMF source lives
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
GMF_SOURCE="$(cd "$SCRIPT_DIR/.." && pwd)"

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  GMF Project Initializer"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "  Source:  $GMF_SOURCE"
echo "  Target:  $TARGET_DIR"
echo ""

# ============================================================================
# Step 1: Ensure target directory exists
# ============================================================================

if [ ! -d "$TARGET_DIR" ]; then
    echo "📁 Creating target directory..."
    mkdir -p "$TARGET_DIR"
fi

# ============================================================================
# Step 2: Copy GMF extension (if not already present)
# ============================================================================

GMF_TARGET="$TARGET_DIR/resources/gql-mcp-fullstack-code-designer"

if [ -d "$GMF_TARGET" ] && [ "$FORCE" = false ]; then
    echo "✅ GMF extension already present at resources/gql-mcp-fullstack-code-designer/"
else
    echo "📦 Copying GMF extension..."
    mkdir -p "$TARGET_DIR/resources"
    
    # Use rsync to copy, excluding node_modules and config (not template)
    rsync -a --exclude='node_modules' --exclude='gql-mcp-fullstack-code-designer.config.json' \
        "$GMF_SOURCE/" "$GMF_TARGET/"
    
    echo "  ✅ Copied GMF extension"
fi

# ============================================================================
# Step 3: Install npm dependencies
# ============================================================================

if [ "$SKIP_NPM" = false ]; then
    echo "📦 Installing GMF dependencies..."
    cd "$GMF_TARGET" && npm install --silent 2>/dev/null
    cd "$TARGET_DIR"
    echo "  ✅ Dependencies installed"
else
    echo "⏭️  Skipping npm install (--skip-npm)"
fi

# ============================================================================
# Step 4: Create .cursor/mcp.json
# ============================================================================

MCP_FILE="$TARGET_DIR/.cursor/mcp.json"

if [ -f "$MCP_FILE" ] && [ "$FORCE" = false ]; then
    echo "✅ .cursor/mcp.json already exists (use --force to overwrite)"
else
    echo "⚙️  Creating .cursor/mcp.json..."
    mkdir -p "$TARGET_DIR/.cursor"
    cat > "$MCP_FILE" << 'MCPEOF'
{
  "mcpServers": {
    "gql-generator": {
      "command": "node",
      "args": ["resources/gql-mcp-fullstack-code-designer/src/index.js"],
      "env": {
        "FIGMA_API_TOKEN": "${FIGMA_API_TOKEN}"
      }
    },
    "gmf-hooks": {
      "command": "node",
      "args": ["resources/gql-mcp-fullstack-code-designer/scripts/gmf-hook-context-injector.js"],
      "env": {
        "PROJECT_ROOT": "."
      }
    }
  }
}
MCPEOF
    echo "  ✅ Created .cursor/mcp.json"
fi

# ============================================================================
# Step 5: Create .cursor/hooks.json
# ============================================================================

HOOKS_FILE="$TARGET_DIR/.cursor/hooks.json"

if [ -f "$HOOKS_FILE" ] && [ "$FORCE" = false ]; then
    echo "✅ .cursor/hooks.json already exists"
else
    echo "⚙️  Creating .cursor/hooks.json..."
    cat > "$HOOKS_FILE" << 'HOOKSEOF'
{
  "version": "1.0",
  "description": "GMF Command Hook Configuration - Auto-injects context from GMF_CONTEXT_INDEX.md",
  "hooks": {
    "command-submit": {
      "enabled": true,
      "pattern": "^/gmf-.*",
      "handler": "gmf-context-injector",
      "description": "Intercepts /gmf-* commands and injects relevant documentation context"
    }
  },
  "handlers": {
    "gmf-context-injector": {
      "type": "script",
      "script": "resources/gql-mcp-fullstack-code-designer/scripts/gmf-hook-context-injector.js",
      "env": {
        "GMF_COMMANDS_JSON": "resources/gql-mcp-fullstack-code-designer/docs/GMF_COMMANDS.json",
        "GMF_CONTEXT_INDEX": "resources/gql-mcp-fullstack-code-designer/docs/GMF_CONTEXT_INDEX.md",
        "PROJECT_ROOT": "."
      }
    }
  },
  "contextInjection": {
    "enabled": true,
    "strategy": "prepend",
    "priority": [
      "CRITICAL",
      "HIGH"
    ],
    "maxContextSize": "200000",
    "cacheEnabled": true,
    "cacheTTL": 3600
  }
}
HOOKSEOF
    echo "  ✅ Created .cursor/hooks.json"
fi

# ============================================================================
# Step 6: Set up Claude skill
# ============================================================================

SKILL_DIR="$TARGET_DIR/.claude/skills/gmf"

if [ -d "$SKILL_DIR" ] && [ "$FORCE" = false ]; then
    echo "✅ .claude/skills/gmf/ already exists"
else
    echo "📝 Setting up Claude skill..."
    mkdir -p "$SKILL_DIR"
    cp "$GMF_TARGET/../../.claude/skills/gmf/SKILL.md" "$SKILL_DIR/" 2>/dev/null || \
        cp "$GMF_SOURCE/../../.claude/skills/gmf/SKILL.md" "$SKILL_DIR/" 2>/dev/null || \
        echo "  ⚠️  Could not find SKILL.md to copy"
    cp "$GMF_TARGET/../../.claude/skills/gmf/README.md" "$SKILL_DIR/" 2>/dev/null || \
        cp "$GMF_SOURCE/../../.claude/skills/gmf/README.md" "$SKILL_DIR/" 2>/dev/null || \
        echo "  ⚠️  Could not find skill README.md to copy"
    echo "  ✅ Claude skill files copied"
fi

# ============================================================================
# Step 7: Sync commands to .cursor/commands/
# ============================================================================

echo "🔄 Syncing GMF commands..."
cd "$TARGET_DIR"
bash "$GMF_TARGET/scripts/sync-commands.sh" 2>/dev/null || {
    echo "  ⚠️  Sync script encountered an issue. Falling back to manual copy..."
    mkdir -p "$TARGET_DIR/.cursor/commands"
    cp "$GMF_TARGET/commands"/gmf*.md "$TARGET_DIR/.cursor/commands/" 2>/dev/null
    echo "  ✅ Commands copied manually"
}

# ============================================================================
# Step 8: Create project config (interactive or template)
# ============================================================================

CONFIG_FILE="$GMF_TARGET/gql-mcp-fullstack-code-designer.config.json"

if [ -f "$CONFIG_FILE" ] && [ "$FORCE" = false ]; then
    echo "✅ GMF config already exists"
elif [ "$SKIP_CONFIG" = true ]; then
    echo "⏭️  Skipping config setup (--skip-config)"
    echo "  📄 Copy the template to create your config:"
    echo "     cp $GMF_TARGET/gql-mcp-fullstack-code-designer.config.template.json \\"
    echo "        $CONFIG_FILE"
else
    echo ""
    echo "📋 Project Configuration"
    echo "─────────────────────────"
    echo ""
    
    read -p "  Project name: " PROJECT_NAME
    PROJECT_NAME=${PROJECT_NAME:-"my-gmf-app"}
    
    read -p "  Server directory (relative to project root, e.g. server/myAPI): " SERVER_ROOT
    SERVER_ROOT=${SERVER_ROOT:-"server/api"}
    
    SERVER_PROCESS_NAME=$(basename "$SERVER_ROOT")
    
    read -p "  Client directory (relative to project root, e.g. client/myApp): " CLIENT_ROOT
    CLIENT_ROOT=${CLIENT_ROOT:-"client/app"}
    
    read -p "  Database name [${PROJECT_NAME}_dev]: " DB_NAME
    DB_NAME=${DB_NAME:-"${PROJECT_NAME}_dev"}
    
    cat > "$CONFIG_FILE" << CFGEOF
{
  "projectName": "$PROJECT_NAME",
  "server": {
    "root": "$SERVER_ROOT",
    "graphqlModules": "src/graphql",
    "migrations": "database/migrations",
    "models": "src/models",
    "typeDefs": "src/graphql/typeDefs.mts",
    "resolvers": "src/graphql/resolvers.mts",
    "processName": "$SERVER_PROCESS_NAME"
  },
  "client": {
    "root": "$CLIENT_ROOT",
    "apiFolder": "src/API",
    "components": "src/views",
    "generated": "src/generated"
  },
  "database": {
    "name": "$DB_NAME",
    "user": "$(whoami)",
    "adapter": "postgres-app"
  },
  "figma": {
    "apiToken": "\${FIGMA_API_TOKEN}",
    "defaultFileKey": ""
  },
  "patterns": {
    "serverGraphql": "src/graphql",
    "clientViews": "src/views",
    "analyzeOnStart": true
  }
}
CFGEOF
    echo ""
    echo "  ✅ Created config: $CONFIG_FILE"
fi

# ============================================================================
# Step 9: Scaffold application directories with boilerplate
# ============================================================================

BOILERPLATE_DIR="$GMF_TARGET/templates/boilerplate"

# Only scaffold if we have the project name from config step
if [ -n "$PROJECT_NAME" ] && [ -n "$SERVER_ROOT" ] && [ -n "$CLIENT_ROOT" ]; then

    echo "📂 Scaffolding application directories..."

    # --- Server ---
    SERVER_DIR="$TARGET_DIR/$SERVER_ROOT"
    if [ ! -d "$SERVER_DIR" ]; then
        mkdir -p "$SERVER_DIR/src/graphql" "$SERVER_DIR/database/migrations" "$SERVER_DIR/src/models"
        if [ -f "$BOILERPLATE_DIR/server.package.json" ]; then
            sed "s/{{PROJECT_NAME}}/$PROJECT_NAME/g" "$BOILERPLATE_DIR/server.package.json" > "$SERVER_DIR/package.json"
        fi
        echo "  ✅ Server: $SERVER_ROOT/"
    else
        echo "  ℹ️  Server directory already exists: $SERVER_ROOT/"
    fi

    # --- Client ---
    CLIENT_DIR="$TARGET_DIR/$CLIENT_ROOT"
    if [ ! -d "$CLIENT_DIR" ]; then
        mkdir -p "$CLIENT_DIR/src/views" "$CLIENT_DIR/src/API" "$CLIENT_DIR/src/generated" "$CLIENT_DIR/src/navigation"
        if [ -f "$BOILERPLATE_DIR/client.package.json" ]; then
            sed "s/{{PROJECT_NAME}}/$PROJECT_NAME/g" "$BOILERPLATE_DIR/client.package.json" > "$CLIENT_DIR/package.json"
        fi
        echo "  ✅ Client: $CLIENT_ROOT/"
    else
        echo "  ℹ️  Client directory already exists: $CLIENT_ROOT/"
    fi

    # --- WebApp (first one) ---
    WEBAPP_DIR="$TARGET_DIR/webApps/admin"
    if [ ! -d "$WEBAPP_DIR" ]; then
        mkdir -p "$WEBAPP_DIR/src"
        if [ -f "$BOILERPLATE_DIR/webapp.package.json" ]; then
            sed "s/{{PROJECT_NAME}}/$PROJECT_NAME/g" "$BOILERPLATE_DIR/webapp.package.json" > "$WEBAPP_DIR/package.json"
        fi
        echo "  ✅ WebApp: webApps/admin/"
    else
        echo "  ℹ️  WebApp directory already exists: webApps/admin/"
    fi

    # --- Optional add-ons ---
    echo ""
    echo "📦 Optional Add-ons"
    echo "─────────────────────"
    echo ""
    read -p "  Add AWS Cognito auth packages? (Y/n): " ADD_COGNITO
    ADD_COGNITO=${ADD_COGNITO:-"Y"}

    if [[ "$ADD_COGNITO" =~ ^[Yy] ]]; then
        OPTIONAL_FILE="$BOILERPLATE_DIR/optional-packages.json"
        if [ -f "$OPTIONAL_FILE" ]; then
            # Merge Cognito packages into client package.json
            if [ -f "$CLIENT_DIR/package.json" ]; then
                node -e "
const fs = require('fs');
const opt = JSON.parse(fs.readFileSync('$OPTIONAL_FILE', 'utf8'));
const cognito = opt['auth-cognito'];

function mergeInto(pkgPath, appType) {
    if (!fs.existsSync(pkgPath)) return;
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    const addon = cognito[appType];
    if (!addon) return;
    if (addon.dependencies) Object.assign(pkg.dependencies, addon.dependencies);
    if (addon.devDependencies) Object.assign(pkg.devDependencies, addon.devDependencies);
    fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n');
}

mergeInto('$CLIENT_DIR/package.json', 'client');
mergeInto('$SERVER_DIR/package.json', 'server');
mergeInto('$WEBAPP_DIR/package.json', 'webapp');
console.log('  ✅ Added AWS Cognito packages to client, server, and webApp');
" 2>/dev/null || echo "  ⚠️  Could not merge Cognito packages (node required)"
            fi
        fi
    else
        echo "  ⏭️  Skipping Cognito packages"
    fi

    echo ""

    # --- Copy docs reference ---
    if [ -f "$BOILERPLATE_DIR/PACKAGE_ANALYSIS.md" ]; then
        mkdir -p "$TARGET_DIR/resources/docs"
        cp "$BOILERPLATE_DIR/PACKAGE_ANALYSIS.md" "$TARGET_DIR/resources/docs/PACKAGE_ANALYSIS.md"
        echo "  📄 Copied package analysis reference to resources/docs/"
    fi

else
    echo "⏭️  Skipping app scaffolding (no config created)"
    echo "  Run gmf-init.sh again without --skip-config to scaffold app directories."
fi

# ============================================================================
# Summary
# ============================================================================

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  ✅ GMF Initialization Complete!"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "  Project: $TARGET_DIR"
echo ""
echo "  What was set up:"
echo "    ✅ resources/gql-mcp-fullstack-code-designer/  (GMF engine)"
echo "    ✅ .cursor/mcp.json                            (MCP server config)"
echo "    ✅ .cursor/hooks.json                          (command hooks)"
echo "    ✅ .cursor/commands/                            (slash commands)"
echo "    ✅ .claude/skills/gmf/                          (AI skill)"
if [ -n "$SERVER_ROOT" ]; then
echo "    ✅ $SERVER_ROOT/                               (server boilerplate)"
echo "    ✅ $CLIENT_ROOT/                               (client boilerplate)"
echo "    ✅ webApps/admin/                               (webApp boilerplate)"
fi
echo ""
echo "  Next steps:"
echo "    1. Open the project in Cursor"
echo "    2. Restart Cursor to load the MCP server"
if [ -n "$SERVER_ROOT" ]; then
echo "    3. cd $SERVER_ROOT && npm install"
echo "    4. cd $CLIENT_ROOT && npm install"
echo "    5. cd webApps/admin && npm install"
echo "    6. Try: /gmf-context  (to verify commands work)"
echo "    7. Try: /gmf-plan     (to plan your first feature)"
else
echo "    3. Try: /gmf-context  (to verify commands work)"
echo "    4. Try: /gmf-plan     (to plan your first feature)"
fi
echo ""
echo "  Package reference: resources/docs/PACKAGE_ANALYSIS.md"
echo "  Optional add-ons:  resources/gql-mcp-fullstack-code-designer/templates/boilerplate/optional-packages.json"
echo ""
