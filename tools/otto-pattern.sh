#!/bin/bash
# otto-pattern.sh — scaffold a new otto pattern (stack adapter) from the contract.
#
# Usage:
#   tools/otto-pattern.sh <pattern-id> "<Display Name>"
#
# Creates patterns/<pattern-id>/ with pattern.config.json, an adapter stub implementing
# the required describe() (all roles "not yet mapped"), plus docs/ and templates/ dirs.
# See root/docs/OTTO_CODE_PATTERN_PROTOCOL.md.

set -e
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
OTTO_HOME="$(cd "$SCRIPT_DIR/.." && pwd)"

ID="$1"
DISPLAY="${2:-$1}"
if [ -z "$ID" ]; then echo "usage: otto-pattern.sh <pattern-id> \"<Display Name>\""; exit 1; fi

BR="$OTTO_HOME/patterns/$ID"
if [ -e "$BR" ]; then echo "❌ pattern already exists: $BR"; exit 1; fi

mkdir -p "$BR/adapter" "$BR/docs" "$BR/templates" "$BR/commands"

cat > "$BR/pattern.config.json" <<EOF
{
  "id": "$ID",
  "displayName": "$DISPLAY",
  "extends": "root",
  "adapter": "adapter/index.js",
  "stack": { "client": null, "server": null, "webApps": null, "database": null },
  "devops": "aws",
  "roleStatus": { "client": "not-yet-mapped", "server": "not-yet-mapped", "webApps": "not-yet-mapped", "database": "not-yet-mapped" },
  "docs": "docs",
  "templates": "templates",
  "capabilities": [],
  "commandOverrides": "commands"
}
EOF

cat > "$BR/adapter/index.js" <<EOF
/** $ID stack adapter — scaffolded stub. Implement the contract in
 *  root/docs/OTTO_ENGINE_AND_ADAPTERS.md. Map IR types + emit into role slots. */
export const adapter = {
  describe() {
    return {
      id: '$ID',
      displayName: '$DISPLAY',
      roles: { client: null, server: null, webApps: null, database: null },
      capabilities: [],
      roleStatus: { client: 'not-yet-mapped', server: 'not-yet-mapped', webApps: 'not-yet-mapped', database: 'not-yet-mapped' },
      devops: 'aws',
    };
  },
  // Implement as the stack matures:
  // mapFieldType(irType) {}
  // generateFeature(ctx) {}
  // generatePartial(ctx, parts) {}
  // runCodegen(ctx, targets) {}
  // preflight(ctx, scope) {}
};
export default adapter;
EOF

cat > "$BR/docs/${ID}_OVERVIEW.md" <<EOF
# $ID — overview (stub)

Status: scaffolded. All roles are "not yet mapped".
Fill in the stack, implement the adapter, and update pattern.config.json roleStatus.
See root/docs/OTTO_CODE_PATTERN_PROTOCOL.md.
EOF

echo "✅ scaffolded pattern: $BR"
echo "   next: implement adapter/index.js and set stack + roleStatus in pattern.config.json"
