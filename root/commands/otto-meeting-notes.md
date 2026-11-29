---
description: {{DESCRIPTION}}
---

# otto-meeting-notes

**Active stack:** {{STACK_SUMMARY}}
**Pattern:** {{PATTERN}} (resolved from otto.config.json)

> Role-aware: when a session stops or a video is ingested, run `otto_describe_stack` and follow
> `root/docs/OTTO_MEETINGS.md` so the brief and tasks map onto this project's role slots.
> While capture is running, do not sit in the meeting and do not watch the screen.

Record the whole desktop, the system audio mix, and the microphone for **this** Otto project,
then turn that session into a brief and agent-ready tasks. Do not ask which meeting app is
open. Zoom, Teams, Meet, Slack, Discord, Webex, FaceTime, a browser share, and a local video
are the same capture.

This command does **not** write application code, run migrations, or commit.

## Output folder

Every Otto project publishes the brief, the tasks, and the plan to the same folder,
next to `otto.config.json`:

`otto.local/information/meetings/`

- `<id>-brief.md` — brief
- `<id>-tasks.md` — tasks
- `PLAN_<id>.md` — resume plan

The capture workspace (audio, frames, transcript) stays in `.otto/meetings/<id>/`.
When you tell the user where the output is, include one markdown link to the absolute
`publish.dir` as a `file://` URL. That link opens the folder in the system file
explorer. Do not launch the explorer yourself.

## Resolve the CLI

`<otto-home>` is the toolkit root: the parent of the `root/engine` path in this repo's
`.cursor/mcp.json` (`otto-engine` args, strip the trailing `/root/engine/src/index.js`).
Run the CLI from the project that contains `otto.config.json` (the workspace root is fine
when that file is here or in a parent).

One command per block. Do not chain them.

```bash
node <otto-home>/cli/otto.js meeting start
```

```bash
node <otto-home>/cli/otto.js meeting stop
```

```bash
node <otto-home>/cli/otto.js meeting status
```

```bash
node <otto-home>/cli/otto.js meeting ingest /absolute/path/to/video.mp4
```

Read the final stdout line that starts with `OTTO_MEETING_JSON `. That object is the result.
`--profile full` only when the user explicitly asks for a continuous screen recording.
`--dir` only when the workspace is not the Otto project.

## No arguments — start now

1. Run `meeting start`. Do not ask which app, display, or audio device to use.
2. If the JSON `action` is `needs-deduction`, do not start a recording. The capture already
   stopped itself after the idle limit. Follow the deduction steps below using the paths in
   that JSON (`meeting-window.md` is already written). Tell the user the session id, that it
   stopped after idle, and the notes window from `meetingWindow`.
3. If the JSON `ok` is false, show the `message` and stop. A missing Screen Recording or
   Microphone grant is fixed in System Settings for the `otto-capture` helper, then start
   again. Do not invent another capture method.
4. Tell the user recording has started: session id, that every display plus system audio and
   the microphone are being saved under `.otto/meetings/`, and the cap from the JSON.
   Include the one-time consent `message` when it is present. Tell them the capture stops
   itself after `idleMinutes` with no meeting on screen and no keyboard, pointer, screen,
   or audio activity, and that the brief will cover the meeting window rather than that
   idle tail.
5. Return. Do not wait for the meeting to end. Do not poll status in a loop.

## `stop` — capture, then deduce in this turn

1. Run `meeting stop` (add `--id` only if the user named a session).
2. When `ok` is false, show the message and stop.
3. Read `paths.meetingWindow`, then `paths.transcript` and `paths.visualCues` in full. If a
   file is missing, say so and deduce from whichever file exists. Use only the notes window
   in `meeting-window.md`. Do not turn the idle tail, or time before the meeting was on
   screen, into requirements. If `meetingWindow.basis` is `last-activity`, say in
   Inferences that the end is the last activity because no meeting window was identified.
4. Run `otto_describe_stack`. Use the session manifest's project snapshot plus the live stack.
   The work belongs to this repo unless the transcript or on-screen text names another system.
5. Write the brief, the tasks, and the plan file exactly as `OTTO_MEETINGS.md` **Deduction**
   specifies:
   - `<session>/brief.md` and `<session>/tasks.md` under `.otto/meetings/`
   - `publish.brief`, `publish.tasks`, and `publish.plan` from the JSON, all inside
     `publish.dir` (`otto.local/information/meetings/`). Create that folder if it is missing.
6. Show the user the decisions, the task titles in order, and a markdown link to
   `publish.dir` as a `file://` URL so it opens in the system file explorer.
   Offer the first `/otto-*` prompt. Do **not** execute it, write feature code, or commit.

System-audio lines are playback. Microphone lines are the local speaker. Do not turn one
sentence that appears in both tracks into two requirements. On-screen text is evidence for
names, tickets, and UI that speech skipped. Inferences stay in the inferences section.

## `status`

Run `meeting status` and report whether a capture is active, used bytes versus the cap, and
which sessions have `rawPurged`. Do not start or stop anything.

## `ingest <video>`

The user supplied a video path (absolute, or relative to the project). Run `meeting ingest`
with that path. Then follow the same deduction steps as `stop` (read the new transcript and
visual cues, write brief, tasks, and the plan file). This is the test path and needs no
Screen Recording permission. `ffmpeg` must be on `PATH`.

## MCP tools this command drives
{{TOOLS_LIST}}

## Context loaded for this command
{{DOCS_LIST}}

## Constraints
Always apply `root/docs/OTTO_CONSTRAINTS.md` (never auto-commit, never auto-migrate, plan
before multi-file feature work, respect role isolation). Starting or stopping a meeting
session and writing the brief, tasks, and plan file is the intended action. Do not modify
application source in this command.
