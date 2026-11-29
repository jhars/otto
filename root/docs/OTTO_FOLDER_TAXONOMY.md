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

Those three directories, at the root of a repo that already has `otto init` or an equivalent setup, are the **Otto project** (`/otto-project`): the suite of connected applications this chat is working in, whether that root is open in Cursor, VS Code, or Zed. See `OTTO_VOCABULARY.md`.

Each of those app folders may also own **its own database** (Sequelize, Prisma, Eloquent, SQLite, …) that lives with the app — the data layer is not limited to a single project-wide `database` role. The tech-stack definition lists every app, its purpose, and how it relates to the other apps in the otto project (see [OTTO_STACK_DETECTION.md](./OTTO_STACK_DETECTION.md)).
- `resources/` — toolkit engine artifacts, docs, build plans, templates, tools.
- `infra/` — infrastructure as code (AWS is the only devops target at root). `otto init` can copy the standardized AWS blueprint here, or record a pre-existing infrastructure path that lives outside the project. `otto detect` reads this folder (and that path) when it defines DevOps. `/otto-infrastructure` is the command for prompts about this hosting.
- `UIDesign/` — design assets and the Figma plugin.
  - `imports-from-figma/` — Design IR captured from a Figma file.
  - `exports-to-figma/` — `figmaStructure` JSON for the desktop plugin.
  - `figma-plugin/` — Import Otto Design (copied on install/sync when missing).
