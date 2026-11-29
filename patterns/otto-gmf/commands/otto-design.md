---
description: Design-to-code or code-to-design for the GMF client.
---

# otto-design

**Active stack:** {{STACK_SUMMARY}}
**Pattern:** {{PATTERN}} (resolved from otto.config.json)

Design-to-code or code-to-design for the GMF client.

## MCP tools this command drives
{{TOOLS_LIST}}

## Context loaded for this command
{{DOCS_LIST}}

## How to run
1. Confirm the active stack with `otto_describe_stack` (the MCP engine loads the {{PATTERN}} adapter).
2. Follow the agnostic workflow in `root/docs/OTTO_WORKFLOWS.md`; the adapter emits stack-specific code.
3. The engine returns a **dry-run file plan** by default — present it and get approval before writing.

## GMF (otto-gmf only)
Use the engine design tools (`otto_set_design`, `otto_extract_design`, `otto_design_to_code`, `otto_code_to_design`). Ask which workflow: Figma to React Native, React Native to Figma, or describe-to-build. Do not start the retired gql-generator server.

## Constraints
Always apply `root/docs/OTTO_CONSTRAINTS.md` (never auto-commit, never auto-migrate, never edit generated files, respect role isolation). One shell command per fenced block.
