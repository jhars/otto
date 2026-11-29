---
description: Style and layout updates in the GMF client. No behavior changes.
---

# otto-style

**Active stack:** {{STACK_SUMMARY}}
**Pattern:** {{PATTERN}} (resolved from otto.config.json)

Style and layout updates in the GMF client. No behavior changes.

## MCP tools this command drives
{{TOOLS_LIST}}

## Context loaded for this command
{{DOCS_LIST}}

## How to run
1. Confirm the active stack with `otto_describe_stack` (the MCP engine loads the {{PATTERN}} adapter).
2. Follow the agnostic workflow in `root/docs/OTTO_WORKFLOWS.md`; the adapter emits stack-specific code.
3. The engine returns a **dry-run file plan** by default — present it and get approval before writing.

## GMF (otto-gmf only)
Allowed: colors, type, spacing, StyleSheet, design tokens, layout nesting.
Not allowed: queries, mutations, hooks, navigation, server code.

Conventions: `patterns/otto-gmf/docs/conventions/CLIENT_STYLE_ORGANIZATION.md` and `CLIENT_STYLE_RULES_TABLE.md`. Example component: the todo list screen.

## Constraints
Always apply `root/docs/OTTO_CONSTRAINTS.md` (never auto-commit, never auto-migrate, never edit generated files, respect role isolation). One shell command per fenced block.
