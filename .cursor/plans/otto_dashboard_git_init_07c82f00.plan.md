---
name: otto dashboard git init
overview: "Add three framework-level features to otto: (1) a localhost system dashboard that charts every app/database (local + remote) with status and logs, (2) a project-wide git-mode setting (universal repo vs per-app repos) chosen at setup, and (3) an `otto` terminal CLI with an interactive `otto init` that mirrors the GMF setup flow and is engine/agent-assisted."
todos:
  - id: cli-foundation
    content: "Create otto root package.json (bin: otto) + cli/otto.js dispatcher + tools/install-otto-cli.sh (npm link / symlink fallback)"
    status: pending
  - id: config-schema
    content: "Extend otto.config.schema.json + shared writeConfig: add description, git.mode, per-app apps/status (local+remote)"
    status: pending
  - id: init-command
    content: "Build cli/commands/init.js interactive setup (mirror GMF create.js): prompts, writes config, runs otto-install, scaffolds roles, emits SETUP_PLAN.md; register otto-init"
    status: pending
  - id: git-mode
    content: "Build cli/lib/gitMode.js: universal (root repo) vs per-app (repo per app dir) applied during init; otto-git-commit respects mode"
    status: pending
  - id: engine-eventlog
    content: Add root/engine/src/util/eventLog.js and wire minimal event/error logging into engine server.js (.otto/events.log)
    status: pending
  - id: dashboard
    content: Build dashboard/server.js (http + /api/system,/status,/logs SSE,/transactions) + public/ vanilla SPA with status chart, logs, placeholders; otto dashboard launcher
    status: pending
  - id: docs
    content: Add OTTO_CLI.md, OTTO_DASHBOARD.md, git-modes docs; update README quick start
    status: pending
  - id: validate
    content: "Validate in scratch: otto init (both git modes), dashboard endpoints/status/logs, global otto command via npm link + symlink"
    status: pending
isProject: false
---

# Otto: Dashboard, Git Modes, and `otto init` CLI

Three new framework features. All work stays inside `/Users/newmac/dev/otto`; existing projects (laxapp, GMF source, the open workspace) are never modified. This plan builds on the companion auto-detect plan (`otto init` reuses stack detection).

## Assumptions (stated so you can correct at confirm)
- Dashboard stack = dependency-light: Node built-in `http` server + a static vanilla-JS single page (no framework/build). Data-only with graphical placeholders now; layout later.
- The `otto` command is made available in the terminal via a global CLI (npm `bin` + `npm link`, with a PATH/symlink fallback) so `otto <cmd>` works like a framework tool.
- Git "per-app" mode = independent git repos inside each app folder (root left un-versioned or ignoring app dirs). Git submodules noted as a future option.
- "Agentic AI within init" = `otto init` is deterministic for prompts + scaffolding, but calls the otto engine programmatically (stack detection + `adapter.describe`) and emits an agent hand-off file (`SETUP_PLAN.md`) the Cursor agent can continue. Can be deepened later.

## Shared foundation: the `otto` CLI (enables Features 2 and 3)

```mermaid
flowchart LR
    Term["terminal: otto &lt;cmd&gt;"] --> CLI["cli/otto.js (bin)"]
    CLI --> Init["init (interactive setup)"]
    CLI --> Dash["dashboard (localhost)"]
    CLI --> Detect["detect / install / create"]
    Init --> Cfg["otto.config.json (+ git.mode, apps, remote/local)"]
    Init --> Engine["otto engine (detect + describe)"]
    Init --> Agent["SETUP_PLAN.md agent hand-off"]
    Dash --> Cfg
    Dash --> Probe["status prober + events.log"]
```

- New `otto/package.json` (root) with `"bin": { "otto": "cli/otto.js" }`.
- New `otto/cli/otto.js`: dispatcher for `init | dashboard | detect | install | create | help` (mirrors [.backup .../bin/gmf.js](/Users/newmac/dev/otto/.backup/gmf-20260708/engine/bin/gmf.js)).
- Install path: `npm link` in `otto/` (documented), plus a `tools/install-otto-cli.sh` that symlinks `cli/otto.js` into a PATH dir as a fallback. This is the "terminal shortcut that recognizes otto commands."

