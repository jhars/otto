---
description: {{DESCRIPTION}}
---

# otto-meeting-tasks

**Active stack:** {{STACK_SUMMARY}}
**Pattern:** {{PATTERN}} (resolved from otto.config.json)

> Role-aware: run `otto_describe_stack` and follow `root/docs/OTTO_MEETINGS.md` (Deduction).
> This command does not record and does not build. It rewrites the task list from a brief
> that already exists.

Use this when the user wants the tasks restated without capturing again. A normal meeting
does not need this command: `/otto-meeting-notes` with `stop` already writes the tasks.

## Output folder

Tasks and the resume plan are published in every Otto project to
`otto.local/information/meetings/` (next to `otto.config.json`):

- `<id>-tasks.md`
- `PLAN_<id>.md`

When you show the tasks, include a markdown link to that folder as a `file://` URL so
it opens in the system file explorer. Do not launch the explorer yourself.

## How to run
1. Resolve `<otto-home>` from `.cursor/mcp.json` (parent of `root/engine` in the
   `otto-engine` args). Run:

```bash
node <otto-home>/cli/otto.js meeting status
```

2. Pick the session the user named, otherwise the latest session that has `brief.md`.
   If the brief is missing, run the `/otto-meeting-brief` steps for that session first
   (read the transcript and visual cues, write the brief), then continue. If there is
   no session, ask the user to capture or ingest one. Do not invent tasks from nothing.
3. Read `brief.md`. Re-read the transcript only to resolve an ambiguous requirement,
   and only inside the notes window from `meeting-window.md` when that file exists.
4. Run `otto_describe_stack`. Inspect the files each task would touch so role slots and
   app folders are real paths in this repo.
5. Rewrite:
   - `<session>/tasks.md` under `.otto/meetings/`
   - `otto.local/information/meetings/<id>-tasks.md`
   - `otto.local/information/meetings/PLAN_<id>.md`
   using the task schema in `OTTO_MEETINGS.md`. Order by dependency (data, then server,
   then client or webApp). One `/otto-*` prompt per task.
6. Show the task titles in order and a markdown `file://` link to
   `otto.local/information/meetings/`. Offer the first prompt. Do **not**
   execute it, estimate it (`/otto-scope`), or start the scope tracker unless the user
   asks. Do not write application code or commit.

## MCP tools this command drives
{{TOOLS_LIST}}

## Context loaded for this command
{{DOCS_LIST}}

## Constraints
Always apply `root/docs/OTTO_CONSTRAINTS.md`. This command only rewrites meeting tasks
and the active build plan file.
