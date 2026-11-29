---
description: Refer to the standalone OttoLine application — the terminal-first unified agent console (Cursor + Claude agents behind one control surface, a built-in editor, and shell) that runs alongside this Otto project, plus its Electron desktop shell for free use of Cmd / Cmd+Shift shortcuts. Orients to what OttoLine is, where it lives, and how to build and run it (`otto ottoline`); read-only unless the prompt explicitly asks to change OttoLine (which is framework/tool work).
---

# ottoline

**Active stack:** {{STACK_SUMMARY}}
**Pattern:** {{PATTERN}} (resolved from otto.config.json)

Refer to the **standalone OttoLine application** — the Otto unified agent console that
runs *alongside* this Otto project. Use this command to orient yourself (or the user) to
what OttoLine is, how it relates to this project, and how to build and run it. This is a
**read-only pointer** command: it does not modify OttoLine or this project unless the
prompt explicitly asks for a change (and changing OttoLine itself is framework/tool work —
see "Changing OttoLine" below).

## What OttoLine is
OttoLine is a terminal-first **unified agent console** for Otto projects. One command line
blends three surfaces behind a single control surface:

- **AI agents** — Cursor agents (via `@cursor/sdk`) and an external **Claude** agent (your
  Anthropic API key), with one identical control surface: model picker + effort / max-mode /
  streaming / context. Claude appears as "just another agent" beside the Cursor agents.
- **A text editor** — a built-in buffer with friendly auto-pairing of quotes/brackets,
  bracket matching, selection, copy/cut/paste, and Sublime-style case transforms.
- **A shell** — one-off `!cmd` runs plus a drop-to-`$SHELL` mode.

File references in agent responses become keyboard-selectable links that open the exact
`file:line` in the running Cursor IDE. OttoLine reaches the `otto-engine` MCP server, so both
agents can call Otto's `otto_*` tools inside this project.

It also ships an **Electron desktop shell** that runs the same console inside a window it
controls, so Cmd / Cmd+Shift shortcuts (which a hosted terminal always swallows) work
freely — delivered to the console over a dedicated control channel.

## Relationship to this Otto project
OttoLine is **standalone** but project-aware: it runs against an Otto project (this repo by
default), discovering `otto.config.json` and the engine so its agents operate with the
project's stack and `otto_*` tools. `otto init` can wire a per-project OttoLine instance
(`.otto/ottoline.json` defaults + a `.otto/ottoline` launcher) so a configured console is
one command away.

## How to build and run it
Prefer the Otto CLI from the project root:

```bash
otto ottoline
```

Or use the generated per-project launcher when present:

```bash
.otto/ottoline
```

For the desktop shell (free Cmd / Cmd+Shift shortcuts), build and launch it from the
OttoLine package:

```bash
npm run app:dev
```

OttoLine reads `ANTHROPIC_API_KEY` (Claude) and `CURSOR_API_KEY` (Cursor) from the
environment or `~/.config/ottoline/config.json`; providers without a key are hidden from the
model picker. Secrets are never written into the project.

## Tube
A saved OttoLine session connected to an Otto-framework Cursor project is a
**tube** (`/otto-tube`): the channel used to communicate with that Cursor codebase.
This command orients to the OttoLine application. When the prompt refers to a tube,
use `/otto-tube`.

## Changing OttoLine
OttoLine is part of the Otto toolkit (it lives in the Otto install under `tools/ottoline`).
Treat edits to OttoLine itself as **framework/tool work**: do it in the Otto toolkit repo via
`/otto-tooling`, not as a per-project change here. In an application project, this command is
for orientation and for building/running the console — not for modifying its source.

## MCP tools this command drives
- `otto_describe_stack`

## Context loaded for this command
- CRITICAL: root/docs/OTTO_OTTOLINE_ARCHITECTURE.md
- HIGH: root/docs/OTTO_OTTOLINE_NATIVE_UI.md
- HIGH: root/docs/OTTO_CLI.md
- HIGH: root/docs/OTTO_CONTEXT_INDEX.md

## How to run
1. Confirm the active stack with `otto_describe_stack` so OttoLine's agents are grounded in
   this project (the MCP engine loads the {{PATTERN}} adapter).
2. Summarize what OttoLine is and how it runs alongside this project (sections above).
3. If the user wants to launch it, give the exact command for their context (`otto ottoline`,
   `.otto/ottoline`, or the desktop `npm run app:dev`).
4. If the user wants to change OttoLine, route the work to `/otto-tooling` in the Otto toolkit
   repo (`tools/ottoline`), not to this project.

## Constraints
Always apply `root/docs/OTTO_CONSTRAINTS.md` (never auto-commit, never auto-migrate, never
edit generated files, respect role isolation, split shell previews into one copy-pasteable
command per block). This command is read-only orientation unless the prompt explicitly
requests a change; never promote per-project tweaks of OttoLine into the Otto toolkit root
except via `/otto-tooling`.
