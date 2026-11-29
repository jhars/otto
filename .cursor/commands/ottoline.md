---
description: Refer to the standalone OttoLine application in THIS Otto toolkit repo (tools/ottoline) — the terminal-first unified agent console (Cursor + Claude agents, built-in editor, shell) and its Electron desktop shell for free Cmd / Cmd+Shift shortcuts. Orients to what OttoLine is, where it lives, and how to build and run it; changing OttoLine is framework/tool work via /otto-tooling.
---

# ottoline

**Active stack:** unresolved (no active pattern)
**Pattern:** unresolved (resolved from otto.config.json)

> **Otto toolkit admin command.** This is the admin variant of `/ottoline` for the Otto
> toolkit repository, where OttoLine actually lives. The universal `/ottoline` (registry +
> `root/commands/ottoline.md`) installs into every Otto project; this file replaces it in
> THIS repo so paths point at the real source tree.

Refer to the **standalone OttoLine application** that ships inside this Otto toolkit at
`tools/ottoline`. Use this command to orient to what OttoLine is, where its code and docs
live, and how to build and run it. Read-only orientation unless the prompt explicitly asks
to change OttoLine — and OttoLine changes are **framework/tool work** (`/otto-tooling`), not
an application-project edit.

## What OttoLine is
A terminal-first **unified agent console** for Otto projects. One command line blends three
surfaces behind one control surface:

- **AI agents** — Cursor agents (via `@cursor/sdk`) and an external **Claude** agent
  (Anthropic API), with one identical control surface: model picker + effort / max-mode /
  streaming / context. Claude appears as "just another agent" beside the Cursor agents.
- **A text editor** — auto-pairing of quotes/brackets, bracket matching, selection,
  copy/cut/paste, Sublime-style case transforms.
- **A shell** — one-off `!cmd` runs plus drop-to-`$SHELL`.

File references open the exact `file:line` in the running Cursor IDE, and both agents reach
the `otto-engine` MCP server so they can call every `otto_*` tool in the target project.

An **Electron desktop shell** runs the same console in a window it owns, so Cmd / Cmd+Shift
shortcuts work freely (delivered to the console over a control socket, not the TTY).

## Where it lives (this repo)
- `tools/ottoline/` — the console package (Ink TUI, providers, editor, links, control channel).
- `tools/ottoline/desktop/` — the Electron desktop shell (main / preload / xterm renderer).
- `tools/ottoline/README.md` — usage, shortcuts, and the desktop section.
- `root/docs/OTTO_OTTOLINE_ARCHITECTURE.md` — core + protocol + OS/location-agnostic runtime.
- `root/docs/OTTO_OTTOLINE_NATIVE_UI.md` — the native frontend spec.
- CLI entry: `otto ottoline [dir]` (see `cli/commands/ottoline.js`, dispatched from `cli/otto.js`).
- Project wiring: `otto init` writes `.otto/ottoline.json` defaults + a `.otto/ottoline` launcher.

## How to build and run it
```bash
otto ottoline
```

Desktop shell (free Cmd / Cmd+Shift shortcuts), from `tools/ottoline`:

```bash
npm run app:install
```

```bash
npm run app:dev
```

OttoLine reads `ANTHROPIC_API_KEY` (Claude) and `CURSOR_API_KEY` (Cursor) from the
environment or `~/.config/ottoline/config.json`; providers without a key are hidden. Secrets
are never written into a project.

## Tube
A saved OttoLine session connected to an Otto-framework Cursor project is a
**tube** (`/otto-tube`): the channel used to communicate with that Cursor codebase.
This command orients to the OttoLine application in this toolkit. When the prompt
refers to a tube, use `/otto-tube`.

## Changing OttoLine
Treat edits to OttoLine as toolkit work: use `/otto-tooling` and follow
`root/docs/OTTO_WORKFLOWS.md`. Do not author OttoLine changes as project-local commands.

## MCP tools this command drives
- `otto_describe_stack`

## Context loaded for this command
- CRITICAL: root/docs/OTTO_OTTOLINE_ARCHITECTURE.md
- HIGH: root/docs/OTTO_OTTOLINE_NATIVE_UI.md
- HIGH: root/docs/OTTO_CLI.md
- HIGH: root/docs/OTTO_CONTEXT_INDEX.md

## How to run
1. Confirm the active stack with `otto_describe_stack` to ground OttoLine's agents.
2. Summarize what OttoLine is and point at the real paths above.
3. Give the exact run command for the user's context (`otto ottoline`, `.otto/ottoline`, or
   the desktop `npm run app:dev`).
4. For any change to OttoLine, route to `/otto-tooling` (toolkit work), never a project-local edit.

## Constraints
Apply `root/docs/OTTO_CONSTRAINTS.md` (never auto-commit, never auto-migrate, never edit
generated files, respect role isolation, split shell previews into one copy-pasteable
command per block). Read-only orientation unless the prompt explicitly requests a change.
