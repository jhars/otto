#!/bin/bash
#
# Add WebApp Debug Configuration to .vscode files
# Usage: ./add-webapp-debug-config.sh <app-name> <app-port> <app-display-name>
#

set -e

APP_NAME="$1"
APP_PORT="$2"
APP_DISPLAY_NAME="$3"

if [[ -z "$APP_NAME" ]] || [[ -z "$APP_PORT" ]] || [[ -z "$APP_DISPLAY_NAME" ]]; then
    echo "Usage: ./add-webapp-debug-config.sh <app-name> <app-port> <app-display-name>"
    exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck disable=SC1091
source "$SCRIPT_DIR/gmf-env.sh"
LAUNCH_JSON="$PROJECT_ROOT/.vscode/launch.json"
TASKS_JSON="$PROJECT_ROOT/.vscode/tasks.json"

echo "Adding debug configuration for $APP_NAME..."

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# Add to launch.json
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

# Check if this webapp already has a debug config
if grep -q "\"name\": \"🟢 WebApp: $APP_NAME\"" "$LAUNCH_JSON" 2>/dev/null; then
    echo "⚠️  Debug config for $APP_NAME already exists in launch.json, skipping..."
else
    # Find the last webapp debug config or the line before "compounds"
    LAUNCH_INSERT_LINE=$(grep -n '"compounds": \[' "$LAUNCH_JSON" | head -1 | cut -d: -f1)

    if [[ -z "$LAUNCH_INSERT_LINE" ]]; then
        echo "❌ Could not find 'compounds' section in launch.json"
        exit 1
    fi

    # Insert before compounds, accounting for the closing bracket and comma
    LAUNCH_INSERT_LINE=$((LAUNCH_INSERT_LINE - 2))

    # Create temp file with new config
    cat > /tmp/webapp-launch-config.json <<EOF
    {
      "name": "🟢 WebApp: $APP_NAME",
      "type": "node",
      "request": "launch",
      "runtimeExecutable": "npm",
      "runtimeArgs": [
        "run",
        "web"
      ],
      "cwd": "\${workspaceFolder}/webApps/$APP_NAME",
      "env": {
        "NODE_ENV": "development"
      },
      "console": "integratedTerminal",
      "internalConsoleOptions": "neverOpen",
      "preLaunchTask": "WebApp: Start $APP_NAME",
      "postDebugTask": "WebApp: Kill $APP_NAME",
      "presentation": {
        "hidden": false,
        "group": "webapp",
        "order": 1,
        "reveal": "always",
        "focus": true
      },
      "skipFiles": [
        "<node_internals>/**"
      ]
    },
EOF

    # Insert the config
    sed -i '' "${LAUNCH_INSERT_LINE}r /tmp/webapp-launch-config.json" "$LAUNCH_JSON"
    echo "✅ Added debug config to launch.json"
fi

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# Add to tasks.json
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

# Check if tasks already exist
if grep -q "\"label\": \"WebApp: Kill $APP_NAME\"" "$TASKS_JSON" 2>/dev/null; then
    echo "⚠️  Tasks for $APP_NAME already exist in tasks.json, skipping..."
