# Otto Stack Detection

How otto discovers a project's tech stack from the apps in its role slots
(`client/`, `server/`, `webApps/`) and records it in `otto.config.json`.

Detection is **pattern-agnostic and purely descriptive**: it reports the actual
technology of **every app** in each role slot as an *architectural understanding* of
the existing code — not just the first folder found. Each app also gets a **purpose**,
**relationships** to the other apps in the otto project, and an optional **app-local
database** when that data layer lives inside the app folder.
It does **not** assign a pattern or an `activePattern`. Patterns are curated presets used
only to scaffold **new** apps from the ground up (see [OTTO_CODE_PATTERN_PROTOCOL.md](./OTTO_CODE_PATTERN_PROTOCOL.md)).
What detection learns is what we catalog in the knowledge repository (`root/knowledge/`).

## How detection works

```
otto-detect (or boot auto-detect)
  → scan role slots (client/ server/ webApps/)
  → find EVERY app dir in the slot (package.json / angular.json / composer.json /
    pubspec.yaml / artisan / framework markers; follows symlinks)
  → score each app vs the pattern-agnostic tech registry (config/detectors.js)
  → score each app vs DATABASE_DETECTORS (app-local data layer in that folder)
  → infer purpose (package.json description → README → tech/role default)
  → infer relationships across the whole otto project (serves / consumes / sibling / persists-to)
  → per-role: apps[] + union tech(s) + platform (client) + evidence + confidence
  → write/refresh otto.config.json `detected` (and seed `apps` when missing); no pattern is chosen
```

### Signatures (pattern-agnostic)

Tech signatures live in one pattern-agnostic registry —
`root/engine/src/config/detectors.js` (`ROLE_DETECTORS`), keyed by role. A signature
describes a *technology*, never a pattern or stack code.

Per-role signature shape:

```js
{ tech: "tauri", platform: "desktop", files: ["src-tauri/tauri.conf.json"], deps: ["@tauri-apps/api"], anyOf: true }
```

- `anyOf: true` (default) — any listed file or dep match scores; more hits = higher score (deps weigh less than files).
- `anyOf: false` — every listed file and dep must be present.
- **Prefer `files`** — `fs.existsSync` works even when a `package.json` can't be read
  (permission-restricted or VM-shared app folders); `deps` require reading it.
- `platform` (client only) classifies a **non-web-browser** app as `desktop` or `mobile`.
  The `client` role is framework-agnostic: Tauri/Electron (desktop), React Native/Expo,
  Flutter, Capacitor/Ionic, native iOS/Android (mobile). Web browser apps belong in `webApps`.

Keep detector `tech` ids aligned with the knowledge catalog ids
(`root/knowledge/catalog.json`): detectors are the *recognition* slice, the catalog is the
*knowledge* slice.

### Config writer (merge / force)

`composeConfig` + `writeConfigFile`:

- Writes `projectName`, resolved `roles` paths, a `detected` block, and seeds `apps`
  when the project has none yet. `detected.roles.<role>` keeps a summary (`tech`,
  `techs`, `platform`, `evidence`, `confidence`) **and** an `apps[]` of every folder
  in that slot. Each detected app records `name`, `dir`, `techs`, `purpose`,
  `relationships`, and an optional `database` (the data layer that lives in that
  project folder). `_detector: "otto-auto-detect"`.
- When a slot contains more than one app, `roles.<role>` points at the **slot**
  (`server/`, not `server/firstApp`) so later apps are not hidden. Adapters that
  need a single app read `detected.roles.<role>.apps` or `apps.<role>`.
- It does **not** write `activePattern` / `stackCode` / `rolePatterns` — those belong to
  greenfield preset selection, set by the user / `otto init`.
- **Merge (default):** never clobber user-declared fields (`activePattern` / `roles` /
  `stackCode` / `projectName` / `git` / …). `apps` is merged by name/dir: new apps are
  added, user `purpose` / `relationships` / `status` / `link` / `build` are kept.
  `detected` is always refreshed (user narrative on `apps` is copied back onto matching
  detected apps).
- **Force:** overwrite the file with the composed detection result.

### Boot auto-detect

`loadConfig` runs detection when `otto.config.json` is missing, or `roles` are unset, then
merges the file. Existing projects are **described**, never branched.

## Pattern presets vs. detection

