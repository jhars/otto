---
description: Build the schema visualizer JSON from the server role.
---

# otto-schema-visualizer

**Active stack:** {{STACK_SUMMARY}}
**Pattern:** {{PATTERN}} (resolved from otto.config.json)

Build the schema visualizer JSON from the server role.

## MCP tools this command drives
{{TOOLS_LIST}}

## Context loaded for this command
{{DOCS_LIST}}

## How to run
1. Confirm the active stack with `otto_describe_stack` (the MCP engine loads the {{PATTERN}} adapter).
2. Follow the agnostic workflow in `root/docs/OTTO_WORKFLOWS.md`; the adapter emits stack-specific code.
3. The engine returns a **dry-run file plan** by default — present it and get approval before writing.

## GMF (otto-gmf only)
From the pattern tool, with `PROJECT_ROOT` set to the app repo:

```bash
node $OTTO_HOME/patterns/otto-gmf/tools/schema-visualizer/src/parsers/parseSchema.mjs
```

The parser reads `roles.server` from `otto.config.json` and writes JSON under the tool `public/data` directory. Do not commit another app's schema into the framework.

## Constraints
Always apply `root/docs/OTTO_CONSTRAINTS.md` (never auto-commit, never auto-migrate, never edit generated files, respect role isolation). One shell command per fenced block.
