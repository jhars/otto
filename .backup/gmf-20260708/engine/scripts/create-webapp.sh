#!/bin/bash
#
# GMF WebApp Scaffolding Script
# Creates a new React Native Web application in /webApps
#
# Usage:
#   ./create-webapp.sh <app-name> [options]
#
# Options:
#   --expo-init     Run `eas init` to create a new Expo project
#   --skip-install  Skip npm install step
#   --skip-codegen  Skip initial codegen (useful if server not running)
#   --help          Show this help message
#
# Example:
#   ./create-webapp.sh league-admin --expo-init
#

set -e

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# Colors and formatting
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BOLD='\033[1m'
NC='\033[0m' # No Color

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# Configuration
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../../.." && pwd)"
GMF_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
CONFIG_FILE="$GMF_ROOT/gql-mcp-fullstack-code-designer.config.json"
if [ -f "$CONFIG_FILE" ]; then
    CLIENT_ROOT=$(node -e "const c=JSON.parse(require('fs').readFileSync('$CONFIG_FILE','utf8')); console.log(c.client?.root || 'client')" 2>/dev/null)
fi
CLIENT_ROOT=${CLIENT_ROOT:-"client"}
TEMPLATES_DIR="$SCRIPT_DIR/../templates/webapp"
WEBAPPS_DIR="$PROJECT_ROOT/webApps"
CLIENT_DIR="$PROJECT_ROOT/$CLIENT_ROOT"

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# Helper functions
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

print_step() {
    echo -e "\n${BLUE}━━━ $1 ━━━${NC}"
}

print_success() {
    echo -e "${GREEN}✓${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}⚠${NC} $1"
}

print_error() {
    echo -e "${RED}✗${NC} $1"
}

print_info() {
    echo -e "${BLUE}ℹ${NC} $1"
}

show_help() {
    echo "GMF WebApp Scaffolding Script"
    echo ""
    echo "Usage: ./create-webapp.sh <app-name> [options]"
    echo ""
    echo "Arguments:"
    echo "  app-name       Name of the new webapp (kebab-case, e.g., 'league-admin')"
    echo ""
    echo "Options:"
    echo "  --expo-init     Run 'eas init' to create a new Expo project"
    echo "  --skip-install  Skip npm install step"
    echo "  --skip-codegen  Skip initial codegen (useful if server not running)"
    echo "  --help          Show this help message"
    echo ""
    echo "Examples:"
    echo "  ./create-webapp.sh league-admin"
    echo "  ./create-webapp.sh stats-dashboard --expo-init"
    echo "  ./create-webapp.sh my-tool --skip-install --skip-codegen"
}

# Convert kebab-case to PascalCase
to_pascal_case() {
    echo "$1" | sed -r 's/(^|-)([a-z])/\U\2/g'
}

# Convert kebab-case to display name (Title Case with spaces)
to_display_name() {
    echo "$1" | sed 's/-/ /g' | awk '{for(i=1;i<=NF;i++) $i=toupper(substr($i,1,1)) tolower(substr($i,2))}1'
}

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# Parse arguments
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

APP_NAME=""
EXPO_INIT=false
SKIP_INSTALL=false
SKIP_CODEGEN=false

while [[ $# -gt 0 ]]; do
    case $1 in
        --expo-init)
            EXPO_INIT=true
            shift
            ;;
        --skip-install)
            SKIP_INSTALL=true
            shift
            ;;
        --skip-codegen)
            SKIP_CODEGEN=true
            shift
            ;;
        --help|-h)
            show_help
            exit 0
            ;;
        -*)
            print_error "Unknown option: $1"
            show_help
            exit 1
            ;;
        *)
            if [[ -z "$APP_NAME" ]]; then
                APP_NAME="$1"
            else
                print_error "Multiple app names provided"
                show_help
                exit 1
            fi
            shift
            ;;
    esac
done

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# Validate inputs
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

if [[ -z "$APP_NAME" ]]; then
    print_error "App name is required"
    show_help
    exit 1
fi

# Validate app name format (kebab-case)
if ! [[ "$APP_NAME" =~ ^[a-z][a-z0-9-]*$ ]]; then
    print_error "App name must be kebab-case (lowercase letters, numbers, hyphens)"
    print_info "Example: league-admin, stats-dashboard, my-tool"
    exit 1
fi

# Check if app already exists
APP_DIR="$WEBAPPS_DIR/$APP_NAME"
if [[ -d "$APP_DIR" ]]; then
    print_error "App '$APP_NAME' already exists at $APP_DIR"
    exit 1
fi

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# Compute derived values
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

APP_NAME_PASCAL=$(to_pascal_case "$APP_NAME")
APP_DISPLAY_NAME=$(to_display_name "$APP_NAME")

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# Determine port (starts at 3000, decrements for each existing webApp)
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