| | Detection (existing code) | Pattern preset (new app) |
| --- | --- | --- |
| Purpose | Understand what's already there | Scaffold a new app fast |
| Source | `detectors.js` signatures | `patterns/<id>/` |
| Assigns a pattern? | No | Yes (`activePattern`) |
| Output | `detected` in `otto.config.json` | adapter-generated code |

Stack codes (e.g. `GMF`) are **agent-context labels for a preset**, not engine enums
and not something detection selects. A greenfield project sets `activePattern` to a pattern
id or alias; resolution is by id/alias, so renaming a code breaks nothing.

## Tools & CLI

| Surface | Behavior |
| --- | --- |
| `otto_detect_stack` | Dry-run report (no write) |
| `otto_write_config` `{ force? }` | Detect + write/merge; returns diff; refreshes `/<folder-name>` application pointer commands for every app in server/client/webApps |
| `otto_describe_stack` | Reports the full inventory (`applications[]`: every app, purpose, relationships, app-local DB) plus `detected` per role and (for greenfield) the chosen preset's constraints |
| `otto-detect` command | Agent marquee driving the tools above |
| `node root/engine/src/config/detectStack.js <repo> [--write] [--force]` | CLI |
| `tools/otto-install.sh` | Installs a chosen preset's commands + MCP wiring |

## Adding a new tech to detection

1. Add a signature to `ROLE_DETECTORS` in `root/engine/src/config/detectors.js`
   (role → `{ tech, files?, deps?, platform? }`). Prefer `files` markers.
2. Catalog what you learned in `root/knowledge/catalog.json` (versions, packages, tools)
   and regenerate the views (`node root/knowledge/generate.js`).
3. Drop a fixture under `.scratch/` and run `detectStack.js` to verify.

## App-local databases

A database is **not** only a project-level `apps.database` role. Any app in
`server/`, `webApps/`, or `client/` may own a data layer that lives in that
folder (Sequelize, Prisma, Eloquent, SQLite, …). Detection records it on the
app as `database: { tech, evidence, confidence }` and a `persists-to`
relationship. A shared/standalone data service can still be declared under
`apps.database` when it is not owned by one app folder.

## Purpose and relationships

The tech stack is the **whole project**, so every app must say what it is for
and how it connects to the others:

| Field | Source |
| --- | --- |
| `purpose` | `package.json` `description`, else README blurb, else a tech/role default. User edits on `apps.<role>[].purpose` win on merge. |
| `relationships[]` | Role topology after all apps are known: servers `serve` clients/webApps; those apps `consume` servers; peers in the same slot are `sibling`; an app-local DB is `persists-to`. Shared name prefixes (e.g. `laxAPI` + `laxFan`) tighten the note. User-authored relationships are preserved on merge. |

Relationship `to` is `role:appName` (or `role:appName#database`).

## Stack-app roles

Folder slots (`client` / `server` / `webApps`) say *where* an app lives. Each app
also gets exactly one **stack-app role** describing *what it is* in the network:

| Role | Typical signal |
| --- | --- |
| `MAIN SERVER API` | `server/` slot, GraphQL/Strapi/API name |
| `ADMIN WEBAPP` | `webApps/` + admin/dashboard/operator in the name or purpose |
| `PUBLIC WEBAPP` | `webApps/` + shop/store/public/Laravel |
| `MOBILE CLIENT` | desktop-slot app with mobile platform / Expo / Flutter / RN |
| `NATIVE DESKTOP CLIENT` | desktop platform / Tauri / Electron |
| `UNKNOWN` | no confident match — do not guess |

User-set `stackAppRole` on `apps.<role>[]` is preserved on merge.

Alongside the role, every app is marked **`hasLocalDatabase`**: `true` only when
that app folder has a **locally connected** data layer (Sequelize, Prisma,
Eloquent, SQLite file, … inside the same project). `false` when the app has no
own DB — including when it only requests data through a MAIN SERVER API. This is
not the same as “this UI displays database records.”

## Tech stack network architecture summary

Detection also writes `networkArchitecture` (copied onto `detected.networkArchitecture`):

- `summary` — prose of who talks to whom
- `exampleRequests[]` — sample API calls (`POST /graphql`, `GET /api/articles`, …)
- `mermaid` — a flowchart of the interfaces (app → request → app, plus app-local DBs)

`otto_describe_stack` returns this block so agents can orient before generating code.

## Out of scope (for now)

- Deeper architectural understanding beyond tech, purpose, and inter-app relationships (internal package structure, conventions).
