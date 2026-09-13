# otto

**otto** is a language/framework/database-agnostic development toolkit built around a
**language-agnostic MCP coding engine**. You designate a stack in a per-project config;
otto loads a matching **stack adapter**, and the same commands write code in that stack.

- Type `otto-<command>` (never `otto-gmf-…`). The active code pattern is
  resolved from `otto.config.json`, so the agent is contextually aware of the stack.
- The MCP engine builds a **framework-neutral IR**; the active **pattern adapter** emits
  concrete code. For example, `otto-fullstack` produces GraphQL + React Native under
  the `otto-gmf` code pattern.

## How it works

```mermaid
flowchart LR
    Cmd["otto-&lt;command&gt;"] --> Engine["otto MCP engine (agnostic tools + IR)"]
    Cfg["otto.config.json activePattern"] --> Engine
    Engine --> Adapter["active stack adapter"]
    Adapter --> Files["files written into role slots (client/ server/ webApps/)"]
```

## Layout
```
otto/
├── README.md
├── otto.config.schema.json          # schema for a project's otto.config.json
├── .backup/gmf-<date>/              # frozen snapshot of the original GMF (safety)
├── root/                            # the agnostic ROOT
│   ├── engine/                      # the language-agnostic MCP coding engine (+ IR, adapter contract)
│   ├── commands/                    # marquee agnostic command overrides (rest generated from the registry)
│   ├── docs/                        # OTTO_* agnostic docs + command registry (source of truth)
│   ├── knowledge/                   # tech-stack knowledge repository (catalog.json + generated views + probe/ for external build envs)
│   └── hooks/                       # pattern-aware context injector
├── patterns/                        # the Architectural Code Pattern Library (curated stack presets)
│   └── otto-gmf/                    # GMF stack adapter: GraphQL + RN/Expo + Postgres/Sequelize (all roles mapped) — flagship example
└── tools/
    ├── resolve-commands.js          # merge root + pattern -> final otto-*.md
    ├── otto-install.sh              # install commands + mcp.json into a target repo
    └── otto-pattern.sh               # scaffold a new pattern/adapter
```

## Core concepts
- **Root** — agnostic: the MCP engine, the IR, the command registry, the folder taxonomy, workflows, and constraints. See `root/docs/`.
- **Architectural Code Pattern Library** — the collection of curated stack presets under `patterns/`. Each **code pattern** is a pre-selected technology bundle for building a **new** app from the ground up; its adapter maps the engine to that concrete stack. Code patterns are for greenfield work and are **not** assigned to existing code. See `root/docs/OTTO_CODE_PATTERN_PROTOCOL.md`.
- **Detection = architectural understanding** — `otto-detect` describes the actual tech in each role slot of an existing project (pattern-agnostic; assigns no pattern). See `root/docs/OTTO_STACK_DETECTION.md`.
- **Knowledge repository** — the pattern-agnostic, app-agnostic catalog of real tech-stack knowledge (versions, packages, tools) we accumulate as we work; the raw material for composing code patterns. See `root/knowledge/`.
- **External build environments** — apps that build/run where the host cannot fully read them (a VM, remote box, or container). Full Disk Access reads most of the stack; the residual VM-runtime facts arrive via a manifest the env drops into a shared folder (no SSH) and feed the knowledge catalog. See `root/docs/OTTO_EXTERNAL_BUILD_ENVIRONMENTS.md`.
- **Role slots** — every app plants into `client` / `server` / `webApps` (extensible), regardless of framework. See `root/docs/OTTO_FOLDER_TAXONOMY.md`.
- **MCP is the engine** — commands drive stack-neutral MCP tools; adapters emit code. See `root/docs/OTTO_ENGINE_AND_ADAPTERS.md`.
- **Local commands** — project-only `/otto-*` commands authored via `/otto-local-tool`, stored in `<repo>/.otto/commands/`, installed into `.cursor/commands/`, and **never** synced to the otto root. See `/otto-local-tool`.
- **Application pointer commands** — one `/<folder-name>` command per app in `server/`, `client/`, or `webApps/` (e.g. `webApps/admin` → `/admin`), generated when the app is added so you can refer to that application directly.

## Quick start — the `otto` CLI

Install the framework command once (from this repo), then scaffold a project:

```bash
cd /Users/newmac/dev/otto && npm link      # makes `otto` available on your PATH
#   (fallback: bash tools/install-otto-cli.sh)

otto init my-app        # interactive setup: stack, roles, database, git mode
#   otto init . --yes   # non-interactive, current dir, all defaults

otto dashboard          # localhost system dashboard: app status, engine logs, errors
```

`otto init` writes `otto.config.json`, installs `/otto-*` commands + the `otto-engine`
MCP server, scaffolds role folders, applies your git mode, and emits `SETUP_PLAN.md`
as an agent hand-off. See `root/docs/OTTO_CLI.md`, `OTTO_DASHBOARD.md`, `OTTO_GIT_MODES.md`.

## Quick start — drop otto into an existing repo
1. Plant apps into the taxonomy role slots:
   ```
   my-app/
     client/     # e.g. React Native + Expo
     server/     # e.g. Apollo + Sequelize
     webApps/    # e.g. React+Vite or Angular
   ```
2. Install commands + MCP wiring (auto-detects the stack and writes `otto.config.json`
   when missing):
   ```bash
   otto install /path/to/repo
   #   or: /Users/newmac/dev/otto/tools/otto-install.sh /path/to/repo
   ```
   Or hand-author the config:
   ```json
   { "projectName": "my-app", "activePattern": "otto-gmf",
     "roles": { "client": "client/app", "server": "server/api", "webApps": "webApps" } }
   ```
   `activePattern` may be the code-pattern id **or** a morphable stack code/alias (e.g. `GMF`). The legacy key `activeBranch` is still read for backward compatibility.
3. Restart Cursor. Use `otto-context` to confirm the active stack + constraints, or
   `otto-detect` to re-scan. Then `otto-fullstack`, etc.

## Architectural Code Pattern Library
Code patterns are **presets for building new apps** — pre-selected tech bundles, composed
from what we've learned in the knowledge repository. They are not applied to existing code.

- **otto-gmf** (flagship example) — the original GMF stack, re-injected as an adapter that
  wraps the proven GMF generators. Functionally equivalent to the legacy `/gmf-*` toolkit.

## Safety
The original GMF toolkit in `laxapp` is never modified. A frozen copy lives in
`.backup/gmf-<date>/`. otto is self-contained in this folder.