else
    # Find the closing bracket of tasks array
    TASKS_INSERT_LINE=$(grep -n '^\s*]\s*$' "$TASKS_JSON" | tail -1 | cut -d: -f1)

    if [[ -z "$TASKS_INSERT_LINE" ]]; then
        echo "❌ Could not find tasks array closing in tasks.json"
        exit 1
    fi

    # Insert before the closing bracket
    TASKS_INSERT_LINE=$((TASKS_INSERT_LINE - 1))

    # Create temp file with new tasks
    cat > /tmp/webapp-tasks-config.json <<EOF
    {
      "label": "WebApp: Kill $APP_NAME",
      "type": "shell",
      "command": "echo '🧹 Killing $APP_NAME processes...' && (lsof -ti:$APP_PORT 2>/dev/null | xargs kill -9 2>/dev/null && echo '✅ Killed process on port $APP_PORT' || echo 'ℹ️ No process on port $APP_PORT') && (pkill -9 -f 'expo start.*$APP_NAME' 2>/dev/null && echo '✅ Killed Expo processes' || echo 'ℹ️ No Expo processes') && sleep 1 && echo '✅ $APP_NAME processes killed!'",
      "problemMatcher": [],
      "presentation": {
        "reveal": "always",
        "panel": "dedicated",
        "focus": false,
        "clear": true,
        "group": "webapp"
      },
      "runOptions": {
        "runOn": "default"
      }
    },
    {
      "label": "WebApp: Start $APP_NAME",
      "type": "shell",
      "command": "echo '🚀 Starting $APP_NAME on port $APP_PORT...' && echo 'Terminal: $APP_NAME' && echo 'Running: npm run web' && echo '' && npm run web",
      "options": {
        "cwd": "\${workspaceFolder}/webApps/$APP_NAME"
      },
      "problemMatcher": {
        "owner": "expo",
        "pattern": {
          "regexp": "^(.*)\$",
          "file": 1
        },
        "background": {
          "activeOnStart": true,
          "beginsPattern": ".*Starting.*",
          "endsPattern": ".*Waiting on.*|.*localhost.*"
        }
      },
      "isBackground": true,
      "presentation": {
        "reveal": "always",
        "panel": "new",
        "focus": true,
        "clear": false,
        "group": "webapp",
        "echo": true,
        "showReuseMessage": false
      },
      "dependsOn": [
        "WebApp: Kill $APP_NAME"
      ],
      "dependsOrder": "sequence",
      "runOptions": {
        "runOn": "default"
      }
    },
    {
      "label": "WebApp: Codegen Watch $APP_NAME",
      "type": "shell",
      "command": "echo '⏳ Waiting for server to be ready before starting codegen...' && timeout 60 bash -c 'until curl -f http://localhost:4000/graphql 2>/dev/null || nc -z localhost 4000 2>/dev/null; do sleep 2; done' && echo '✅ Server is ready! Starting codegen watch...' && npm run codegen:watch",
      "options": {
        "cwd": "\${workspaceFolder}/webApps/$APP_NAME"
      },
      "problemMatcher": [],
      "presentation": {
        "reveal": "always",
        "panel": "dedicated",
        "focus": false,
        "clear": false,
        "group": "webapp"
      },
      "isBackground": true,
      "runOptions": {
        "runOn": "default"
      }
    },
    {
      "label": "🔄 Restart $APP_NAME",
      "dependsOn": [
        "WebApp: Kill $APP_NAME",
        "WebApp: Start $APP_NAME"
      ],
      "dependsOrder": "sequence",
      "problemMatcher": [],
      "presentation": {
        "reveal": "always",
        "panel": "dedicated",
        "focus": true,
        "clear": false,
        "group": "webapp"
      },
      "runOptions": {
        "runOn": "default"
      }
    },
    {
      "label": "▶️ Start $APP_NAME",
      "dependsOn": [
        "WebApp: Start $APP_NAME"
      ],
      "problemMatcher": [],
      "presentation": {
        "reveal": "always",
        "panel": "dedicated",
        "focus": true,
        "clear": false,
        "group": "webapp"
      },
      "runOptions": {
        "runOn": "default"
      }
    },
EOF

    # Insert the tasks (add comma to previous task)
    sed -i '' "${TASKS_INSERT_LINE}a\\
,
" "$TASKS_JSON"
    sed -i '' "${TASKS_INSERT_LINE}r /tmp/webapp-tasks-config.json" "$TASKS_JSON"
    echo "✅ Added tasks to tasks.json"
fi

# Clean up temp files
rm -f /tmp/webapp-launch-config.json /tmp/webapp-tasks-config.json

echo ""
echo "✅ Debug configuration added successfully!"
echo ""
echo "Available in Cursor's Run and Debug panel (Cmd+Shift+D):"
echo "  - 🟢 WebApp: $APP_NAME"
echo ""
echo "Available tasks (Terminal > Run Task):"
echo "  - ▶️ Start $APP_NAME"
echo "  - 🔄 Restart $APP_NAME"
echo "  - WebApp: Kill $APP_NAME"
echo "  - WebApp: Codegen Watch $APP_NAME"