- `scripts/` — repo-level scripts.
- `.cursor/` , `.claude/` — installed otto commands + MCP wiring (includes overlays of project-local commands from `.otto/commands/`).
- `.clinerules/workflows/` , `.cline/workflows/` , `.cline/skills/` — Cline slash commands installed by the same resolve. VS Code Cline reads `.clinerules/workflows/<name>.md` (`/<name>.md`). Each file links to the matching `.cursor/commands/<name>.md`. See `root/agents/cline/`.
- `.clinerules/terminal-safety.md` — starting Cline rule for which terminal commands an agent may run. Source: `root/agents/cline/terminal-safety.md`. The matching auto-approve toggles are `root/agents/cline/auto-approval.json`.
- `.continue/prompts/` — Continue.dev slash prompts installed by the same resolve. Continue reads `.continue/prompts/<name>.md` and uses the front-matter `name` as `/<name>`. Each file links to the matching `.cursor/commands/<name>.md`. See `root/agents/continue/`.
- `.claude/skills/` — Claude Code slash commands installed by the same resolve. The VS Code Claude Code agent reads `.claude/skills/<name>/SKILL.md` and uses the directory name as `/<name>`. Each file links to the matching `.cursor/commands/<name>.md`. Point that agent at `tools/claude-agent.js`. See `root/agents/claude/` and `root/docs/OTTO_CLAUDE_AGENT.md`.
- `otto.local/` — **project-level** local knowledge at the otto project root. Holds information, commands, docs, and a knowledge base that apply across the project. `information/user-types/` holds system-user type profiles (`/otto-user-type`). Auto-scaffolded on init/sync/detect. Tracked with the repo; **never** promoted to the otto root. See [Local knowledge folders](#local-knowledge-folders).
- `<role>/otto.local.<app-type>/` — **app-type** local knowledge. One inside each of `server/` (`otto.local.server`), `client/` (`otto.local.client`), and `webApps/` (`otto.local.webApp`). Same kinds of material as the project folder, scoped to that app type. A legacy `<role>/otto.local/` folder is renamed to this name on the next init/sync. Tracked with the repo; **never** promoted to the otto root.
- `.otto/` — per-repo otto state. Not a role slot. Includes engine session/events, the repo-wide local knowledge base (`.otto/knowledge/`, via `/otto-local-kb`), project-local commands (`.otto/commands/`, via `/otto-local-tool`), meeting capture (`.otto/meetings/`, via `/otto-meeting-notes`), and the temporary command grant (`.otto/command-allow.json`, via `/otto-allow-commands`, gitignored). Published meeting brief, tasks, and plan files live in `otto.local/information/meetings/`. Local commands, local KB, and meeting media are **never** promoted to the otto root.
- `otto.admin/` — **Otto toolkit repository only** (the repo that contains `root/`). Not a role slot and not scaffolded into application projects. Houses the administrative slash commands used when working on Otto itself. See [Otto admin folder](#otto-admin-folder).
- `otto.config.json` — the **Otto project file** for this repo: declares the active pattern, `ottoHome`, and role slot paths. The **Otto framework** install itself is **`/otto-framework`**. The git repository that holds that install — the local toolkit project folder today, a remote download source later — is **`/otto-root`** (see `OTTO_VOCABULARY.md`).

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

These are project-local generated files in `.cursor/commands/<folder>.md`. The same
sync installs Cline workflow and skill links, Continue prompts, and Claude Code
skills that point at those files. They
let the user refer to a specific app directly — which matters most when a slot
holds several siblings. They are **not** universal otto commands and are never
promoted to the otto root. If two apps share a folder name, the duplicate is
installed as `/<role>-<folder>` (e.g. `/webApps-admin`). A name that collides
with a registry command (`/otto-server`, …) is likewise prefixed or skipped.

## User-type commands

A **user type** (system-user type) is a kind of person who uses one or more
applications in the suite. `/otto-user-type` stores the profile at:

```text
otto.local/information/user-types/<CallName>.md
```

The call name is a practical given name. The same resolve that installs
application pointer commands installs one slash command per profile. The
command name always starts with `otto-usertype-`, and the written form adds
the generic type in parentheses:

- `David` (Developer) → `/otto-usertype-David (Developer)`
- `Adam` (admin user) → `/otto-usertype-Adam (admin user)`
- `Fred` (fantasy user) → `/otto-usertype-Fred (fantasy user)`
- `Perry` (partner user) → `/otto-usertype-Perry (partner user)`

Cursor reads `.cursor/commands/otto-usertype-<CallName>.md`. Continue reads
`.continue/prompts/otto-usertype-<CallName>.md`. The VS Code Claude Code agent
reads `.claude/skills/otto-usertype-<CallName>/SKILL.md`. Those three invoke
`/otto-usertype-<CallName>`. VS Code Cline reads
`.clinerules/workflows/otto-usertype-<CallName>.md` (invoke
`/otto-usertype-<CallName>.md`).

These files are project-local and generated. They are not universal otto
commands and are never promoted to the otto root. The profile file is the
source of truth. The prefixed command is refused when that full name is
already a command. Invoking `/otto-usertype-<CallName>` without `define`,
`update`, or `remove` is a reference to that profile.

`define`, `update`, and `remove` are the words immediately before
`/otto-user-type` (or the first word after it). They write the profile and
regenerate the slash command. Implementation:
`root/engine/src/config/userTypeCommands.js` and `tools/user-type.js`.
Init, link, detect/write, and command resolve refresh the commands through
`syncAppCommands()`.

## Stack reference commands

A **stack reference command** names a term the detected platform already uses. It is a framework command (`root/commands/` + the registry) and is installed only when detection finds that platform.

Strapi is a server app. When a server app's `package.json` depends on an `@strapi/*` package, resolve, init, and detect/write generate:

| Command | Meaning | Project copy |
| --- | --- | --- |
| `/otto-strapi-collection` | Strapi's name for a table (a collection type) | `server/otto.local.server/commands/otto-strapi-collection.md` |
| `/otto-strapi-entry` | Strapi's name for one record in a collection | `server/otto.local.server/commands/otto-strapi-entry.md` |

The same files are installed as slash commands (`.cursor/commands/`, plus the Cline, Continue, and Claude Code links). They are not installed for `client/` or `webApps/`. A readable `package.json` without `@strapi/*` does not get them, even if a Strapi-like path is present. When the package signal is gone, the next sync removes the generated copies. Edit `root/commands/`, not the project copy.

## Local knowledge folders

Every otto project, when **initialized or synced**, gets a project-level folder
and one app-type folder per role slot:

```
otto.local/                    # project-level
server/otto.local.server/      # backend / API services
client/otto.local.client/      # front-of-house client apps (mobile/desktop)
webApps/otto.local.webApp/     # web applications — admin/management/portals
```

The project-level `otto.local/` holds **information, commands, docs, and a
knowledge base** that apply across the otto project. Each `otto.local.<app-type>/`
folder holds the **same kinds of material**, scoped to that project and that app
type. Inside each folder:

```
information/       facts, conventions, notes
commands/          command notes for this scope
docs/              documentation
knowledge-base/    curated knowledge topics
INDEX.md           topic index
README.md          seeded on first create
```

Topic `*.md` files that already live at an app-type folder's root stay there.
New material goes in the matching subfolder.

- **Auto-scaffolded** by the engine on every init/sync/detect (`otto init`,
  `otto install`/`otto sync`, and stack detect/write). Those flows funnel through
  `syncAppCommands()` → `scaffoldLocalKnowledge()`, so the folders always exist.
  Scaffolding is **idempotent**: existing folders and hand-edited READMEs are left
  untouched. A README that still matches the pre-rename seed is refreshed.
- **Legacy rename.** A folder still named `<role>/otto.local/` is renamed to
  `<role>/otto.local.<app-type>/` when the new folder does not already exist.
  `webApps` uses the singular suffix `webApp`.
- **Surfaced to the agent** via `otto_describe_stack` (the `localKnowledge` field),
  so otto consults `otto.local/` for project-level notes and the matching
  app-type folder before planning or writing code in that slot.
- **Project-local only.** Tracked with the repo, but **never** promoted to the otto
  root or shared across projects. Authored via `/otto.local`.

Relationship to the other local stores:
- `otto.local/` — project-level information, commands, docs, and knowledge base.
- `<role>/otto.local.<app-type>/` — the same material, scoped to one app type.
- `.otto/knowledge/` — engine-facing project KB, especially MCP interrelation (via `/otto-local-kb` in an application project).
- `.otto/commands/` — installable project-local slash commands (via `/otto-local-tool` in an application project).
- `.otto/meetings/` — raw meeting capture (audio, frames, optional full-profile video) for `/otto-meeting-notes`. Gitignored. The cap drops the oldest raw media first. Transcripts, briefs, and tasks in a session are kept.
- `otto.local/information/meetings/` — the one published output folder for `/otto-meeting-notes`, `/otto-meeting-brief`, and `/otto-meeting-tasks` in every Otto project. Same path relative to `otto.config.json`. Holds `<id>-brief.md`, `<id>-tasks.md`, and `PLAN_<id>.md`. Scaffolded on init/sync. Not raw media. A `file://` link to this directory opens it in the system file explorer.
- `otto.local/information/user-types/` — one profile per system-user type (`<CallName>.md`), authored via `/otto-user-type`. The call name is installed as `/otto-usertype-<CallName> (<Kind>)` in every resolve of this project. Not promoted to the otto root.
- `otto.admin/` — administrative commands, docs, and development concepts for the Otto toolkit repository only. See [Otto admin folder](#otto-admin-folder).

Implementation: `root/engine/src/config/localKnowledge.js`
(`scaffoldLocalKnowledge`, `localKnowledgeDirs`).

## Otto admin folder

`otto.admin/` exists only at the root of the **Otto toolkit repository** (this
project: the repo that contains `root/`, `patterns/`, and `tools/`). It is the
home for administrative slash commands used while developing Otto. Application
projects do not get this folder, and `/otto-sync` does not copy it out.

```
otto.admin/
├── commands/     # slash-command sources, installed into this repo's .cursor/commands/
├── docs/         # documentation authored via /otto-local-kb
└── knowledge/    # development concepts authored via /otto-local-kb
```

Initial commands:

| Command | Prompt is | Writes to |
| --- | --- | --- |
| `/otto-tooling` | a command or development tool for the toolkit | `root/` — the same outcome as `/otto-tooling` in an external Otto project |
| `/otto-local-tool` | a command for this Otto project | `otto.admin/commands/` |
| `/otto-local-kb` | a doc, or an explanation of a development concept | `otto.admin/docs/` or `otto.admin/knowledge/` |

The files in `otto.admin/commands/` are the source of truth for those admin
commands. This repository is the framework install, not an Otto application
project, so its Cursor window does not receive the application command set.
`tools/resolve-commands.js` installs only registry commands marked
`toolkit: true` (framework orientation, authoring, and git) and then applies
`otto.admin/commands/` so the admin variants replace the same-named bodies.
Pattern commands such as `/otto-ios` stay in application projects whose
active pattern defines them. The same run deletes previously installed
`.cursor/commands/` files in this repo that are outside that set, and prunes
the matching Cline, Continue, and Claude Code stubs. An external project's resolve still
installs the full registry plus the active pattern, and never reads
`otto.admin/`.

In an application project, `/otto-tooling` still writes universal changes back
to the Otto `root/`, `/otto-local-tool` still writes `<repo>/.otto/commands/`,
and `/otto-local-kb` still writes `<repo>/.otto/knowledge/`.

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
