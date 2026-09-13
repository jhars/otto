#!/bin/bash

# GMF Hook Context Injector Wrapper
#
# Simple shell wrapper to invoke the Node.js hook handler
# Usage: gmf-hook.sh "/gmf-fullstack"
#
# This script:
# 1. Changes to project root
# 2. Calls the Node.js hook handler
# 3. Returns formatted context for Cursor integration

# Get the project root (find .git directory or use script location)
PROJECT_ROOT="$(cd "$(git rev-parse --show-toplevel 2>/dev/null || dirname "$0"/../..)" && pwd)"

# Set environment variables
export PROJECT_ROOT
export GMF_COMMANDS_JSON="resources/gql-mcp-fullstack-code-designer/docs/GMF_COMMANDS.json"
export GMF_CONTEXT_INDEX="resources/gql-mcp-fullstack-code-designer/docs/GMF_CONTEXT_INDEX.md"

# Call the Node.js handler
node "$PROJECT_ROOT/resources/gql-mcp-fullstack-code-designer/scripts/gmf-hook-context-injector.js" "$1"
