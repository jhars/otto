---
description: Add or update universal otto knowledge base documentation.
---

# otto-KB

**Active stack:** unresolved (no active pattern)
**Pattern:** unresolved (resolved from otto.config.json)

Add or update universal otto knowledge base documentation.

## MCP tools this command drives
- (no direct MCP tools; this is a context/workflow command)

## Context loaded for this command
- CRITICAL: root/docs/OTTO_CONTEXT_INDEX.md
- CRITICAL: root/docs/OTTO_VOCABULARY.md

## How to run
1. Confirm the active stack with `otto_describe_stack` (the MCP engine loads the unresolved adapter).
2. Follow the agnostic workflow in `root/docs/OTTO_WORKFLOWS.md`; the adapter emits stack-specific code.
3. The engine returns a **dry-run file plan** by default — present it and get approval before writing.

## Constraints
Always apply `root/docs/OTTO_CONSTRAINTS.md` (never auto-commit, never auto-migrate, never edit generated files, respect role isolation, split shell previews into one copy-pasteable command per block). Honor any "not yet mapped" roles reported by the active adapter.
