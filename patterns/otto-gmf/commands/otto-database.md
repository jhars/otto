---
description: General data-layer work for the GMF Postgres server.
---

# otto-database

**Active stack:** {{STACK_SUMMARY}}
**Pattern:** {{PATTERN}} (resolved from otto.config.json)

General data-layer work for the GMF Postgres server.

## MCP tools this command drives
{{TOOLS_LIST}}

## Context loaded for this command
{{DOCS_LIST}}

## How to run
1. Confirm the active stack with `otto_describe_stack` (the MCP engine loads the {{PATTERN}} adapter).
2. Follow the agnostic workflow in `root/docs/OTTO_WORKFLOWS.md`; the adapter emits stack-specific code.
3. The engine returns a **dry-run file plan** by default — present it and get approval before writing.

## GMF (otto-gmf only)
Use the server role from `otto.config.json`. Example database name in docs is the app's own database, never a product name.

Status:

```bash
cd "$SERVER_ROOT" && npx sequelize-cli db:migrate:status
```

Inspect a table (example `Todos`):

```bash
psql -U postgres -c '\d "Todos"'
```

Migrations go through `otto-migrate-approve`. Do not run them from this command.

## Constraints
Always apply `root/docs/OTTO_CONSTRAINTS.md` (never auto-commit, never auto-migrate, never edit generated files, respect role isolation). One shell command per fenced block.
