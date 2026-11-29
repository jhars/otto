---
description: Approve and run a previously presented migration. Never auto-run.
---

# otto-migrate-approve

**Active stack:** {{STACK_SUMMARY}}
**Pattern:** {{PATTERN}} (resolved from otto.config.json)

Approve and run a previously presented migration. Never auto-run.

## MCP tools this command drives
{{TOOLS_LIST}}

## Context loaded for this command
{{DOCS_LIST}}

## How to run
1. Confirm the active stack with `otto_describe_stack` (the MCP engine loads the {{PATTERN}} adapter).
2. Follow the agnostic workflow in `root/docs/OTTO_WORKFLOWS.md`; the adapter emits stack-specific code.
3. The engine returns a **dry-run file plan** by default — present it and get approval before writing.

## GMF (otto-gmf only)
Only after the user has reviewed the migration plan.

1. Migration file lives in the server role `database/migrations/`.
2. Present this command; do not run it until the user approves:

```bash
bash $OTTO_HOME/patterns/otto-gmf/scripts/run-migration.sh
```

3. Log the result under the server role `logs/migration-log.md`.
4. If the schema changed, run `otto_run_codegen` for server then client.
5. Undo, only when asked:

```bash
cd "$SERVER_ROOT" && npx sequelize-cli db:migrate:undo
```

`SERVER_ROOT` is the server role path from `otto.config.json`. Example table name in plans: `Todos`.

## Constraints
Always apply `root/docs/OTTO_CONSTRAINTS.md` (never auto-commit, never auto-migrate, never edit generated files, respect role isolation). One shell command per fenced block.
