---
description: {{DESCRIPTION}}
---

# otto-scope-tracker-start

**Active stack:** {{STACK_SUMMARY}}
**Pattern:** {{PATTERN}} (resolved from otto.config.json)

Start timing a real task/process so otto can learn how long work **actually** takes. This
is the **start** half of the otto-scope feedback loop; pair it with
`/otto-scope-tracker-stop`.

## Expected input
The prompt must contain the **name** and a short **description** of the process being
scoped, for example:
- `name: partner invite flow — description: server model + API + admin UI wiring`, or
- a free-text line where the leading phrase is the name and the rest is the description.

If the prompt has no identifiable name/description, ask for it before writing anything.

## Where the data lives
A single shared index file in the **otto root directory** (the toolkit root — the parent
of the `root/engine` path referenced by the `otto-engine` server in this repo's
`.cursor/mcp.json`):

    <otto-root>/scope-tracker/scope-index.json

It aggregates across every otto project on this machine, so the dataset grows no matter
which repo you run from. The schema is intentionally loose (an `active` array and a
`completed` array); add fields whenever they are useful.

## How to run
1. Resolve `<otto-root>` from `.cursor/mcp.json` (take the `otto-engine` command args and
   strip the trailing `/root/engine/src/index.js`). Ensure
   `<otto-root>/scope-tracker/scope-index.json` exists; create it with empty `active` and
   `completed` arrays if missing.
2. Capture context: the project name (from `otto.config.json`) and the active stack
   (`otto_describe_stack`). If a prior `/otto-scope` estimate exists for this task, record
   it as `estimate` so the stop step can compare actual vs. estimate.
3. Build the entry:
   - `id` — slug of the name plus a compact start timestamp,
   - `name`, `description` (from the prompt),
   - `project`, `stack`, and optional `roles`,
   - `startedAt` — the current time (ISO 8601),
   - optional `estimate`, `notes`.
4. If an `active` entry with the same name already exists, warn and ask whether to replace
   it or keep both — do not silently duplicate.
5. Append the entry to `active`, write the file back, and confirm to the user: the name,
   the `id`, and the start time.

## MCP tools this command drives
{{TOOLS_LIST}}

## Context loaded for this command
{{DOCS_LIST}}

## Constraints
Apply `root/docs/OTTO_CONSTRAINTS.md` (never auto-commit, never auto-migrate, never edit
generated files, respect role isolation). Writing/updating the scope-tracker index file is
the intended action of this command; make no other changes.
