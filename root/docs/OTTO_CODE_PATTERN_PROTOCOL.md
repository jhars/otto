# Otto Architectural Code Pattern Protocol — authoring a stack preset

A **code pattern is a curated preset**: a pre-selected bundle of technologies used to build a
**new** app from the ground up. It re-injects a concrete stack into the agnostic root,
applying everything learned at the root (engine, IR, commands, taxonomy, MCP integration)
to a language/framework/database — without changing the engine.

Patterns are for **greenfield** work. They are **not** assigned to existing code:
`otto-detect` describes an existing codebase's stack (see [OTTO_STACK_DETECTION.md](./OTTO_STACK_DETECTION.md))
and never picks a pattern. The knowledge gathered from real apps lives in the
**knowledge repository** (`root/knowledge/`), and that catalog is the raw material you draw
on to author these presets.

## What a pattern is
A directory `patterns/<pattern-id>/` containing:
- `pattern.config.json` — declares the stack (per-role tech mapping), role status, layout, docs, templates, capabilities, plus morphable identity (`code` / `aliases`) and agent `constraints`.
- `adapter/index.js` — implements the adapter contract (see OTTO_ENGINE_AND_ADAPTERS.md). This is the only code that knows the stack.
- `adapter/package.json` (+ `node_modules`) — any deps the adapter/generators need.
- `docs/` — the pattern's tech knowledge base (loaded alongside root docs).
- `templates/` — stack-specific scaffolding.
- `commands/` (optional) — command overrides/extensions merged over root commands at resolve time. These are still otto-root artifacts (shared by every project on that pattern). Project-only commands do **not** go here; they are authored with `/otto-local-tool` into `<repo>/.otto/commands/` and are never synced to the otto root.

## Morphable stack codes
Stack codes (e.g. `GMF`) are **agent-context labels**, not engine enums.
Set `code` + `aliases` + `constraints` on the pattern; a greenfield project selects a
preset by setting `activePattern` to the id **or** any alias. Renaming a code does not
break anything (resolution is by id/alias). Full rules: [OTTO_STACK_DETECTION.md](./OTTO_STACK_DETECTION.md).

## Steps to create a pattern (`otto-pattern.sh <id>`)
1. **Draw on the knowledge repository** (`root/knowledge/`) to decide the preset's tech bundle — the versions/packages you've cataloged from real apps.
2. Scaffold `patterns/<id>/` with `pattern.config.json`, `adapter/`, `docs/`, `templates/`.
3. Implement `adapter/index.js`:
   - **Required:** `describe()` returning role mapping + capabilities + `roleStatus`.
   - **Optional:** `onFeatureStart`, `mapFieldType`, `generateFeature`, `generatePartial`, `runCodegen`, `preflight`, `design`.
   - Map IR field-type tokens to concrete stack types.
   - Emit files into role slots via `ctx.roles` (return a dry-run `GenerateResult`).
4. Add pattern docs and templates. Set `code` / `aliases` / `constraints` and the per-role `stack` map in `pattern.config.json`.
5. Mark unfinished roles as `"not yet mapped"` in `describe().roleStatus` — the engine will surface them honestly.
6. Use the preset for a new build: set `activePattern` in the new project's `otto.config.json` (id or alias), then `otto-install`.

> Patterns no longer carry `detect` signatures. Recognizing an existing stack is the
> job of the pattern-agnostic detector registry (`root/engine/src/config/detectors.js`),
> and detection never assigns a pattern.

## Design principles for a good adapter
- **Reuse proven generators.** otto-gmf wraps the original GMF generators verbatim under `adapter/vendor/`. Prefer wrapping working code over rewriting.
- **Keep the engine untouched.** All stack specifics live in the adapter. If you feel the urge to change the engine, reconsider — you probably need an adapter method.
- **Honor the constraints** (OTTO_CONSTRAINTS.md): dry-run plans, no auto-migrate, no editing generated files.
- **Stay inside the taxonomy** (OTTO_FOLDER_TAXONOMY.md): emit into role slots only.

## Reference adapters
- `patterns/otto-gmf` (flagship example) — full stack (GraphQL + RN + Postgres/Sequelize), all roles mapped. GMF tools live in this pattern and load only when `activePattern` is `otto-gmf`; product tables and league behavior go to the app's `otto.local/`.
