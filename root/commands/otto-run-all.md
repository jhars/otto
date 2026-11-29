---
description: {{DESCRIPTION}}
---

# otto-run-all

**Active stack:** {{STACK_SUMMARY}}
**Pattern:** {{PATTERN}} (resolved from otto.config.json)

> Role-aware: enumerate apps from `otto_describe_stack` / `otto.config.json` `applications[]`
> (server, client, webApps). Skip empty or unmapped role slots.

Ensure **every application** in this otto project has a **healthy** local dev server.
If a process is missing, on the wrong port, tied to the wrong directory, duplicated, or
fails a quick HTTP probe, stop it with the matching `/otto-kill-*` workflow for that role
slot, then start it again.

## Cursor integrated terminals (required)

The developer must be able to **open the same terminals you use** — Terminal panel tabs with
live stdout/stderr, not detached daemons.

When **you** (the agent) start dev servers:

1. Use the **Shell tool** once **per app**, with `working_directory` set to that app's `dir`.
2. Set **`block_until_ms: 0`** so the dev server keeps running in a **background Cursor
   integrated terminal** (the same mechanism used for long-running agent commands today).
3. Set the Shell tool **`description`** (shown as the integrated terminal **title/label**)
   for that background session using this exact pattern:
   **`port: {port} ; app: {appName}`** — resolve the local dev port from `.env`,
   `package.json` scripts, or framework config **before** starting. Use the otto
   **application name** from `applications[]` / `otto.config.json` for `{appName}`
   (e.g. `port: 1337 ; app: strapi_agenda_app2.0`, `port: 3000 ; app: agenda-admin`,
   `port: 4200 ; app: agenda-app-frontend`). Do not guess the port after the fact. If the
   dev command binds a different port than expected, fix the command or env
   so the label matches the listening port.
4. Do **not** use `nohup`, `disown`, `tmux`/`screen` (unless the user explicitly asks), or
   redirect output only to log files under `/tmp`. Those hide the session from the Terminal
   panel.
5. Run the project's normal dev script from `package.json` (or stack-default: Strapi
   `npm run develop`, Next `npm run dev`, Angular `npm run start` / `ng serve`, Vite
   `npm run dev`, etc.). Honor ports from `.env`, `package.json` scripts, or framework
   config — do not assume defaults if the repo overrides them.
6. **Start order:** server (and `/otto-restart-db` or data service only if preflight says
   it is required) → client → each webApp. Wait briefly and probe the server before
   starting consumers when they depend on the API.

If the user runs commands themselves (not via agent Shell), give **one command per fenced
block** per app (constraint #11) and tell them to use **separate** terminal tabs — the
agent path above is preferred so tabs match agent behavior.

## Health check (per app)

Before starting, decide **keep / restart / start**:

| Signal | Action |
| --- | --- |
| Nothing listening on the app's dev port | **Start** in a new background terminal |
| Listener OK, process cwd/command matches this repo's `dir`, HTTP probe succeeds | **Keep** (report URL) |
| Wrong cwd, foreign project, duplicate listeners, or probe fails | **Restart** via `/otto-kill-server`, `/otto-kill-webApp`, or `/otto-kill-client` for that slot, then start |
| User asked to refresh / restart all | **Restart** every app |

Probe examples (adapt port/path): `lsof -nP -iTCP:<port> -sTCP:LISTEN`, `curl -sf -o /dev/null -w "%{http_code}" http://127.0.0.1:<port>/` or stack-specific health paths.

Optional: `otto_preflight({ scope: "all" })` or role scopes when the adapter exposes checks.

## Report back

After all apps are up, summarize in a short table: **app name**, **role**, **port**,
**terminal status** (started / already running / restarted), and **preview URL** (per
OTTO_WORKFLOWS front-end preview rules when applicable).

Remind the user they can focus the Terminal panel (**⌘J**) and move between split panes
(**⌥⌘←** / **⌥⌘→**) or terminal groups (**⇧⌘[** / **⇧⌘]**) to watch each dev server.

## MCP tools this command drives
{{TOOLS_LIST}}

## Context loaded for this command
{{DOCS_LIST}}

## Constraints
Apply `root/docs/OTTO_CONSTRAINTS.md` (never auto-commit, never auto-migrate, never edit
generated files, respect role isolation). Honor any "not yet mapped" roles reported by the
active adapter. Do not kill unrelated processes on shared ports without confirming the
listener belongs to this repo.
