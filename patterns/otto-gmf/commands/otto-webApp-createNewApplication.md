---
description: Create a new web application in the webApps role slot.
---

# otto-webApp-createNewApplication

**Active stack:** {{STACK_SUMMARY}}
**Pattern:** {{PATTERN}} (resolved from otto.config.json)

Create a new web application in the webApps role slot.

## MCP tools this command drives
{{TOOLS_LIST}}

## Context loaded for this command
{{DOCS_LIST}}

## How to run
1. Confirm the active stack with `otto_describe_stack` (the MCP engine loads the {{PATTERN}} adapter).
2. Follow the agnostic workflow in `root/docs/OTTO_WORKFLOWS.md`; the adapter emits stack-specific code.
3. The engine returns a **dry-run file plan** by default — present it and get approval before writing.

## GMF (otto-gmf only)
Ask for a kebab-case app name (example: `todo-admin`) and whether to reuse the client Expo credentials.

```bash
bash $OTTO_HOME/patterns/otto-gmf/scripts/create-webapp.sh todo-admin
```

Options: `--expo-init`, `--skip-install`, `--skip-codegen`.

The script reads `roles.webApps` and `roles.client` from `otto.config.json` and copies `patterns/otto-gmf/templates/webapp`.

## Constraints
Always apply `root/docs/OTTO_CONSTRAINTS.md` (never auto-commit, never auto-migrate, never edit generated files, respect role isolation). One shell command per fenced block.
