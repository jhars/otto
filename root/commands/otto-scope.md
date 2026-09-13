---
description: {{DESCRIPTION}}
---

# otto-scope

**Active stack:** {{STACK_SUMMARY}}
**Pattern:** {{PATTERN}} (resolved from otto.config.json)

> Role-aware: run `otto_describe_stack` and load `root/docs/OTTO_FOLDER_TAXONOMY.md` so
> estimates reflect the correct role slots and tech for the active stack.

Estimate how long a list of tasks will take to implement **against this project's
codebase**. The prompt must contain the tasks (with details); otto-scope grounds each
estimate in the active stack, role slots, and existing code. This is a **read-only
planning pass** — it produces estimates, not code changes.

## Expected input
The prompt should contain the tasks to estimate, for example:
- one task per line / bullet, with any relevant details (target role slot, acceptance
  criteria, constraints, dependencies),
- optionally grouped by feature or role slot.

If the prompt contains **no task list**, ask the user to supply one before estimating —
do not invent tasks.

## How to run
1. Confirm the active stack with `otto_describe_stack` so estimates account for each
   role slot's tech and any "not yet mapped" gaps.
2. For each task, inspect the **relevant code** in the affected role slots (search the
   codebase, read the files/modules the task would touch) to gauge real complexity,
   reuse opportunities, and blast radius.
3. Classify each task's complexity (trivial / small / medium / large / unknown) and note
   the drivers: files touched, new vs. existing patterns, data-layer/migration work,
   cross-role wiring, and test/QA effort.
4. Give each task an estimate as a **range** (e.g. `2–4h`, `1–2d`) plus a confidence
   level (low / medium / high), and list the explicit assumptions and unknowns that
   would move the number.
5. Summarize:
   - a table of `task → estimate → confidence`,
   - a rolled-up **total range**,
   - the suggested order / critical path and dependencies,
   - the biggest risks or blockers (especially "not yet mapped" roles or missing adapter
     capabilities).

## Estimation guidance
- Anchor every estimate in **observed** codebase reality (existing patterns, adapters,
  generated code, test coverage) — not generic guesses.
- Prefer ranges over point estimates; widen the range when confidence is low and say why.
- Separate implementation effort from review / QA / migration effort when it matters.
- Flag tasks that depend on unmapped roles, external services, or ambiguous requirements
  as higher-risk and lower-confidence.

## Feedback loop — calibrate with real data
otto records **measured** durations from past work in a shared scope-tracker index at
`<otto-root>/scope-tracker/scope-index.json` (written by `/otto-scope-tracker-start` and
`/otto-scope-tracker-stop`; `<otto-root>` is the toolkit root — the parent of the
`root/engine` path in this repo's `.cursor/mcp.json`). Before you finalize estimates:
- If that index exists, read it and look for `completed` entries with similar names,
  stacks, or role footprints; use their actual `durationMinutes` to sanity-check and
  calibrate your ranges.
- Call out when a historical actual caused you to adjust an estimate.

After presenting the estimates, remind the user they can run `/otto-scope-tracker-start`
now and `/otto-scope-tracker-stop` when the work is done, so the real duration is captured
and future scoping gets more accurate.

## MCP tools this command drives
{{TOOLS_LIST}}

## Context loaded for this command
{{DOCS_LIST}}

## Constraints
Always apply `root/docs/OTTO_CONSTRAINTS.md` (never auto-commit, never auto-migrate,
never edit generated files, respect role isolation, split shell previews into one
copy-pasteable command per block). otto-scope only estimates — it must not modify files,
run migrations, or commit.
