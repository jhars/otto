---
description: Refer to an Ottoline tube: a saved OttoLine session connected to an Otto-framework Cursor project, the channel used to communicate with that Cursor codebase. The prompt after /otto-tube refers to that tube. Read-only unless the prompt asks for a change.
---

# otto-tube

**Active stack:** unresolved (no active pattern)
**Pattern:** unresolved (resolved from otto.config.json)

The prompt that follows **`/otto-tube`** refers to an Ottoline **tube**.

## What a tube is
A **tube** is a saved OttoLine session connected to an Otto-framework Cursor project
(`/otto-framework` × Cursor). It is the channel you communicate through to that Cursor
codebase: the saved session on one end, the project's Cursor workspace on the other.

- **`/ottoline`** — the OttoLine application (console, editor, shell, desktop window).
- **`/otto-framework`** — the Otto install the project is bound to.
- **`/otto-tube` (this command)** — one saved session that joins those two.

A tube is not a shell pipe, a network socket, or a CI job.

## What the prompt means
Read the rest of the prompt as referring to that tube:

- Which saved OttoLine session (a name or path the user gives, or **this** project's
  session when they do not name another).
- Which Otto-framework Cursor project it is connected to (this repo when they do not
  name another: the folder that contains `otto.config.json`, opened in Cursor).
- What to say or do through that channel.

When the prompt is only `/otto-tube`, identify the tube for this Cursor project and
stop. Do not invent a session id, a transcript, or a saved-session file that is not
on disk.

## How to run
1. Confirm the active stack with `otto_describe_stack` so the tube is grounded in this
   project's adapter and role slots.
2. Restate the tube in one or two sentences: saved OttoLine session ↔ this
   Otto-framework Cursor project, and the channel that implies.
3. Carry out the prompt as communication through that tube (read the codebase, answer,
   or plan against this project).
4. Changing OttoLine itself is `/otto-tooling` in the toolkit repo. A project-local
   command that mentions a tube is `/otto-local-tool`; it must point at `/otto-tube`
   and must not create another command named `otto-tube`.

## MCP tools this command drives
- `otto_describe_stack`

## Context loaded for this command
- CRITICAL: root/docs/OTTO_OTTOLINE_ARCHITECTURE.md
- CRITICAL: root/docs/OTTO_VOCABULARY.md
- HIGH: root/docs/OTTO_CONTEXT_INDEX.md
- HIGH: root/docs/OTTO_FOLDER_TAXONOMY.md

## Constraints
Always apply `root/docs/OTTO_CONSTRAINTS.md` (never auto-commit, never auto-migrate,
never edit generated files, respect role isolation, split shell previews into one
copy-pasteable command per block). This command is read-only orientation unless the
prompt explicitly requests a change in the connected codebase.