BASE_PORT=3000
WEBAPP_COUNT=0

if [[ -d "$WEBAPPS_DIR" ]]; then
    # Count existing webApps (directories only, exclude hidden)
    WEBAPP_COUNT=$(find "$WEBAPPS_DIR" -mindepth 1 -maxdepth 1 -type d ! -name '.*' 2>/dev/null | wc -l | tr -d ' ')
fi

APP_PORT=$((BASE_PORT - WEBAPP_COUNT))
print_info "Assigned port: $APP_PORT (based on $WEBAPP_COUNT existing webApps)"

echo ""
echo -e "${BOLD}GMF WebApp Scaffolding${NC}"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo -e "  App Name:      ${GREEN}$APP_NAME${NC}"
echo -e "  Display Name:  ${GREEN}$APP_DISPLAY_NAME${NC}"
echo -e "  Target Dir:    ${BLUE}$APP_DIR${NC}"
echo -e "  Dev Port:      ${GREEN}$APP_PORT${NC}"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# Step 1: Discover existing Expo credentials
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

print_step "Step 1: Checking for existing Expo credentials"

FOUND_CREDS=""
FOUND_CREDS_PATH=""
EAS_PROJECT_ID=""
OWNER=""

# Check client root first
if [[ -f "$CLIENT_DIR/.SECRETS/EAS_PROJECT_CREDS.js" ]]; then
    FOUND_CREDS_PATH="$CLIENT_DIR/.SECRETS/EAS_PROJECT_CREDS.js"
    print_success "Found credentials in $CLIENT_ROOT/.SECRETS/"
fi

