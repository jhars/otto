# Otto Folder Taxonomy (universal)

Otto defines one strict, universal repository taxonomy. **Every** project — regardless
of language or framework — plants its apps into a **role slot**. The *role*, not the
framework, decides placement. An Angular app and a React web app are both web
applications, so both live in `webApps/`.

This taxonomy is shared by all patterns. Only what *fills* a slot changes per pattern
(the adapter decides). Grounded in the reference implementation (LaxApp).

## Role slots
- `client/<app>` — front-of-house **client apps** (mobile/desktop). e.g. React Native/Expo (otto-gmf). A slot may hold **many** apps (`client/laxFan`, `client/kiosk`, …).
- `server/<app>` — **backend/API services**. e.g. Node/Apollo GraphQL (otto-gmf). Multiple APIs belong as siblings under `server/`.
- `webApps/<app>` — **web applications** (admin/management/portals). e.g. React+Vite (otto-gmf) or Angular. Multiple sites/portals belong as siblings under `webApps/`.

Each of those app folders may also own **its own database** (Sequelize, Prisma, Eloquent, SQLite, …) that lives with the app — the data layer is not limited to a single project-wide `database` role. The tech-stack definition lists every app, its purpose, and how it relates to the other apps in the otto project (see [OTTO_STACK_DETECTION.md](./OTTO_STACK_DETECTION.md)).
- `resources/` — toolkit engine artifacts, docs, build plans, templates, tools.
- `infra/` — infrastructure as code (AWS is the only devops target at root).
- `UIDesign/` — design assets and design-tool integration.
- `scripts/` — repo-level scripts.
- `.cursor/` , `.claude/` — installed otto commands + MCP wiring (includes overlays of project-local commands from `.otto/commands/`).
- `.otto/` — per-repo otto state. Not a role slot. Includes engine session/events, the local knowledge base (`.otto/knowledge/`, via `/otto-local-kb`), and project-local commands (`.otto/commands/`, via `/otto-local-tool`). Local commands and local KB are **never** promoted to the otto root.
- `otto.config.json` — declares the active pattern and role slot paths for this repo.

## Extensibility
New role categories can be added later (e.g. `functions/`, `packages/`, `ml/`). A new
role is added to the taxonomy and referenced by `otto.config.json -> roles`. Adapters
opt into roles they support; unsupported roles are reported as "not yet mapped".

## How roles are resolved
`otto.config.json` maps each role to a path (relative to the repo root). When a
slot contains **one** app, the path may point at that app. When it contains
**several**, `roles.<role>` points at the slot directory and the full inventory
lives in `apps.<role>[]` and `detected.roles.<role>.apps[]`:

```json
{
  "activePattern": "otto-gmf",
  "roles": { "client": "client/laxFan", "server": "server", "webApps": "webApps" },
  "apps": {
    "server": [
      { "name": "laxAPI", "dir": "server/laxAPI", "purpose": "GraphQL API for the fan apps.", "relationships": [{ "to": "client:laxFan", "type": "serves" }] }
    ]
  }
}
```

The engine resolves `roles` to absolute paths and passes them to the adapter as
`ctx.roles`. Generated files always land inside the correct role slot; when more
than one app is present, prefer the matching `apps.<role>` / `detected` entry.

## Application pointer commands

Whenever an application is added to `server/`, `client/`, or `webApps/` (init,
link, detect/write, install/sync, or `/otto-webApp-createNewApplication`), otto
creates **one Cursor slash command per app folder**, named after that folder:

- `server/laxAPI` → `/laxAPI`
- `client/laxFan` → `/laxFan`
- `webApps/admin` → `/admin`

These are project-local generated files in `.cursor/commands/<folder>.md`. They
let the user refer to a specific app directly — which matters most when a slot
holds several siblings. They are **not** universal otto commands and are never
promoted to the otto root. If two apps share a folder name, the duplicate is
installed as `/<role>-<folder>` (e.g. `/webApps-admin`). A name that collides
with a registry command (`/otto-server`, …) is likewise prefixed or skipped.

## Linking pre-existing folders into a slot

A role slot may point at a folder that lives elsewhere on disk, attached by
`otto link <role> <path>` or `otto init --link-<role> <path>`. This is for initial
setup with **pre-existing repos**: the original code and its `.git` stay in place (no
remotes/history to re-define). Because the engine resolves role paths to absolute,
the adapter reads and writes the linked app transparently.

otto attaches the folder using one of two **mechanisms**, and **infers which one
automatically** — the user is never asked:

- **symlink** — an on-disk symlink materializes the slot (`server/<name>` →
  `/abs/path`). The taxonomy layout physically exists and `roles.<role>` stays
  repo-relative. Chosen for `linked` and `per-app` git modes, and for co-located or
  non-repo targets in `universal` mode.
- **absolute-path role** — no on-disk artifact; `roles.<role>` (and the app's `dir`)
  hold the target's absolute path. Nothing machine-specific is written into the
  tracked project tree. Chosen for a self-owned external repo that lives outside the
  project in `universal` mode, and on platforms where symlinks are unreliable
  (Windows).

The inference uses three signals: **git strategy** (`git.mode`), **project type**
(is the target a self-owned repo with its own `.git`?), and **folder location** (is it
co-located under the project's parent, or elsewhere on disk?). See
`inferLinkMechanism` in `cli/lib/linkRepo.js`.

Linked slots are recorded in `otto.config.json` as `apps.<role>` entries with
`link: { target, external: true, mechanism }`. otto treats them as self-owned repos:
it never runs `git init` inside them and, for **symlink** slots in `universal` git
mode, lists them in the root `.gitignore` so the root repo doesn't swallow the linked
repo (absolute-path roles are out-of-tree, so there is nothing to ignore). See
`OTTO_GIT_MODES.md`.

## Why this matters
- The agent always knows *where* code goes, independent of the stack.
- A single project can host multiple stacks (a GMF server + an Angular webApp) because
  the slots are stack-neutral.
- Pattern adapters never invent folder structure; they only decide slot *contents*.
