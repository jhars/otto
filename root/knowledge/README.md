# Otto Knowledge Repository

The knowledge repository is otto's growing, **pattern-agnostic and app-agnostic** catalog
of real tech-stack knowledge: the technologies we work with, their versions, the packages
and tools that make them up, and a one/two-sentence description of what each is for.

It is **not** tied to any pattern or any specific application. It is what we *learn* while
working on real codebases (new or existing), and it is the raw material we later use to
compose **pattern presets** — the pre-selected technology bundles you pick to scaffold a new
app from the ground up.

```
work on an app  ──►  catalog what we learn here  ──►  compose pattern presets  ──►  scaffold new apps
   (any stack)         (versions, packages, tools)        (patterns/<id>)            (greenfield)
```

## Hybrid model: source of truth + generated views

- **`catalog.json`** — the single source of truth (validated by `schema.json`). All edits
  happen here.
- **`stacks/<id>.md`** and **`INDEX.md`** — generated, human-readable views. Never hand-edit;
  regenerate them:

```bash
node root/knowledge/generate.js
```

## The cataloging process

Whenever we work with a new tech stack (or learn something new about one), add/update its
entry in `catalog.json`:

1. **Identify** the stack and the role it fills (`client` / `server` / `webApps` / `database` / `tooling` / `infra`).
2. **Capture the version number(s)** actually observed (`versionsSeen`).
3. **List the packages and tools** it uses, each with the observed `version` and a **short
   description — one sentence, two at most** (`packages[]`).
4. Record **recognition markers** (files/deps) so this cross-references the detector registry
   (`root/engine/src/config/detectors.js`).
5. Add any **notes** worth remembering (gotchas, DB choices, environment quirks).
6. Run the generator to refresh the markdown views.

Keep descriptions terse and factual. If a version can't be captured (e.g. the source is
permission-blocked or lives inside a VM), set `version: null` and note why — or capture it
automatically with the probe pipeline (see below).

## Stack manifests (external build environments)

Some stacks build where the Mac host can't fully read them — e.g. a Tauri app whose code
lives on the host but which **builds inside a Parallels Windows VM**. Grant the host **Full
Disk Access** and it reads nearly everything (source, lockfiles, `tauri.conf.json`, even the
Rust toolchain via `src-tauri/target/.rustc_info.json`). The residual VM-runtime facts (exact
`rustup`/`node`/`npm`/`cmake`/`WebView2` versions and the produced installers) are captured
**without SSH**: the VM drops a **stack manifest** into the shared folder and the host ingests it.

```
probe.ps1 (in the VM)  ─►  otto-stack-manifest.json  ─►  sync-manifest.sh ─► ingest.js ─► catalog.json ─► generate.js
  (rustup/node/cmake/        (dropped into the SHARED       (host reads &      (fills null   (source of     (views)
   WebView2, installers,      app folder; validated by       ingests the        versions, adds  truth)
   tauri info, cargo tree)    manifest.schema.json)          drop)              toolchain, provenance)
```

- **Tooling:** `probe/` — in-VM `probe.ps1`, host `sync-manifest.sh` + `lock-check.sh`, and `ingest.js`.
- **Contract:** `manifest.schema.json` (this dir) defines the manifest shape.
- **Full guide:** `root/docs/OTTO_EXTERNAL_BUILD_ENVIRONMENTS.md`.

`ingest.js` is conservative: it only fills a `version: null` when the manifest supplies a
version, adds build tools not yet cataloged (rustup, node, cmake, WebView2, …), and appends a
single provenance note — it never fabricates versions or deletes curated entries. Re-drop the
manifest to refresh.

## How this relates to the rest of otto

- **Detection** (`otto-detect`) is pattern-agnostic and descriptive — it reports the actual
  tech per role slot as an architectural understanding of the existing code. Those findings
  are what get cataloged here. Detection never assigns a pattern.
- **Patterns** (`patterns/<id>`) are curated presets for building **new** apps. We author them
  by drawing on this catalog. See `root/docs/OTTO_CODE_PATTERN_PROTOCOL.md`.
- **Detectors** (`root/engine/src/config/detectors.js`) are the recognition slice: how we
  *spot* a tech. The catalog is the knowledge slice: what we *know* about it. Keep the `id`s
  aligned across both.
- **Elegant code** (`elegant-code.md`) is hand-authored, not a catalog stack and not a
  generated view. `/otto-elegant` appends examples there. Do not regenerate that file
  from `catalog.json`.
- **Sloppy code** (`sloppy-code.md`) is hand-authored the same way. `/otto-sloppy`
  appends examples there and folds each lesson into `root/rules/otto-no-sloppy-commit.mdc`.
  Do not regenerate that file from `catalog.json`.

## Layout

```
root/knowledge/
├── README.md             # this file
├── schema.json           # JSON Schema for catalog.json
├── manifest.schema.json  # JSON Schema for probe stack-manifest.json
├── catalog.json          # SOURCE OF TRUTH — edit this
├── generate.js           # renders the markdown views from catalog.json
├── INDEX.md              # generated — index grouped by role
├── stacks/               # generated — one page per cataloged tech
├── elegant-code.md       # hand-authored — Elegant code examples (/otto-elegant)
├── sloppy-code.md        # hand-authored — Sloppy code examples (/otto-sloppy)
└── probe/                # external-build-env probe tooling (VM/remote/container)
```
