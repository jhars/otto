---
name: Otto Toolkit Foundation
overview: Create a standalone "otto" toolkit in /Users/newmac/dev/otto built around a language-agnostic MCP coding engine. otto maps whatever language/framework/db the config designates to a stack adapter, and the MCP engine emits code in that stack. Back up the current GMF toolkit, extract a tech-agnostic ROOT (MCP engine core + commands + context + canonical folder taxonomy), create the otto-GMF adapter that re-injects the existing GraphQL/React Native/Postgres stack (functionally identical to today's GMF), and scaffold the otto-XPANG (Xperience + Angular) adapter. All commands use a single context-aware `otto-` prefix; the active branch/adapter is resolved from a per-project otto.config.json.
todos:
  - id: scaffold-backup
    content: Create /Users/newmac/dev/otto workspace skeleton and freeze a backup of the current GMF engine + gmf-*.md commands into otto/.backup/gmf-<date>/ (originals untouched).
    status: completed
  - id: engine-core
    content: "Build the agnostic MCP coding engine in root/engine/ (adapted from gql-mcp src): stack-agnostic MCP tools, the framework-neutral IR, session/state/preflight/git, and an adapter interface selected by activeBranch. Document the tool surface, IR schema, and adapter contract in OTTO_ENGINE_AND_ADAPTERS.md."
    status: completed
  - id: extract-root-docs
    content: "Extract the rest of the tech-agnostic ROOT docs: OTTO_COMMAND_REGISTRY.json, OTTO_CONTEXT_INDEX.md, OTTO_FOLDER_TAXONOMY.md (client/server/webApps roles), OTTO_WORKFLOWS.md, OTTO_VOCABULARY.md, OTTO_CONSTRAINTS.md, OTTO_BRANCH_PROTOCOL.md."
    status: completed
  - id: root-commands
    content: Write the agnostic root/commands/otto-*.md set as role/slot-oriented shells that drive the MCP tools (no tech specifics), derived from the 57 gmf-*.md commands.
    status: completed
  - id: resolution-tooling
    content: "Build branch/config plumbing: otto.config.schema.json, branch.config.json format, tools/resolve-commands.js (root+branch merge), tools/otto-install.sh (writes commands + mcp.json pointing at root/engine), tools/otto-branch.sh, and the branch-aware context hook."
    status: completed
  - id: adapter-gmf
    content: "Create branches/otto-gmf/ as the GMF stack adapter: wrap the existing gql generators/typeMapper/databaseAdapter behind the engine's adapter interface, move GMF tech docs + RN/GraphQL/Sequelize templates, add any tech command overrides so engine+adapter output matches today's GMF."
    status: completed
  - id: adapter-xpang
    content: "Scaffold branches/otto-xpang/ as the XPANG stack adapter stub: branch.config.json with Angular frontend mapping, an Angular emitter stub implementing the adapter contract, Angular client/webApp doc + template stubs, server/db slots marked abstract."
    status: completed
  - id: validate
    content: "Validate: boot root/engine with otto-gmf and confirm agnostic-tool output matches current gql-generator; resolve+diff otto-gmf commands vs current gmf-* for parity; resolve otto-xpang (server/db 'not yet mapped'); dry-run otto-install into a scratch dir; document usage in otto/README.md."
    status: completed
isProject: false
---

# Otto Toolkit — Root + Branch Architecture

## Goal
Turn the current GMF toolkit into a reusable, branchable system called **otto**, centered on a **language-agnostic MCP coding engine**. The **root** (engine + commands + context) is language/framework/database-agnostic (front and back). A **branch** is a **stack adapter** that maps the agnostic engine to a concrete language/framework/db. First two branches: **otto-GMF** (identical to today's GMF: GraphQL + React Native/Expo + Postgres/Sequelize + Apollo) and **otto-XPANG** (Xperience + Angular, frontend-only for now). Users type only the `otto-` prefix; the agent reads the config, loads the designated adapter, and the MCP engine writes code in that stack.

## MCP is the core (central design principle)
otto's core is an **MCP server that behaves like a language-agnostic coding engine**. The flow the user described:

1. `otto.config.json` designates the target language/framework/db (via `activeBranch`).
2. That stack is **mapped to a stack adapter** the MCP engine loads at startup.
3. Commands drive the engine through **stack-agnostic MCP tools** (start feature, model an entity/schema, define fields, generate a data-pipeline, generate a component, run codegen, preflight, git). These operate on an abstract, framework-neutral **intermediate representation (IR)** — entities, fields, relationships, features, components, roles.
4. The engine hands the IR to the **active adapter**, which emits concrete code in the designated stack (GraphQL+RN+Sequelize for otto-GMF; Angular for otto-XPANG). otto uses "whatever the MCP gives it" to write files in the right language/framework.

So the engine core never hard-codes GraphQL/RN/Postgres; those live only in adapters. Adding a new stack = writing a new adapter, not a new engine.

```mermaid
flowchart TD
    subgraph engineCore [Otto MCP Engine - agnostic core]
      Tools["MCP tools: start_feature, add_entity,\nadd_field, gen_pipeline, gen_component,\nrun_codegen, preflight, git"]
      IR["Framework-neutral IR:\nentities, fields, relationships,\nfeatures, components, roles"]
      Tools --> IR
    end
    Cfg["otto.config.json (activeBranch)"] --> AdapterSel["Adapter selector"]
    AdapterSel --> Adapter["Active Stack Adapter"]
    IR --> Adapter
    Adapter --> gmfOut["otto-GMF adapter -> GraphQL + RN + Sequelize files"]
    Adapter --> xpangOut["otto-XPANG adapter -> Angular files (server/db TBD)"]
```

## Locked decisions (from Q&A + this refinement)
- **MCP-centric layered engine**: the agnostic MCP coding engine + IR + command/context layer live in **root**. Each branch is a **stack adapter** (codegen mappings + templates + tech docs) plugged into that one engine — not a separate standalone engine. This refines the earlier "each branch supplies its own engine" answer: engine is shared and agnostic; branches supply the tech mapping.
- **otto-GMF adapter reuses existing generators**: the current `gql-mcp-fullstack-code-designer` generators/templates are wrapped as the GMF adapter behind the agnostic tool interface (no rewrite of proven codegen).
- **Branch selection**: a per-project `otto.config.json` declares `activeBranch`, with auto-detect fallback (e.g. `angular.json` -> xpang; Apollo/Sequelize -> gmf). The MCP engine reads this on load to select the adapter.
- **otto-XPANG scope**: Angular frontend only for now; backend/API/DB adapter slots stay abstract (engine reports them as "not yet mapped").
- **One strict, universal folder taxonomy**: every app plants into a role slot (`client`, `server`, `webApps`, extensible later) regardless of framework. The *role*, not the framework, decides placement (e.g. an Angular web app lives in `webApps/`). This supersedes the earlier "adaptive vs pure two command sets" idea.
- **DevOps**: AWS remains the only devops target at root; Expo/EAS specifics move into the otto-GMF adapter.

## Source material (read-only references)
- Live GMF toolkit: [.cursor/commands](/Users/newmac/dev/laxapp/LaxFan-Platform/.cursor/commands) (57 `gmf-*.md` files) + the engine at [gql-mcp-fullstack-code-designer](/Users/newmac/dev/laxapp/LaxFan-Platform/resources/gql-mcp-fullstack-code-designer).
- Command source-of-truth + mapping: [COMMAND_REGISTRY.json / GMF_COMMANDS.json](/Users/newmac/dev/laxapp/LaxFan-Platform/resources/gql-mcp-fullstack-code-designer/docs/GMF_COMMANDS.json), [GMF_CONTEXT_INDEX.md](/Users/newmac/dev/laxapp/LaxFan-Platform/resources/gql-mcp-fullstack-code-designer/docs/GMF_CONTEXT_INDEX.md).
- MCP wiring: [mcp.json](/Users/newmac/dev/laxapp/LaxFan-Platform/.cursor/mcp.json), hook injector [gmf-hook-context-injector.js](/Users/newmac/dev/laxapp/LaxFan-Platform/resources/gql-mcp-fullstack-code-designer/scripts/gmf-hook-context-injector.js), sync [sync-commands.sh](/Users/newmac/dev/laxapp/LaxFan-Platform/resources/gql-mcp-fullstack-code-designer/scripts/sync-commands.sh).
- Existing partial distillation to mine for agnostic wording: [GMF-PROMPT-LIBRARY](/Users/newmac/dev/projects/GMF-PROMPT-LIBRARY) (already uses `<server-root>`, `<client-root>`, `<DomainName>` placeholders).
- Canonical taxonomy grounded in LaxApp top level: `client/` (laxFan RN), `server/` (laxAPI-05, laxScraper-01), `webApps/` (stat-line-manager), `resources/`, `infra/`, `UIDesign/`.

## Architecture (end-to-end runtime)

```mermaid
flowchart TD
    User["User types otto-&lt;command&gt;"] --> Cmd["Resolved otto-*.md command"]
    Cfg["otto.config.json (activeBranch + role paths)"] --> Hook["Branch-aware context hook"]
    Hook --> Cmd
    Cmd --> MCP["Otto MCP engine (agnostic tools + IR)"]
    Cfg --> MCP
    MCP --> Adapter["Active stack adapter (from activeBranch)"]
    Adapter --> Files["Code written into role slots:\nclient/ server/ webApps/"]
```

Independent dimensions:
- **Engine (agnostic)**: one MCP coding engine + IR, shared by all branches.
- **Branch = stack adapter (tech)**: root -> otto-GMF, otto-XPANG; selected by config.
- **Folder taxonomy (universal)**: role slots (`client`/`server`/`webApps`) shared by all branches; the adapter decides what fills each slot.

## Proposed workspace: /Users/newmac/dev/otto
- `README.md` — what otto is, root vs branch, how the `otto-` prefix resolves.
- `.backup/gmf-<date>/` — frozen copy of the current GMF engine + `gmf-*.md` commands (safety net; originals in laxapp are never mutated).
- `otto.config.schema.json` — schema for per-project `otto.config.json` (`activeBranch`, role->path mappings, projectName).
- `root/`
  - `engine/` — **the agnostic MCP coding engine** (adapted from `gql-mcp-fullstack-code-designer/src`): stack-agnostic MCP tools, the framework-neutral IR, session/state, preflight, git, and the **adapter interface** the engine loads based on `activeBranch`. This is otto's core.
  - `commands/` — agnostic `otto-*.md` templates that reference *roles/slots* + call MCP tools, not tech.
  - `docs/OTTO_COMMAND_REGISTRY.json` — source of truth for the agnostic command set (mirrors GMF's registry pattern).
  - `docs/OTTO_CONTEXT_INDEX.md` — command -> agnostic docs mapping.
  - `docs/OTTO_ENGINE_AND_ADAPTERS.md` — the MCP tool surface, the IR schema, and the adapter contract every branch must implement.
  - `docs/OTTO_FOLDER_TAXONOMY.md` — canonical `client`/`server`/`webApps` roles (+ extensibility rules).
  - `docs/OTTO_WORKFLOWS.md` — plan->approve->execute, hypothesis-driven debug, codegen-after-schema (generic).
  - `docs/OTTO_VOCABULARY.md`, `docs/OTTO_CONSTRAINTS.md` (no auto-commit/auto-migrate/edit-generated), `docs/OTTO_BRANCH_PROTOCOL.md` (how to author a new adapter/branch).
  - `hooks/` — branch-aware context injector (adapted from the GMF hook; reads `activeBranch`).
  - `templates/` — agnostic scaffolding (the folder taxonomy + config).
- `branches/otto-gmf/` — the **GMF stack adapter**: `branch.config.json` (stack + role->tech map), `adapter/` (wraps the existing gql generators/`typeMapper`/`databaseAdapter` behind the engine's adapter interface), `docs/` (GMF tech docs), `templates/` (RN/GraphQL/Sequelize), plus any tech-specific command overrides.
- `branches/otto-xpang/` — the **XPANG stack adapter (stub)**: `branch.config.json` (frontend=Angular; server/db marked abstract), `adapter/` Angular emitter stub, `docs/` + `templates/` Angular stubs.
- `tools/` — `resolve-commands.js` (merge root + active branch -> final `otto-*.md`), `otto-install.sh` (write resolved commands + an `mcp.json` pointing at `root/engine` into a target repo's `.cursor/`), `otto-branch.sh` (scaffold a new adapter from the adapter contract).

## Command extraction (agnostic commands -> MCP tools -> adapter)
Commands stay thin: they orient context and **call the engine's agnostic MCP tools**; the active adapter turns the resulting IR into stack-specific code.
- **Root-agnostic** (workflow shell only): `otto-plan`, `otto-save-plan`, `otto-build-plan`, `otto-context`, `otto-general`, `otto-inprocess`, `otto-chore`, `otto-reorganize`, `otto-tooling`, `otto-KB`, `otto-sync`, `otto-git-commit`, `otto-preflight-check`, `otto-debug` (hypothesis workflow), `otto-devOps`/`otto-deploy`/`otto-staging`/`otto-env` (AWS), `otto-design` (design->code shell), `otto-new`/`otto-update` aliases, process commands (`otto-kill-*`, `otto-restart-db`, `otto-start-client`), `otto-seed-data` (shell), `otto-client-new`/`otto-client-ui-update`/`otto-client-chore`, `otto-server`/`otto-server-new`/`otto-server-update`, `otto-webApp*`, `otto-fullstack*` — as slot/role-oriented shells that drive MCP tools.
- **Adapter-injected** (tech emitted by the active adapter, not the command): GraphQL types/resolvers, Sequelize models/migrations + alias conventions, RN/Expo components + hooks, Apollo, codegen, `otto-migrate-approve` DB specifics, Figma->RN mapping, centralized type system. The **otto-GMF adapter** provides these; the **otto-XPANG adapter** provides Angular equivalents (client/webApp) with server/db left abstract.

## Validation
- Boot the `root/engine` MCP with `activeBranch: otto-gmf` and confirm it loads the GMF adapter and its agnostic tools (start feature, add entity/field, generate pipeline/component) produce the same GraphQL/RN/Sequelize output as today's `gql-generator`.
- Run `resolve-commands.js` for `activeBranch: otto-gmf` and diff the resolved `otto-*.md` set against today's `gmf-*.md` to confirm functional parity (same steps, re-prefixed + role/tool-aware).
- Confirm `activeBranch: otto-xpang` loads the Angular adapter stub, resolves Angular-flavored client/webApp commands, and cleanly reports server/db as "not yet mapped."
- Dry-run `otto-install.sh` against a scratch copy (writes resolved commands + `mcp.json`); no writes to laxapp or the live agenda app.

## Out of scope (this phase)
- Building a *new* codegen engine — the GMF adapter wraps the existing proven generators; only the agnostic tool/IR/adapter seam is new.
- Implementing the full XPANG Angular emitter and defining the XPANG backend/API/DB stack (adapter stub only).
- Any change to the live laxapp or agenda-app repos.