#!/bin/bash
#
# generate-models.sh
# Automated Sequelize model generation from database schema
#
# This script automates the complete workflow of generating TypeScript models
# from the PostgreSQL database schema and compiling them for IDE navigation.
#
# Usage:
#   bash generate-models.sh [options]
#
# Options:
#   -t, --table <name>    Generate model for a specific table only
#   -a, --all             Generate models for all tables (default)
#   -h, --help            Show this help message
#
# Examples:
#   bash generate-models.sh --all
#   bash generate-models.sh --table FantasyStatLines
#

set -e

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../../.." && pwd)"
GMF_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
CONFIG_FILE="$GMF_ROOT/gql-mcp-fullstack-code-designer.config.json"
if [ -f "$CONFIG_FILE" ]; then
    SERVER_ROOT=$(node -e "const c=JSON.parse(require('fs').readFileSync('$CONFIG_FILE','utf8')); console.log(c.server?.root || 'server')" 2>/dev/null)
fi
SERVER_ROOT=${SERVER_ROOT:-"server"}
SERVER_DIR="$PROJECT_ROOT/$SERVER_ROOT"
MODELS_DIR="$SERVER_DIR/src/models"

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BOLD='\033[1m'
NC='\033[0m' # No Color

# Default values
MODE="all"
TABLE_NAME=""

# Parse arguments
while [[ $# -gt 0 ]]; do
  case $1 in
    -t|--table)
      MODE="table"
      TABLE_NAME="$2"
      shift 2
      ;;
    -a|--all)
      MODE="all"
      shift
      ;;
    -h|--help)
      head -n 20 "$0" | grep "^#" | sed 's/^# //; s/^#//'
      exit 0
      ;;
    *)
      echo -e "${RED}Unknown option: $1${NC}"
      echo "Use --help to see available options"
      exit 1
      ;;
  esac
done

echo ""
echo -e "${BOLD}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${BOLD}  GMF Model Generator${NC}"
echo -e "${BOLD}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""

# Navigate to server directory
cd "$SERVER_DIR"

# Step 1: Generate TypeScript models from database using sequelize-auto
echo -e "${BLUE}Step 1/2: Generating TypeScript models from database schema...${NC}"
echo ""

if [ "$MODE" = "table" ]; then
  if [ -z "$TABLE_NAME" ]; then
    echo -e "${RED}Error: Table name is required when using --table option${NC}"
    exit 1
  fi

  echo -e "Mode: ${YELLOW}Single Table${NC}"
  echo -e "Table: ${YELLOW}$TABLE_NAME${NC}"
  echo ""

  npm run models:generate:table -- -t "$TABLE_NAME"
  GENERATED_FILES=("$MODELS_DIR/$TABLE_NAME.ts")
else
  echo -e "Mode: ${YELLOW}All Tables${NC}"
  echo ""

  npm run models:generate

  # Get list of all generated .ts files (excluding init-models.ts as it's handled separately)
  GENERATED_FILES=($(find "$MODELS_DIR" -maxdepth 1 -name "*.ts" -not -name "init-models.ts" -type f))
fi

echo ""
echo -e "${GREEN}✓ TypeScript models generated${NC}"
echo ""

# Step 2: Compile TypeScript to JavaScript for IDE navigation
echo -e "${BLUE}Step 2/2: Compiling TypeScript models for IDE navigation...${NC}"
echo ""

# TypeScript compiler options
TS_OPTS="--outDir $MODELS_DIR --sourceMap --declaration false --target ES2020 --module esnext --moduleResolution node --esModuleInterop true --skipLibCheck true"

