---
name: otto stack auto-detect
overview: "Add per-role tech-stack auto-detection to otto, and treat stack category codes (GMF, XPANG, …) as morphable agent-context guidelines—not rigid engine enums—so naming/creating/renaming stays flexible while otto.config.json + branch configs remain the reference surface agents use to implement under the right constraints."
todos:
  - id: codes-model
    content: "Define morphable stack-code model in branch.config.json (id, code aliases, displayName, constraints/context); resolve by path/id+aliases, never hard-code GMF/XPANG in the engine"
    status: completed
  - id: signatures
    content: Add per-role `detect` signature blocks to otto-gmf and otto-xpang branch.config.json
    status: completed
  - id: detect-module
    content: Build root/engine/src/config/detectStack.js (findAppDir, readSignals, scoreBranchRole, detectProject) + CLI mode
    status: completed
  - id: write-module
    content: Build root/engine/src/config/writeConfig.js (composeConfig, writeConfigFile with merge/force; preserve user renames)
    status: completed
  - id: loadconfig
    content: "Wire detection into loadConfig.js: boot auto-detect writes config when missing/unset; resolve activeBranch via id OR aliases; expose detected + roleBranches"
    status: completed
  - id: tools-command
    content: Add otto_detect_stack + otto_write_config MCP tools, extend otto_describe_stack (include stack code + constraints summary), register otto-detect command + marquee md
    status: completed
  - id: install
    content: Update otto-install.sh to auto-detect+scaffold config when missing (--no-detect); make detectStack CLI-runnable
    status: completed
  - id: docs
    content: "Add OTTO_STACK_DETECTION.md (codes as agent context + morph rules); update OTTO_BRANCH_PROTOCOL.md and README quick start"
    status: completed
  - id: validate
    content: Validate with GMF, XPANG, mixed, rename/alias, and merge-precedence scratch fixtures; re-check engine boot + describe_stack
    status: completed
isProject: false
---

# Otto Stack Auto-Detection

Adds the KEY feature: otto reads the app folders dropped into the role slots (`client/`, `server/`, `webApps/`), detects the tech stack per role, and writes `otto.config.json`. All work stays inside `/Users/newmac/dev/otto`.

## Design principle — stack codes are morphable agent context

Codes like **GMF** or **XPANG** are not hard-wired engine categories. They are short labels for a project's **tech-stack profile**: a strong guideline / helper pack that gives AI agents **context** for how to implement under that project's constraints (framework & language limits, network/data considerations, layout conventions, "do / don't" rules, etc.).

| What a code IS | What a code is NOT |
| --- | --- |
| A readable alias for a branch profile (`otto-gmf` ↔ `GMF`) | A frozen enum baked into the engine |
| Agent-facing context: constraints, stack map, docs pointers | Runtime logic that breaks if renamed |
| A reference surface in `branch.config.json` + `otto.config.json` | Something that must stay named GMF/XPANG forever |

**Implications for this plan:**

1. **Representation** — A stack code points at a branch folder + `branch.config.json`. The config (and its docs) is the source of truth agents read; the short code is just the human/agent shorthand.
2. **Morph freely** — Creating, renaming, aliasing, or retiring codes must be safe. Rename `GMF` → `LAXFAN` (or `otto-gmf` → `otto-laxfan`) without engine changes or broken boots. Detection matches **signatures / evidence**, not magic string names.
3. **No dysfunction on rename** — Engine resolves branches by filesystem path and `branch.config.json` `id`, with optional `aliases` / `code` fields. Project `activeBranch` may use the canonical id **or** any alias. Missing/unknown codes degrade gracefully (NullAdapter + clear describe_stack message), never crash.
4. **Config is reference, not ceremony** — `otto.config.json` and branch configs exist so agents/coding-engine can efficiently develop from prompts. Prefer merge-friendly writes, never clobber user-declared fields, and keep the files easy to hand-edit.

### Morph model (add to `branch.config.json`)

```json
{
  "id": "otto-gmf",
  "code": "GMF",
  "aliases": ["gmf", "GMF"],
  "displayName": "…",
  "constraints": {
    "summary": "Short agent-facing guidance for this stack",
    "language": ["TypeScript", "JavaScript"],
    "network": ["GraphQL over HTTP", "no REST-first assumptions"],
    "data": ["Postgres via Sequelize", "no auto-migrate"],
    "notes": ["…"]
  },
  "detect": { "...": "per-role signatures" }
}
```

