---
description: {{DESCRIPTION}}
---

# otto-webApp-createNewApplication

**Active stack:** {{STACK_SUMMARY}}
**Pattern:** {{PATTERN}} (resolved from otto.config.json)

> Role-aware: run `otto_describe_stack` and load `root/docs/OTTO_FOLDER_TAXONOMY.md` so
> the new app lands in `webApps/<folder>` and gets a `/<folder>` pointer command.

Create a new web application as a sibling under `webApps/` (scaffolding + type
integration for the active stack). After the folder exists, otto generates a
slash command named after that folder so the user can refer to the app
directly — especially when `webApps/` already has other apps.

## Expected input
The prompt must name the new application folder (e.g. `admin`, `shop`,
`agenda`). If it does not, ask before writing anything.

## How to run
1. Confirm the active stack and existing `webApps/` inventory with
   `otto_describe_stack`. Do not overwrite a sibling app.
2. Scaffold the new app at `webApps/<folder>` using the active adapter's webApp
   conventions (read 1–2 sibling files / the existing webApp if one is already
   there).
3. Record it on `otto.config.json` (`roles.webApps` / `apps.webApps[]`) and call
   `otto_write_config` so detection + **application pointer commands** refresh.
   That write creates `/<folder>` in `.cursor/commands/<folder>.md`.
4. Present the dry-run file plan (scaffold + config + `/<folder>` command) and
   get approval before writing.

## Application pointer command
Every app folder in `server/`, `client/`, and `webApps/` gets `/<folder-name>`.
After this command finishes, tell the user they can run `/<folder>` to scope
later work to the new web app (and not its siblings).

## MCP tools this command drives
{{TOOLS_LIST}}

## Context loaded for this command
{{DOCS_LIST}}

## Constraints
Always apply `root/docs/OTTO_CONSTRAINTS.md` (never auto-commit, never auto-migrate,
never edit generated files, respect role isolation, split shell previews into one
copy-pasteable command per block). Honor any "not yet mapped" roles reported by the
active adapter. Never promote the generated `/<folder>` command to the otto root.
