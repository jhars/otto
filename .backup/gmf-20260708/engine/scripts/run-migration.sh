#!/bin/bash
#
# run-migration.sh
# Wrapper script for running Sequelize migrations with audit logging
#
# Usage: bash run-migration.sh [environment]
# Default environment: development
#

set -e

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
GMF_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
CONFIG_FILE="$GMF_ROOT/gql-mcp-fullstack-code-designer.config.json"
if [ -f "$CONFIG_FILE" ]; then
    SERVER_ROOT=$(node -e "const c=JSON.parse(require('fs').readFileSync('$CONFIG_FILE','utf8')); console.log(c.server?.root || 'server')" 2>/dev/null)
fi
SERVER_ROOT=${SERVER_ROOT:-"server"}
SERVER_DIR="$PROJECT_ROOT/$SERVER_ROOT"
LOG_FILE="$SERVER_DIR/logs/migration-log.md"
ENVIRONMENT="${1:-development}"

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  Running Database Migrations"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "Environment: $ENVIRONMENT"
echo "Log file: $LOG_FILE"
echo ""

# Check if log file exists
if [ ! -f "$LOG_FILE" ]; then
    echo -e "${RED}Error: Migration log file not found at $LOG_FILE${NC}"
    exit 1
fi

# Check if log file has append-only flag (macOS)
if [[ "$OSTYPE" == "darwin"* ]]; then
    FLAGS=$(ls -lO "$LOG_FILE" 2>/dev/null | awk '{print $5}')
    if [[ "$FLAGS" == *"sappnd"* ]]; then
        echo -e "${YELLOW}Removing append-only flag (requires sudo)...${NC}"
        sudo chflags nosappnd "$LOG_FILE"
        RESTORE_FLAG=true
    fi
fi

# Navigate to server directory
cd "$SERVER_DIR"

# Capture timestamp before migration
TIMESTAMP=$(date -u '+%Y-%m-%d %H:%M:%S UTC')

# Get pending migrations before running
PENDING_BEFORE=$(npx sequelize-cli db:migrate:status --env "$ENVIRONMENT" 2>/dev/null | grep "down" | awk '{print $2}' || echo "")

# Run the migration and capture output
echo "Running migrations..."
MIGRATION_OUTPUT=$(npx sequelize-cli db:migrate --env "$ENVIRONMENT" 2>&1) || {
    STATUS="FAILED"
    echo -e "${RED}Migration failed!${NC}"
    echo "$MIGRATION_OUTPUT"
}

# Determine status
if [ -z "$STATUS" ]; then
    STATUS="SUCCESS"
    echo -e "${GREEN}Migrations completed successfully!${NC}"
fi

# Extract applied migrations from output
APPLIED_MIGRATIONS=$(echo "$MIGRATION_OUTPUT" | grep -E "^== [0-9]+" | sed 's/== /- /' | sed 's/: migrat.*//' || echo "- No new migrations")

# If no migrations were applied
if [ -z "$APPLIED_MIGRATIONS" ] || [ "$APPLIED_MIGRATIONS" == "- No new migrations" ]; then
    APPLIED_MIGRATIONS="- No pending migrations"
fi

# Append to log file
{
    echo ""
    echo "## $TIMESTAMP"
    echo ""
    echo "**Migrations Applied:**"
    echo "$APPLIED_MIGRATIONS"
    echo ""
    echo "**Status:** $STATUS"
    echo "**Environment:** $ENVIRONMENT"
    echo ""
    echo "---"
} >> "$LOG_FILE"

echo ""
echo "Log entry added to: $LOG_FILE"

# Restore append-only flag if it was set
if [[ "$OSTYPE" == "darwin"* ]] && [ "$RESTORE_FLAG" = true ]; then
    echo -e "${YELLOW}Restoring append-only flag...${NC}"
    sudo chflags sappnd "$LOG_FILE"
fi

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  Migration Complete ✅"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# Reminder for model regeneration
if [ "$STATUS" = "SUCCESS" ] && [ "$APPLIED_MIGRATIONS" != "- No pending migrations" ]; then
    echo -e "${YELLOW}💡 Next Steps:${NC}"
    echo ""
    echo "  If this migration modified table structure, regenerate models:"
    echo -e "  ${BLUE}bash resources/gql-mcp-fullstack-code-designer/scripts/generate-models.sh --table <TableName>${NC}"
    echo ""
    echo "  Or regenerate all models:"
    echo -e "  ${BLUE}bash resources/gql-mcp-fullstack-code-designer/scripts/generate-models.sh --all${NC}"
    echo ""
fi