- `id` — stable folder/key used by the engine (can still be renamed; just update folder + configs).
- `code` / `aliases` — morphable shorthand agents and humans use in prompts (`GMF`, `XPANG`, future names).
- `constraints` — the **guideline payload** surfaced by `otto_describe_stack` / `otto-context` so agents internalize limits before implementing.

Rename/create workflow (docs + optional later CLI): edit `code`/`aliases`/`id`, optionally rename the branch folder, update any project `activeBranch` that still points at the old label — detection and loadConfig accept both old aliases and new id so nothing "breaks mid-morph."

## Assumptions (interrupted questions - correct me if wrong)
- Composition = HYBRID: detection records a per-role detected stack AND resolves one primary `activeBranch`. Groundwork is laid for true per-role adapters, but the engine still loads one adapter now.
- Trigger = BOTH: auto-detect on engine boot when `otto.config.json` is missing or `roles`/`activeBranch` are unset (writes the file), plus an explicit `otto-detect` command/tool to re-scan.
- Stack codes = soft identity + agent context (above); not required to match folder names 1:1 beyond resolve-via-alias.

## How detection works

```mermaid
flowchart TD
    Boot["engine boot / otto-detect"] --> Scan["scan role slots: client/ server/ webApps/"]
    Scan --> Find["find app dir per slot (package.json / angular.json / marker)"]
    Find --> Score["score each app vs branch role-signatures"]
    Score --> Resolve["per-role tech + branch; pick primary activeBranch"]
    Resolve --> Write["write/refresh otto.config.json (roles, activeBranch, detected, roleBranches)"]
    Write --> Load["loadConfig resolves id OR alias; agents read constraints"]
```

## 1. Branch detection signatures (data)
Add a `detect` block to each `branch.config.json` so signatures live with the branch (no engine changes to add a stack later). Also add `code` / `aliases` / `constraints` per the morph model above.
- [branches/otto-gmf/branch.config.json](/Users/newmac/dev/otto/branches/otto-gmf/branch.config.json): per-role signatures, e.g.
  - `server`: deps match `@apollo/server|apollo-server`, `graphql`, `sequelize`; files `src/graphql`, `database/migrations` -> `node-apollo-graphql` + `postgres-sequelize`
  - `client`: deps `react-native`, `expo` -> `react-native-expo`
  - `webApps`: deps `react` + `vite` -> `react-vite`
- [branches/otto-xpang/branch.config.json](/Users/newmac/dev/otto/branches/otto-xpang/branch.config.json):
  - `webApps`: file `angular.json` or dep `@angular/core` -> `angular`
  - `client`/`server`/`database`: no signature (stays "not-yet-mapped")

Signature shape per role: `{ files: [...], deps: [...], anyOf: true/false, tech: "<label>" }`.

## 2. Detection engine (new module)
New `root/engine/src/config/detectStack.js`:
- `findAppDir(roleDir)` - locate the app inside a slot (nearest `package.json`/`angular.json`; supports one app per slot now, returns first match).
- `readSignals(appDir)` - collect `{ files:Set, deps:Set }` from `package.json` (deps+devDeps) and marker files.
- `scoreBranchRole(signals, sig)` - numeric score + matched-evidence list.
- `detectProject(repoRoot, roleCfg, branchConfigs)` -> `{ roles: { client:{tech,branch,confidence,evidence}, server:{...}, webApps:{...} }, activeBranch, roleBranches, ambiguous:[] }`. Loads all `branches/*/branch.config.json` to compare.
- Primary `activeBranch` = branch covering the most roles (tie -> most CRITICAL/highest score; record ties in `ambiguous`).
- Match on **signatures only** — never on display code strings (`GMF`/`XPANG`), so renaming a code does not change detection.

## 3. Config writer (new module)
New `root/engine/src/config/writeConfig.js`:
- `composeConfig(detection, repoRoot)` -> object with `projectName`, `activeBranch` (canonical `id`), optional `stackCode` (display shorthand), `roleBranches`, resolved `roles` (slot/appDir paths), `detected` (provenance: tech + evidence + confidence + timestamp), `_detector: "otto-auto-detect"`.
- `writeConfigFile(repoRoot, cfg, { merge })` - merge with any existing user-set fields (never clobber a user-declared `activeBranch`/`roles`/`stackCode`; only fill gaps unless `--force`). Hand-edits and renames stay intact.

