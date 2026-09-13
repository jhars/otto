---
description: {{DESCRIPTION}}
---

# otto-scope-tracker-stop

**Active stack:** {{STACK_SUMMARY}}
**Pattern:** {{PATTERN}} (resolved from otto.config.json)

Stop timing a task/process and record its **measured duration**. This is the **stop** half
of the otto-scope feedback loop; it finalizes an entry started by
`/otto-scope-tracker-start`.

## Expected input
The prompt must contain the **name** and **description** of the process being scoped — use
the same name that was given at start so the two can be matched. If the prompt has no
identifiable name, ask for it before writing anything.

## Where the data lives
The same shared index file in the **otto root directory**:

    <otto-root>/scope-tracker/scope-index.json

## How to run
1. Resolve `<otto-root>` (same method as `/otto-scope-tracker-start`) and read
   `<otto-root>/scope-tracker/scope-index.json`.
2. Find the matching `active` entry by name (most recent if several match). If none is
   found, still create a `completed` entry — with `startedAt: null` and a note that the
   start was missing — rather than failing silently.
3. Compute `stoppedAt` = the current time (ISO 8601) and
   `durationMinutes` = `stoppedAt` − `startedAt`. Merge any richer `description` supplied
   in this prompt.
4. Move the entry from `active` into `completed` with `stoppedAt` and `durationMinutes`,
   removing it from `active`. Write the file back.
5. Report the elapsed time to the user in a human-friendly form. If the entry carried an
   `estimate`, compare actual vs. estimate and state the delta — that is the calibration
   signal future `/otto-scope` runs should learn from.

## MCP tools this command drives
{{TOOLS_LIST}}

## Context loaded for this command
{{DOCS_LIST}}

## Constraints
Apply `root/docs/OTTO_CONSTRAINTS.md` (never auto-commit, never auto-migrate, never edit
generated files, respect role isolation). Writing/updating the scope-tracker index file is
the intended action of this command; make no other changes.
