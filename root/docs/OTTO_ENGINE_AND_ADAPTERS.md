# Otto Engine & Adapter Contract

Otto's core is a **language-agnostic MCP coding engine** (`root/engine`). It never
hard-codes GraphQL, React Native, Sequelize, Angular, etc. Instead it:

1. Resolves `otto.config.json` to determine the **active pattern** (the target stack).
2. Loads that pattern's **stack adapter** (`patterns/<pattern>/adapter/index.js`).
3. Exposes a **stack-neutral MCP tool surface** that builds a framework-neutral **IR**.
4. Delegates all concrete code emission to the active adapter.

The same command (`otto-fullstack`, `otto-server-new`, …) therefore produces
GraphQL + React Native under the `otto-gmf` code pattern; a different pattern's
adapter would emit code for its own stack, because **only the adapter differs** —
the engine and the IR are identical.

```mermaid
flowchart LR
    Cmd["otto-&lt;command&gt;"] --> Tools["Agnostic MCP tools"]
    Tools --> IR["Framework-neutral IR"]
    Cfg["otto.config.json activePattern"] --> Sel["Adapter selector"]
    Sel --> Adapter["Active stack adapter"]
    IR --> Adapter --> Files["Files written into role slots"]
```

## Engine layout (`root/engine/src`)
- `index.js` / `server.js` — MCP server boot; wires config -> adapter -> tools.
- `config/loadConfig.js` — finds `otto.config.json`, resolves `activePattern` (config or
  auto-detect), role slot paths, and the adapter entry path. Supports `${ENV}` substitution.
- `adapters/AdapterContract.js` — the adapter interface, `validateAdapter()`, and `NullAdapter`.
- `adapters/loadAdapter.js` — dynamically imports + validates the active adapter; falls back to `NullAdapter`.
- `ir/FeatureIR.js` — the framework-neutral IR (entities, fields, relationships, components, roles) + type normalization.
- `session/SessionManager.js` — persisted feature session under `<repo>/.otto/`.
- `tools/index.js` — the agnostic tool surface + router.
- `util/git.js` — stack-neutral git helpers.

## Agnostic MCP tools
- `otto_describe_stack` — report the full stack inventory (`applications[]`: every app, purpose, relationships, app-local DB), the active pattern, per-role mapping, capabilities, and which roles are "not yet mapped".
- `otto_get_session` / `otto_clear_session`
- `otto_start_feature` / `otto_set_action`
- `otto_add_field` / `otto_add_relationship` / `otto_preview_schema` / `otto_confirm_schema`
- `otto_generate` (delegates to adapter) / `otto_run_codegen` / `otto_preflight`
- `otto_check_git_status` / `otto_create_branch`
- `otto_set_design` / `otto_extract_design` / `otto_design_to_code` / `otto_code_to_design`

## The IR (framework-neutral)
Field types are abstract tokens the adapter maps to concrete types:
`ID_UUID, ID_INT_AUTO, STRING, TEXT, INT, FLOAT, BOOLEAN, DATE, ENUM, JSON, FK_UUID, FK_INT`.
Friendly names are normalized (e.g. `"Foreign Key (UUID)"` -> `FK_UUID`, `"String"` -> `STRING`).

## Adapter contract
An adapter module exports (default, or named `adapter`) an object. **Required:**
- `describe()` -> `AdapterDescriptor` `{ id, displayName, roles, capabilities, roleStatus }`

**Optional (implement what the stack supports; unimplemented = "not yet mapped"):**
- `onFeatureStart(ctx)` — e.g. git checks when a feature starts.
- `mapFieldType(irType, field)` — IR token -> concrete stack type.
- `generateFeature(ctx)` -> `GenerateResult { files[], notes[], followUps[] }`.
- `generatePartial(ctx, parts[])` -> `GenerateResult`.
- `runCodegen(ctx, targets[])` -> `{ commands[], notes[] }`.
- `preflight(ctx, scope)` -> `{ checks[], notes[] }`.
- `design(ctx, options)` -> `GenerateResult` (design → code). Return `{ fallThrough: true }` when this adapter does not own that role.
- `codeToDesign(ctx, options)` -> `{ components: [{ name, tree }], notes }` (code → Design IR). Same `fallThrough` rule.

When the adapter does not implement those methods, the engine tries a **design profile**
(`angular`, `react-webview`) keyed by the detected UI tech. Profiles cover the UI
slice only. A Tauri or Electron app maps to its webview frontend (`src/`), never
`src-tauri/` or native controls. Stacks with no profile (Flutter, .NET MAUI, native
iOS/Android) still receive the Design IR; the agent authors the UI.

Figma reads use `FIGMA_API_TOKEN` or `<repo>/.otto/figma.token`. The file URL lives
in `<repo>/.otto/design-link.json` (no secrets), edited from the dashboard Figma tab.
Code → Figma writes `UIDesign/exports-to-figma/*.json` for the desktop plugin. The
REST API does not create nodes.

`ctx` = `{ config, ir, roles, logger }` where `roles` are resolved absolute paths for
`client` / `server` / `webApps`, and `ir` is the current IR snapshot.

### Emitted files
`GenerateResult.files[]` = `{ path, contents?, status: 'create'|'update'|'append'|'skip', note? }`.
`path` is relative to the repo root and should land inside a role slot (e.g. `server/api/...`).
The engine returns a **dry-run file plan by default**; the agent writes files after approval,
honoring the otto constraints (never auto-migrate, never edit generated files, etc.).

## Adding a new stack
Author `patterns/<new-pattern>/adapter/index.js` implementing the contract, plus a
`pattern.config.json` (see `OTTO_CODE_PATTERN_PROTOCOL.md`). No engine changes required.
