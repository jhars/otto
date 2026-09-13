---
name: Otto Toolkit Foundation
overview: "Create a standalone \"otto\" toolkit in /Users/newmac/dev/otto: back up the current GMF toolkit, extract a tech-agnostic ROOT (commands + context + canonical folder taxonomy + MCP/hook conventions), create the otto-GMF branch that re-injects the existing GraphQL/React Native/Postgres stack (functionally identical to today's GMF), and scaffold the otto-XPANG (Xperience + Angular) branch. All commands use a single context-aware `otto-` prefix; the active branch is resolved from a per-project otto.config.json."
todos:
  - id: scaffold-backup
    content: Create /Users/newmac/dev/otto workspace skeleton and freeze a backup of the current GMF engine + gmf-*.md commands into otto/.backup/gmf-<date>/ (originals untouched).
    status: pending
  - id: extract-root-docs
    content: "Extract the tech-agnostic ROOT: OTTO_COMMAND_REGISTRY.json, OTTO_CONTEXT_INDEX.md, OTTO_FOLDER_TAXONOMY.md (client/server/webApps roles), OTTO_WORKFLOWS.md, OTTO_VOCABULARY.md, OTTO_CONSTRAINTS.md, OTTO_BRANCH_PROTOCOL.md."
    status: pending
  - id: root-commands
    content: Write the agnostic root/commands/otto-*.md set as role/slot-oriented shells (no tech specifics), derived from the 57 gmf-*.md commands.
    status: pending
  - id: resolution-tooling
    content: "Build branch/config plumbing: otto.config.schema.json, branch.config.json format, tools/resolve-commands.js (root+branch merge), tools/otto-install.sh, tools/otto-branch.sh, and the branch-aware context hook."
    status: pending
  - id: branch-gmf
    content: "Create branches/otto-gmf/: copy in the existing gql-mcp engine, move GMF tech docs + RN/GraphQL/Sequelize templates, and add tech-specific command overrides so resolved output matches today's GMF."
    status: pending
  - id: branch-xpang
    content: "Scaffold branches/otto-xpang/ (Xperience + Angular): branch.config.json with Angular frontend mapping, Angular client/webApp command + doc + template stubs, server/db slots marked abstract."
    status: pending
  - id: validate
    content: "Validate: resolve+diff otto-gmf commands vs current gmf-* for parity, resolve otto-xpang, dry-run otto-install into a scratch dir, and document usage in otto/README.md."
    status: pending
isProject: false
---

# Otto Toolkit — Root + Branch Architecture

