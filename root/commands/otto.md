---
description: Start the otto feature builder for the active stack
---

# otto

**Active stack:** {{STACK_SUMMARY}}
**Pattern:** {{PATTERN}} (resolved from otto.config.json)

Start the guided, stack-agnostic feature workflow. The otto MCP engine builds a
framework-neutral IR; the active pattern adapter emits concrete code for {{PATTERN}}.

## Steps
1. Ask the user to describe the feature.
2. Call `otto_start_feature` with the description (and a target `role` if known: client / server / webApps).
3. Add fields with `otto_add_field` (abstract IR types; the adapter maps them to the stack).
4. `otto_preview_schema` -> `otto_confirm_schema`.
5. `otto_generate` (dry-run plan into role slots) -> present -> write on approval.
6. `otto_run_codegen` if the adapter defines it; then wire consumers.

## MCP tools this command drives
{{TOOLS_LIST}}

## Constraints
Apply `root/docs/OTTO_CONSTRAINTS.md`. Never auto-migrate or auto-commit. Honor
"not yet mapped" roles reported by `otto_describe_stack`.
