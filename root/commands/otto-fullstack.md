---
description: Build or update a full data-pipeline feature across role slots
---

# otto-fullstack

**Active stack:** {{STACK_SUMMARY}}
**Pattern:** {{PATTERN}} (resolved from otto.config.json)

> Role-aware: run `otto_describe_stack` first and load `root/docs/OTTO_FOLDER_TAXONOMY.md`
> so generated code lands in the correct role slot for the active stack.

Build or update a full-stack data-pipeline feature (source -> API/contract -> consuming UI)
using the agnostic engine. The {{PATTERN}} adapter turns the IR into concrete code.

## When to use
- NEW: a new data-pipeline (entity/model + API type/handler + client operation/hook).
- UPDATE: fill a gap in an existing pipeline (missing field, missing wiring).

## Phase 1 — Plan
1. Ask what data the feature needs / what action it performs.
2. `otto_start_feature({ description, entityName?, role? })`.
3. Present a plan (fields, affected role slots, whether migrations are needed). Wait for approval.

## Phase 2 — Model the IR
- `otto_add_field` for each field (abstract IR types: ID_UUID, STRING, INT, ENUM, FK_UUID, ...).
- `otto_add_relationship` as needed.
- `otto_preview_schema` -> `otto_confirm_schema({ confirm: true })`.

## Phase 3 — Generate (dry-run first)
- `otto_generate({ dryRun: true })` returns a file plan into role slots. Present it.
- On approval, write the files. Then `otto_run_codegen` for the adapter's codegen steps.

## Phase 4 — Wire & verify
- Connect new code to consumers following sibling patterns in the same role slot.
- Run the stack's type-check/lint. Approve migrations via `otto-migrate-approve` (never auto-run).

## MCP tools this command drives
{{TOOLS_LIST}}

## Context loaded for this command
{{DOCS_LIST}}

## Constraints
Apply `root/docs/OTTO_CONSTRAINTS.md`: plan before writing, never auto-migrate, never
auto-commit, never edit generated files, respect role isolation.
