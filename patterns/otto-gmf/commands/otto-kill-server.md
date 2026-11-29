---
description: Stop stale server dev processes.
---

# otto-kill-server

**Active stack:** {{STACK_SUMMARY}}
**Pattern:** {{PATTERN}} (resolved from otto.config.json)

Stop stale server dev processes.

## MCP tools this command drives
{{TOOLS_LIST}}

## Context loaded for this command
{{DOCS_LIST}}

## How to run
1. Confirm the active stack with `otto_describe_stack` (the MCP engine loads the {{PATTERN}} adapter).
2. Follow the agnostic workflow in `root/docs/OTTO_WORKFLOWS.md`; the adapter emits stack-specific code.
3. The engine returns a **dry-run file plan** by default — present it and get approval before writing.

## GMF (otto-gmf only)
```bash
bash $OTTO_HOME/patterns/otto-gmf/scripts/kill-server.sh
```

Stops the Apollo port, TypeScript watch, codegen watch, and nodemon for the server role name from `otto.config.json`.

## Constraints
Always apply `root/docs/OTTO_CONSTRAINTS.md` (never auto-commit, never auto-migrate, never edit generated files, respect role isolation). One shell command per fenced block.