# Check other webApps
if [[ -z "$FOUND_CREDS_PATH" ]] && [[ -d "$WEBAPPS_DIR" ]]; then
    for dir in "$WEBAPPS_DIR"/*/; do
        if [[ -f "${dir}.SECRETS/EAS_PROJECT_CREDS.js" ]]; then
            FOUND_CREDS_PATH="${dir}.SECRETS/EAS_PROJECT_CREDS.js"
            print_success "Found credentials in ${dir}.SECRETS/"
            break
        fi
    done
fi

# Extract owner from existing credentials
if [[ -n "$FOUND_CREDS_PATH" ]]; then
    OWNER=$(grep -oP "OWNER\s*=\s*['\"]?\K[^'\";\s]+" "$FOUND_CREDS_PATH" 2>/dev/null || echo "")
    if [[ -n "$OWNER" ]]; then
        print_info "Using existing owner: $OWNER"
    fi
else
    print_warning "No existing Expo credentials found"
    print_info "You can run with --expo-init to create new credentials"
    print_info "Or manually create .SECRETS/EAS_PROJECT_CREDS.js after scaffolding"
fi

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# Step 2: Create directory structure
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

print_step "Step 2: Creating directory structure"

mkdir -p "$APP_DIR/src/API"
mkdir -p "$APP_DIR/src/_generated"
mkdir -p "$APP_DIR/src/_navigation"
mkdir -p "$APP_DIR/src/Screen1/_views/_screens"
mkdir -p "$APP_DIR/src/Screen1/_views/_styles"
mkdir -p "$APP_DIR/src/Screen2/_views/_screens"
mkdir -p "$APP_DIR/src/Screen2/_views/_styles"
mkdir -p "$APP_DIR/src/Screen3/_views/_screens"
mkdir -p "$APP_DIR/src/Screen3/_views/_styles"
mkdir -p "$APP_DIR/assets"
mkdir -p "$APP_DIR/.SECRETS"

print_success "Created $APP_DIR"
print_success "Created src/API, src/_generated, src/_navigation, Screen1-3, assets, .SECRETS"

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# Step 3: Process and copy templates
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

print_step "Step 3: Processing templates"

# Template variable substitution function
process_template() {
    local src="$1"
    local dest="$2"

    sed -e "s/\${APP_NAME}/$APP_NAME/g" \
        -e "s/\${APP_NAME_PASCAL}/$APP_NAME_PASCAL/g" \
        -e "s/\${APP_DISPLAY_NAME}/$APP_DISPLAY_NAME/g" \
        -e "s/\${OWNER}/${OWNER:-yourname}/g" \
        -e "s/\${EAS_PROJECT_ID}/${EAS_PROJECT_ID:-REPLACE_WITH_EAS_PROJECT_ID}/g" \
        -e "s/\${APP_PORT}/$APP_PORT/g" \
        "$src" > "$dest"
}

# Process each template
process_template "$TEMPLATES_DIR/package.json.template" "$APP_DIR/package.json"
print_success "Created package.json"

process_template "$TEMPLATES_DIR/app.config.ts.template" "$APP_DIR/app.config.ts"
print_success "Created app.config.ts"

process_template "$TEMPLATES_DIR/codegen.ts.template" "$APP_DIR/codegen.ts"
print_success "Created codegen.ts"

process_template "$TEMPLATES_DIR/App.tsx.template" "$APP_DIR/App.tsx"
print_success "Created App.tsx"

process_template "$TEMPLATES_DIR/eas.json.template" "$APP_DIR/eas.json"
print_success "Created eas.json"

process_template "$TEMPLATES_DIR/babel.config.js.template" "$APP_DIR/babel.config.js"
print_success "Created babel.config.js"

process_template "$TEMPLATES_DIR/tsconfig.json.template" "$APP_DIR/tsconfig.json"
print_success "Created tsconfig.json"

process_template "$TEMPLATES_DIR/index.ts.template" "$APP_DIR/index.ts"
print_success "Created index.ts"

process_template "$TEMPLATES_DIR/metro.config.js.template" "$APP_DIR/metro.config.js"
print_success "Created metro.config.js"

process_template "$TEMPLATES_DIR/.env.local.template" "$APP_DIR/.env.local"
print_success "Created .env.local"

process_template "$TEMPLATES_DIR/README.md.template" "$APP_DIR/README.md"
print_success "Created README.md"

process_template "$TEMPLATES_DIR/DEBUG.md.template" "$APP_DIR/DEBUG.md"
print_success "Created DEBUG.md"

process_template "$TEMPLATES_DIR/src/API/queries.ts.template" "$APP_DIR/src/API/queries.ts"
print_success "Created src/API/queries.ts"

process_template "$TEMPLATES_DIR/.gitignore.template" "$APP_DIR/.gitignore"
print_success "Created .gitignore"

process_template "$TEMPLATES_DIR/.SECRETS/EAS_PROJECT_CREDS.js.template" "$APP_DIR/.SECRETS/EAS_PROJECT_CREDS.js"
print_success "Created .SECRETS/EAS_PROJECT_CREDS.js"

# Navigation templates
process_template "$TEMPLATES_DIR/src/_navigation/index.ts.template" "$APP_DIR/src/_navigation/index.ts"
print_success "Created src/_navigation/index.ts"

process_template "$TEMPLATES_DIR/src/_navigation/DrawerNavigator.tsx.template" "$APP_DIR/src/_navigation/DrawerNavigator.tsx"
print_success "Created src/_navigation/DrawerNavigator.tsx"

# Screen1 templates
process_template "$TEMPLATES_DIR/src/Screen1/index.ts.template" "$APP_DIR/src/Screen1/index.ts"
process_template "$TEMPLATES_DIR/src/Screen1/_views/_screens/Screen1Screen.tsx.template" "$APP_DIR/src/Screen1/_views/_screens/Screen1Screen.tsx"
process_template "$TEMPLATES_DIR/src/Screen1/_views/_styles/Screen1Styles.ts.template" "$APP_DIR/src/Screen1/_views/_styles/Screen1Styles.ts"
print_success "Created Screen1 with styles"

# Screen2 templates
process_template "$TEMPLATES_DIR/src/Screen2/index.ts.template" "$APP_DIR/src/Screen2/index.ts"
process_template "$TEMPLATES_DIR/src/Screen2/_views/_screens/Screen2Screen.tsx.template" "$APP_DIR/src/Screen2/_views/_screens/Screen2Screen.tsx"
process_template "$TEMPLATES_DIR/src/Screen2/_views/_styles/Screen2Styles.ts.template" "$APP_DIR/src/Screen2/_views/_styles/Screen2Styles.ts"
print_success "Created Screen2 with styles"

# Screen3 templates
process_template "$TEMPLATES_DIR/src/Screen3/index.ts.template" "$APP_DIR/src/Screen3/index.ts"
process_template "$TEMPLATES_DIR/src/Screen3/_views/_screens/Screen3Screen.tsx.template" "$APP_DIR/src/Screen3/_views/_screens/Screen3Screen.tsx"
process_template "$TEMPLATES_DIR/src/Screen3/_views/_styles/Screen3Styles.ts.template" "$APP_DIR/src/Screen3/_views/_styles/Screen3Styles.ts"
print_success "Created Screen3 with styles"

# Copy placeholder assets info
cp "$TEMPLATES_DIR/assets/.gitkeep" "$APP_DIR/assets/.gitkeep"
print_success "Created assets/.gitkeep"

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# Step 4: Optional - Run eas init
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

if [[ "$EXPO_INIT" == true ]]; then
    print_step "Step 4: Running eas init"

    cd "$APP_DIR"

    if command -v eas &> /dev/null; then
        print_info "Running 'eas init' - follow the prompts to create a new Expo project"
        echo ""

        if eas init; then
            print_success "EAS project initialized"

            # Try to extract the new project ID from app.json/app.config.ts
            if [[ -f "app.json" ]]; then
                NEW_PROJECT_ID=$(grep -oP '"projectId"\s*:\s*"\K[^"]+' app.json 2>/dev/null || echo "")
                if [[ -n "$NEW_PROJECT_ID" ]]; then
                    print_info "Detected new project ID: $NEW_PROJECT_ID"
                    # Update the credentials file
                    sed -i '' "s/REPLACE_WITH_EAS_PROJECT_ID/$NEW_PROJECT_ID/g" "$APP_DIR/.SECRETS/EAS_PROJECT_CREDS.js"
                fi
            fi
        else
            print_warning "EAS init failed - you can run it manually later"
        fi

        cd "$PROJECT_ROOT"
    else
        print_warning "EAS CLI not found. Install with: npm install -g eas-cli"
        print_info "Then run: cd $APP_DIR && eas init"
    fi
else
    print_step "Step 4: Skipping eas init (use --expo-init to enable)"
fi

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# Step 5: Install dependencies
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

if [[ "$SKIP_INSTALL" == true ]]; then
    print_step "Step 5: Skipping npm install (--skip-install)"
else
    print_step "Step 5: Installing dependencies"

    cd "$APP_DIR"
    if npm install; then
        print_success "Dependencies installed"
    else
        print_error "npm install failed"
        exit 1
    fi
    cd "$PROJECT_ROOT"
fi

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# Step 6: Run initial codegen
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

if [[ "$SKIP_CODEGEN" == true ]]; then
    print_step "Step 6: Skipping codegen (--skip-codegen)"
elif [[ "$SKIP_INSTALL" == true ]]; then
    print_step "Step 6: Skipping codegen (dependencies not installed)"
else
    print_step "Step 6: Running initial codegen"

    # Check if server is running
    if curl -s "http://localhost:4000/graphql" > /dev/null 2>&1; then
        cd "$APP_DIR"
        if npm run codegen; then
            print_success "GraphQL types generated"
        else
            print_warning "Codegen failed - server may not be running"
            print_info "Run 'npm run codegen' after starting the server"
        fi
        cd "$PROJECT_ROOT"
    else
        print_warning "GraphQL server not running at localhost:4000"
        print_info "Start the server and run 'npm run codegen' in $APP_DIR"
    fi
fi

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# Step 7: Add debug configuration to .vscode
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

print_step "Step 7: Adding debug configuration to .vscode"

if [[ -f "$SCRIPT_DIR/add-webapp-debug-config.sh" ]]; then
    if bash "$SCRIPT_DIR/add-webapp-debug-config.sh" "$APP_NAME" "$APP_PORT" "$APP_DISPLAY_NAME"; then
        print_success "Debug configuration added to .vscode/launch.json and .vscode/tasks.json"
    else
        print_warning "Failed to add debug configuration - you can add it manually later"
    fi
else
    print_warning "Debug config script not found - skipping"
fi

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# Done! Print summary
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

echo ""
echo -e "${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${GREEN}✓ WebApp '$APP_NAME' created successfully!${NC}"
echo -e "${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""
echo -e "${BOLD}Next Steps:${NC}"
echo ""
echo "  1. Navigate to the app:"
echo -e "     ${BLUE}cd $APP_DIR${NC}"
echo ""
echo "  2. Start the development server (runs on port $APP_PORT):"
echo -e "     ${BLUE}npm run web${NC}"
echo -e "     ${BLUE}→ http://localhost:$APP_PORT${NC}"
echo ""

if [[ "$EAS_PROJECT_ID" == "" ]] || [[ "$EAS_PROJECT_ID" == "REPLACE_WITH_EAS_PROJECT_ID" ]]; then
    echo "  3. Configure Expo credentials:"
    echo -e "     ${YELLOW}Edit .SECRETS/EAS_PROJECT_CREDS.js with your project ID${NC}"
    echo "     Or run: eas init"
    echo ""
fi

echo "  4. Generate GraphQL types (requires server at localhost:4000):"
echo -e "     ${BLUE}npm run codegen${NC}"
echo ""
echo "  5. Add your queries to src/API/queries.ts"
echo ""
echo -e "${BOLD}Debug in Cursor:${NC}"
echo "  - Open Run and Debug panel (Cmd+Shift+D)"
echo "  - Select '🟢 WebApp: $APP_NAME' configuration"
echo "  - Or run task: '▶️ Start $APP_NAME'"
echo ""
echo -e "${BOLD}Documentation:${NC}"
echo "  - App README: $APP_DIR/README.md"
echo "  - Debug Guide: $APP_DIR/DEBUG.md"
echo "  - WebApp Architecture: resources/gql-mcp-fullstack-code-designer/docs/GMF_WEBAPP_ARCHITECTURE.md"
echo ""