## 4. Wire into loadConfig (boot auto-detect)
Edit [root/engine/src/config/loadConfig.js](/Users/newmac/dev/otto/root/engine/src/config/loadConfig.js):
- Replace the coarse `autoDetectBranch()` with a call into `detectStack.detectProject`.
- Resolve `activeBranch` against branch `id` **or** `code`/`aliases` (case-insensitive).
- In `loadConfig`, when no config file exists OR `activeBranch`/`roles` are unset: run detection, `writeConfigFile(..., { merge:true })`, then continue with the resulting values. Set `branchSource: 'autodetect'`.
- Add `detected`, `roleBranches`, and resolved `stackCode` + `constraints` to the returned config object (consumed by `otto_describe_stack` / agent context).

## 5. New MCP tools + command
- Tools in [root/engine/src/tools/index.js](/Users/newmac/dev/otto/root/engine/src/tools/index.js):
  - `otto_detect_stack` (dry-run): returns the detection report without writing.
  - `otto_write_config` (`{ force? }`): runs detection and writes/refreshes `otto.config.json`; returns the diff.
- Extend `otto_describe_stack` output to include `detected` + `roleBranches` + **stack code/aliases** + **constraints summary** (the agent-facing guideline payload).
- Registry: add `otto-detect` to [root/docs/OTTO_COMMAND_REGISTRY.json](/Users/newmac/dev/otto/root/docs/OTTO_COMMAND_REGISTRY.json) (category `system`, drivesTools `otto_detect_stack`,`otto_write_config`) and a marquee `root/commands/otto-detect.md`.

## 6. Install-time detection
Edit [tools/otto-install.sh](/Users/newmac/dev/otto/tools/otto-install.sh):
- If the target repo has no `otto.config.json`, run detection first (`node root/engine/src/config/detectStack.js <repo>`) to scaffold it, print the report, then resolve/install commands for the detected `activeBranch`.
- Add a `--no-detect` flag to skip.
- Make `detectStack.js` runnable as a CLI (prints JSON report; `--write` to persist).

## 7. Docs
- New `root/docs/OTTO_STACK_DETECTION.md`:
  - how signatures, scoring, config-writing, and merge/precedence work;
  - **stack codes as morphable agent-context guidelines** (create / rename / alias without breaking);
  - how to add signatures + constraints to a new branch (link from [OTTO_BRANCH_PROTOCOL.md](/Users/newmac/dev/otto/root/docs/OTTO_BRANCH_PROTOCOL.md)).
- Update [README.md](/Users/newmac/dev/otto/README.md) Quick start: "drop apps into client/ server/ webApps/, run otto-install (auto-detects and writes otto.config.json)."

## 8. Validation (scratch repos under otto/.scratch, deleted after)
- GMF fixture: `client/` (react-native+expo pkg), `server/` (apollo+sequelize pkg) -> expect `activeBranch: otto-gmf`, correct per-role tech, config written.
- XPANG fixture: `webApps/` with `angular.json` -> expect `otto-xpang`, `webApps: angular`, server/client "not-yet-mapped".
- Mixed fixture: RN `client/` + Angular `webApps/` -> `roleBranches { client: otto-gmf, webApps: otto-xpang }`, primary `activeBranch` = best match, `ambiguous` noted.
- Merge test: pre-existing user `activeBranch` is preserved (not overwritten).
- **Rename/alias test:** set `activeBranch: "GMF"` or change branch `code`/`aliases`; loadConfig still resolves the adapter; `otto_describe_stack` shows updated code + constraints; detection unchanged.
- Re-run engine stdio boot for a detected repo; confirm `otto_describe_stack` shows `detected` + constraints.

## Out of scope (note for later)
- Full per-role adapter loading (engine loading a different adapter per role at generate time) is prepared via `roleBranches` but not implemented here; can be a Phase 2 if you choose the per-role option.
- Multiple apps within a single slot (monorepo of clients) - detect first app now; multi-app support later.
- Dedicated `otto-branch-rename` CLI — document the morph workflow now; automate later if needed.