if [ "$MODE" = "table" ]; then
  # Compile single file
  TS_FILE="$MODELS_DIR/$TABLE_NAME.ts"

  if [ ! -f "$TS_FILE" ]; then
    echo -e "${RED}Error: Generated TypeScript file not found at $TS_FILE${NC}"
    exit 1
  fi

  echo -e "Compiling: ${YELLOW}$TABLE_NAME.ts${NC}"
  npx tsc "$TS_FILE" $TS_OPTS 2>&1 | grep -v "error TS" || true

  # Check if .js and .map files were created
  if [ -f "$MODELS_DIR/$TABLE_NAME.js" ] && [ -f "$MODELS_DIR/$TABLE_NAME.js.map" ]; then
    echo -e "${GREEN}✓ Compiled: $TABLE_NAME.js + $TABLE_NAME.js.map${NC}"
  else
    echo -e "${YELLOW}⚠ Warning: Some compilation artifacts may be missing${NC}"
  fi
else
  # Compile all model files
  COMPILED_COUNT=0
  FAILED_COUNT=0

  for TS_FILE in "$MODELS_DIR"/*.ts; do
    FILENAME=$(basename "$TS_FILE" .ts)

    # Skip if file doesn't exist or is init-models (will compile it separately)
    if [ ! -f "$TS_FILE" ] || [ "$FILENAME" = "init-models" ]; then
      continue
    fi

    echo -e "Compiling: ${YELLOW}$FILENAME.ts${NC}"

    if npx tsc "$TS_FILE" $TS_OPTS 2>&1 | grep -v "error TS" || true; then
      if [ -f "$MODELS_DIR/$FILENAME.js" ] && [ -f "$MODELS_DIR/$FILENAME.js.map" ]; then
        ((COMPILED_COUNT++))
      else
        echo -e "${YELLOW}⚠ Warning: Compilation artifacts missing for $FILENAME${NC}"
        ((FAILED_COUNT++))
      fi
    else
      echo -e "${RED}✗ Failed to compile $FILENAME.ts${NC}"
      ((FAILED_COUNT++))
    fi
  done

  # Always compile init-models.ts last (depends on other models)
  if [ -f "$MODELS_DIR/init-models.ts" ]; then
    echo -e "Compiling: ${YELLOW}init-models.ts${NC}"
    npx tsc "$MODELS_DIR/init-models.ts" $TS_OPTS 2>&1 | grep -v "error TS" || true

    if [ -f "$MODELS_DIR/init-models.js" ] && [ -f "$MODELS_DIR/init-models.js.map" ]; then
      ((COMPILED_COUNT++))
    else
      ((FAILED_COUNT++))
    fi
  fi

  echo ""
  echo -e "${GREEN}✓ Successfully compiled $COMPILED_COUNT model files${NC}"

  if [ $FAILED_COUNT -gt 0 ]; then
    echo -e "${YELLOW}⚠ $FAILED_COUNT files had compilation issues${NC}"
  fi
fi

echo ""
echo -e "${BOLD}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${GREEN}${BOLD}  Model Generation Complete ✅${NC}"
echo -e "${BOLD}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""

# Summary
echo -e "${BOLD}What was generated:${NC}"
if [ "$MODE" = "table" ]; then
  echo -e "  • ${YELLOW}$TABLE_NAME.ts${NC} - TypeScript model"
  echo -e "  • ${YELLOW}$TABLE_NAME.js${NC} - Compiled JavaScript"
  echo -e "  • ${YELLOW}$TABLE_NAME.js.map${NC} - Source map for IDE navigation"
else
  echo -e "  • ${YELLOW}All model .ts files${NC} - TypeScript models from database"
  echo -e "  • ${YELLOW}Corresponding .js files${NC} - Compiled JavaScript"
  echo -e "  • ${YELLOW}Corresponding .map files${NC} - Source maps for IDE navigation"
fi

echo ""
echo -e "${BOLD}Location:${NC} $MODELS_DIR"
echo ""

echo -e "${BLUE}💡 Next Steps:${NC}"
echo -e "  1. Review generated models in: ${YELLOW}src/models/${NC}"
echo -e "  2. Update ${YELLOW}init-models.ts${NC} if new models were added"
echo -e "  3. If GraphQL schema changed, run: ${YELLOW}npm run codegen${NC}"
echo -e "  4. IDE navigation (click-to-definition) should now work for all models"
echo ""
