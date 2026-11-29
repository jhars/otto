---
description: {{DESCRIPTION}}
---

# otto-meeting-brief

**Active stack:** {{STACK_SUMMARY}}
**Pattern:** {{PATTERN}} (resolved from otto.config.json)

> Role-aware: run `otto_describe_stack` and follow `root/docs/OTTO_MEETINGS.md` (Deduction).
> This command does not record. It rewrites the brief for a session that already exists.

Use this when the user wants the plan restated without capturing again. A normal meeting
does not need this command: `/otto-meeting-notes` with `stop` already writes the brief.

## Output folder

The brief is published to `otto.local/information/meetings/<id>-brief.md` in every Otto
project (the directory that contains `otto.config.json`). When you show the brief,
include a markdown link to that folder as a `file://` URL so it opens in the system
file explorer. Do not launch the explorer yourself.

## How to run
1. Resolve `<otto-home>` from `.cursor/mcp.json` (parent of `root/engine` in the
   `otto-engine` args). Run:

```bash
node <otto-home>/cli/otto.js meeting status
```

2. Pick the session the user named (`--id` on a second status is unnecessary: read
   `sessions` in `OTTO_MEETING_JSON`). If they did not name one, use the latest session
   that has a transcript or visual cues. If none exist, ask them to run
   `/otto-meeting-notes` or `ingest` a video. Do not invent a meeting.
3. Read that session's `meeting-window.md`, then `transcript.md` and `visual-cues.md` in
   full, plus the manifest project snapshot. Limit the brief to the notes window. Do not
   turn the idle tail into requirements.
4. Run `otto_describe_stack` and inspect the real files the discussion points at.
5. Rewrite `<session>/brief.md` and the copy at
   `otto.local/information/meetings/<id>-brief.md` using the brief schema in
   `OTTO_MEETINGS.md`. Leave `tasks.md` alone unless the user also asked for tasks
   (that is `/otto-meeting-tasks`).
6. Show the decisions, requirements, and open questions, plus a markdown `file://` link
   to `otto.local/information/meetings/`. Do not write application code or commit.

System audio is playback. The microphone is the local speaker. Do not double-count a
sentence that appears in both. Mark inferences as inferences.

## MCP tools this command drives
{{TOOLS_LIST}}

## Context loaded for this command
{{DOCS_LIST}}

## Constraints
Always apply `root/docs/OTTO_CONSTRAINTS.md`. This command only rewrites the meeting brief.