## Feature 3: `otto init` (do this first; Features 1 and 2 consume its config)
New `otto/cli/commands/init.js` (readline prompts, mirrors [cli/create.js](/Users/newmac/dev/otto/.backup/gmf-20260708/engine/cli/create.js)). Prompts:
- Project name + description
- Project type (fullstack / mobile+server / webapp / server+db)
- Tech Stack: choose a pre-existing CODE (e.g. GMF / XPANG; detection can suggest), create a new one, none (start without a stack), or “I will add project folders to the server/client/webapp directories and you can auto-detect”
- Roles: server / client / webApp directory names (planted into `server/`, `client/`, `webApps/` per [OTTO_FOLDER_TAXONOMY.md](/Users/newmac/dev/otto/root/docs/OTTO_FOLDER_TAXONOMY.md))
- Local endpoints (host/port) — not prompted; fixed defaults written for the dashboard (editable in otto.config.json)
- Database (type, name, local/remote)
- Git mode (universal vs per-app) - Feature 2
Then it:
1. Writes `otto.config.json` (extended schema below) via a shared `writeConfig` helper.
2. Runs the existing installer [tools/otto-install.sh](/Users/newmac/dev/otto/tools/otto-install.sh) to resolve commands + wire `.cursor/mcp.json` (adds the `otto-engine` MCP server) and creates `.cursor/hooks.json` with pattern `^/otto-.*` pointing at [root/hooks/otto-hook.js](/Users/newmac/dev/otto/root/hooks/otto-hook.js).
3. Scaffolds role folders from `branches/<branch>/templates` (GMF templates already vendored; XPANG stubbed).
4. Applies the chosen git mode (Feature 2).
5. Emits `SETUP_PLAN.md` (agent hand-off) summarizing detected stack + next agent steps.
- Register `otto-init` in [OTTO_COMMAND_REGISTRY.json](/Users/newmac/dev/otto/root/docs/OTTO_COMMAND_REGISTRY.json) as a terminal command (documents that it runs `otto init`, not an AI chat command), with a marquee `root/commands/otto-init.md` describing the terminal usage.

## Feature 2: git-mode setting
- Extend [otto.config.schema.json](/Users/newmac/dev/otto/otto.config.schema.json) with:
  - `git: { mode: "universal" | "per-app" }`
- New `otto/cli/lib/gitMode.js`:
  - `universal`: `git init` at project root; single root `.gitignore`.
  - `per-app`: `git init` inside each resolved app dir (`server/<app>`, `client/<app>`, `webApps/<app>`); per-app `.gitignore`; root `.gitignore` lists the app dirs to avoid nested-repo confusion; print guidance on the tradeoffs.
- Chosen during `otto init` (required question, since the user noted complications) and persisted; `otto-git-commit` behavior reads `git.mode` to operate at root vs per-app.

## Feature 1: localhost system dashboard
New `otto/dashboard/`:
- `server.js` - Node built-in `http` server (`otto dashboard` launches it, opens `http://localhost:4599`). Endpoints:
  - `GET /api/system` - reads `otto.config.json` + `branches/*/branch.config.json` `describe()` to list every app by role (client/server/webApps/database), local vs remote.
  - `GET /api/status` - probes: TCP connect for local ports, HTTP ping (health path) for remote URLs, db reachability - returns on/off/connected per app.
  - `GET /api/logs` (SSE) - tails `.otto/events.log`.
  - `GET /api/transactions` - placeholder feed (data-transaction log), stubbed now.
- `public/index.html` + `app.js` + `styles.css` - vanilla SPA: a system chart (grid of app cards with colored status dots), a logs panel, and a transactions panel. Graphical placeholders only; polls `/api/status`, subscribes to `/api/logs`.
- Engine logging hook: add `root/engine/src/util/eventLog.js` that appends structured events (tool calls, errors, generation) to `<repo>/.otto/events.log`; wire minimal calls in [root/engine/src/server.js](/Users/newmac/dev/otto/root/engine/src/server.js) so the dashboard shows real engine data + errors.
- Config additions consumed here: per-app `status: { local?: { host, port, healthPath }, remote?: { url, healthPath } }` (defaults written by `otto init`; editable in config).

## Config schema changes (single source)
Extend [otto.config.schema.json](/Users/newmac/dev/otto/otto.config.schema.json) and the writer:
- `description: string`
- `git: { mode: "universal"|"per-app" }`
- `apps: { <role>: [ { name, dir, status: { local?, remote? } } ] }` (or per-role objects) - powers the dashboard chart and status probes.

## Docs
- New `root/docs/OTTO_CLI.md` (the `otto` terminal command + `otto init` flow + install), `root/docs/OTTO_DASHBOARD.md`, and a git-modes section.
- Update [README.md](/Users/newmac/dev/otto/README.md) Quick start: `npm link` then `otto init`, then `otto dashboard`.

## Validation (scratch project under otto/.scratch, deleted after)
- `otto init` non-interactive (flags/defaults) creates a project dir with `otto.config.json`, `.cursor/commands` + `mcp.json` + `hooks.json`, scaffolded role folders, and `SETUP_PLAN.md`.
- Git mode: verify `universal` yields one root repo; `per-app` yields a repo per app dir.
- Dashboard: launch `otto dashboard` against the scratch project; confirm `/api/system` lists apps, `/api/status` returns statuses (mark unreachable as off), `/api/logs` streams an engine event written to `.otto/events.log`.
- Confirm the global `otto` command resolves after `npm link` (and via the symlink fallback).

## Out of scope (future)
- Dashboard visual/layout polish (explicitly deferred by the user).
- Real data-transaction capture (placeholder now).
- Git submodule variant of per-app mode; multi-app-per-slot dashboards.
- Deep agentic init (auto-running the Cursor agent end-to-end) beyond the `SETUP_PLAN.md` hand-off.