## Goal
Turn the current GMF toolkit into a reusable, branchable system called **otto**. The **root** is language/framework/database-agnostic (front and back). **Branches** re-inject a concrete stack. First two branches: **otto-GMF** (identical to today's GMF: GraphQL + React Native/Expo + Postgres/Sequelize + Apollo) and **otto-XPANG** (Xperience + Angular, frontend-only for now). Users type only the `otto-` prefix; the agent infers the stack from context.

## Locked decisions (from Q&A)
- **Layered engine**: root is a shared prompt/command/context/hook layer; each branch supplies its own engine + templates + tech docs. otto-GMF reuses the existing `gql-mcp-fullstack-code-designer` engine as-is; otto-XPANG's engine comes later.
- **Branch selection**: a per-project `otto.config.json` declares `activeBranch`, with auto-detect fallback (e.g. `angular.json` -> xpang; Apollo/Sequelize -> gmf).
- **otto-XPANG scope**: Angular frontend only for now; backend/API/DB slots stay abstract.
- **One strict, universal folder taxonomy**: every app plants into a role slot (`client`, `server`, `webApps`, extensible later) regardless of framework. The *role*, not the framework, decides placement (e.g. an Angular web app lives in `webApps/`). This supersedes the earlier "adaptive vs pure two command sets" idea.
- **DevOps**: AWS remains the only devops target at root; Expo/EAS specifics move into otto-GMF.

## Source material (read-only references)
- Live GMF toolkit: [.cursor/commands](/Users/newmac/dev/laxapp/LaxFan-Platform/.cursor/commands) (57 `gmf-*.md` files) + the engine at [gql-mcp-fullstack-code-designer](/Users/newmac/dev/laxapp/LaxFan-Platform/resources/gql-mcp-fullstack-code-designer).
- Command source-of-truth + mapping: [COMMAND_REGISTRY.json / GMF_COMMANDS.json](/Users/newmac/dev/laxapp/LaxFan-Platform/resources/gql-mcp-fullstack-code-designer/docs/GMF_COMMANDS.json), [GMF_CONTEXT_INDEX.md](/Users/newmac/dev/laxapp/LaxFan-Platform/resources/gql-mcp-fullstack-code-designer/docs/GMF_CONTEXT_INDEX.md).
- MCP wiring: [mcp.json](/Users/newmac/dev/laxapp/LaxFan-Platform/.cursor/mcp.json), hook injector [gmf-hook-context-injector.js](/Users/newmac/dev/laxapp/LaxFan-Platform/resources/gql-mcp-fullstack-code-designer/scripts/gmf-hook-context-injector.js), sync [sync-commands.sh](/Users/newmac/dev/laxapp/LaxFan-Platform/resources/gql-mcp-fullstack-code-designer/scripts/sync-commands.sh).
- Existing partial distillation to mine for agnostic wording: [GMF-PROMPT-LIBRARY](/Users/newmac/dev/projects/GMF-PROMPT-LIBRARY) (already uses `<server-root>`, `<client-root>`, `<DomainName>` placeholders).
- Canonical taxonomy grounded in LaxApp top level: `client/` (laxFan RN), `server/` (laxAPI-05, laxScraper-01), `webApps/` (stat-line-manager), `resources/`, `infra/`, `UIDesign/`.

## Architecture

```mermaid
flowchart TD
    User["User types otto-&lt;command&gt;"] --> Cfg["otto.config.json (activeBranch)"]
    Cfg --> Resolver["Command Resolver + Hook"]
    Root["ROOT: agnostic commands, context index,\nfolder taxonomy, workflows, constraints"] --> Resolver
    Branch["Active BRANCH: tech docs, engine, templates,\nrole to tech mapping"] --> Resolver
    Resolver --> Agent["Agent runs with correct stack context"]
    Root -. branch protocol .-> GMF["otto-GMF: GraphQL/RN/Postgres"]
    Root -. branch protocol .-> XPANG["otto-XPANG: Xperience/Angular"]
```

Two independent dimensions:
- **Branch (tech)**: root -> otto-GMF, otto-XPANG.
- **Folder taxonomy (universal)**: role slots shared by all branches.

## Proposed workspace: /Users/newmac/dev/otto
- `README.md` — what otto is, root vs branch, how the `otto-` prefix resolves.
- `.backup/gmf-<date>/` — frozen copy of the current GMF engine + `gmf-*.md` commands (safety net; originals in laxapp are never mutated).
- `otto.config.schema.json` — schema for per-project `otto.config.json` (`activeBranch`, role->path mappings, projectName).
- `root/`
  - `commands/` — agnostic `otto-*.md` templates that reference *roles/slots*, not tech.
  - `docs/OTTO_COMMAND_REGISTRY.json` — source of truth for the agnostic command set (mirrors GMF's registry pattern).
  - `docs/OTTO_CONTEXT_INDEX.md` — command -> agnostic docs mapping.
  - `docs/OTTO_FOLDER_TAXONOMY.md` — canonical `client`/`server`/`webApps` roles (+ extensibility rules).
  - `docs/OTTO_WORKFLOWS.md` — plan->approve->execute, hypothesis-driven debug, codegen-after-schema (generic).
  - `docs/OTTO_VOCABULARY.md`, `docs/OTTO_CONSTRAINTS.md` (no auto-commit/auto-migrate/edit-generated), `docs/OTTO_BRANCH_PROTOCOL.md` (how to spin up a new branch).
  - `hooks/` — branch-aware context injector (adapted from the GMF hook).
  - `templates/` — agnostic scaffolding (the folder taxonomy + config).
- `branches/otto-gmf/` — `branch.config.json` (stack + role->tech map), `commands/` (tech overrides), `docs/` (GMF tech docs), `engine/` (the existing gql-mcp engine, copied in), `templates/` (RN/GraphQL/Sequelize).
- `branches/otto-xpang/` — `branch.config.json` (frontend=Angular; server/db abstract), `commands/` + `docs/` + `templates/` as Angular stubs; `engine/` placeholder.
- `tools/` — `resolve-commands.js` (merge root + active branch -> final `otto-*.md`), `otto-install.sh` (write resolved commands + mcp.json into a target repo's `.cursor/`), `otto-branch.sh` (clone root -> new branch).

## Command extraction (root-agnostic vs branch-injected)
- **Root-agnostic** (workflow shell only): `otto-plan`, `otto-save-plan`, `otto-build-plan`, `otto-context`, `otto-general`, `otto-inprocess`, `otto-chore`, `otto-reorganize`, `otto-tooling`, `otto-KB`, `otto-sync`, `otto-git-commit`, `otto-preflight-check`, `otto-debug` (hypothesis workflow), `otto-devOps`/`otto-deploy`/`otto-staging`/`otto-env` (AWS), `otto-design` (design->code shell), `otto-new`/`otto-update` aliases, process commands (`otto-kill-*`, `otto-restart-db`, `otto-start-client`), `otto-seed-data` (shell), `otto-client-new`/`otto-client-ui-update`/`otto-client-chore`, `otto-server`/`otto-server-new`/`otto-server-update`, `otto-webApp*`, `otto-fullstack*` — as slot/role-oriented shells.
- **Branch-injected** (tech content fills the shells): GraphQL types/resolvers, Sequelize models/migrations + alias conventions, RN/Expo components + hooks, Apollo, codegen, `otto-migrate-approve` DB specifics, Figma->RN mapping, centralized type system. otto-GMF provides these; otto-XPANG provides Angular equivalents (client/webApp) with server/db left abstract.

## Validation
- Run `resolve-commands.js` for `activeBranch: otto-gmf` and diff the resolved `otto-*.md` set against today's `gmf-*.md` to confirm functional parity (same steps, just re-prefixed + role-aware).
- Confirm `otto-xpang` resolves to Angular-flavored client/webApp commands and cleanly reports server/db as "not yet defined."
- Dry-run `otto-install.sh` against a scratch copy (no writes to laxapp or the live agenda app).

## Out of scope (this phase)
- Fully generalizing the 12k-line JS engine (branches keep their own engines).
- Defining the XPANG backend/API/DB stack.
- Any change to the live laxapp or agenda-app repos.