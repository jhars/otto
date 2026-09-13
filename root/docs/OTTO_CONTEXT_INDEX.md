# Otto Context Index

Maps otto commands to the documentation that should load when they run, so every
change passes through the filter of accumulated knowledge. The resolver merges these
**root (agnostic) docs** with the **active pattern's docs** to build each command's context.

## How it works
1. A user runs `otto-<command>`.
2. The pattern-aware hook reads `otto.config.json -> activePattern`.
3. It loads this index, pulls the command's CRITICAL then HIGH root docs, and layers the
   matching pattern docs (from `patterns/<activePattern>/docs`).
4. Role-aware commands also load `OTTO_FOLDER_TAXONOMY.md` and the active adapter's
   `describe()` (via `otto_describe_stack`) so the agent knows the concrete stack.

## Root docs inventory
- `OTTO_ENGINE_AND_ADAPTERS.md` — the MCP engine, IR, and adapter contract. (tooling, fullstack, server/client/webApp create)
- `OTTO_FOLDER_TAXONOMY.md` — role slots and placement rules. (all role-aware commands)
- `OTTO_WORKFLOWS.md` — feature/update/debug/preflight workflows. (plan, fullstack, server-new, debug)
- `OTTO_CONSTRAINTS.md` — always-apply guardrails. (all commands; critical for migrate/devOps/git)
- `OTTO_VOCABULARY.md` — shared quality terminology. (all commands)
- `OTTO_CODE_PATTERN_PROTOCOL.md` — authoring adapters/patterns. (tooling, sync)
- `OTTO_STACK_DETECTION.md` — auto-detect signatures, morphable stack codes, config merge. (detect, context, install)
- `OTTO_HOSTING_INFRASTRUCTURE_GUIDE.md` — account-agnostic AWS hosting blueprint (default: no-ALB + managed RDS + Graviton) with cheaper/costlier alternatives. (devOps, infra)
- `OTTO_EXTERNAL_BUILD_ENVIRONMENTS.md` — accessing/understanding apps that build outside the host (VM/remote/container): the Full-Disk-Access host read, the observe-only shared-folder stack manifest (no SSH), and the manifest -> knowledge-catalog pipeline. (detect, context, tooling)
- `OTTO_COMMAND_REGISTRY.json` — the command source of truth (drives resolution).

## Command -> docs
See `OTTO_COMMAND_REGISTRY.json` (`commands[].docs.critical` / `.high`) for the
authoritative per-command mapping. The registry is the single source of truth; this
file is the human-readable companion.

## Local knowledge base
`/otto-local-kb` is the project-local counterpart to `/otto-KB`. Where `/otto-KB` edits the
universal otto knowledge base in the otto root, `/otto-local-kb` records application-specific
context — especially how the app interrelates with the auto MCP infrastructure — into a
per-repo `<repo>/.otto/knowledge/` folder that stays with the app and is never promoted
upstream. It loads `OTTO_CONTEXT_INDEX.md` + `OTTO_VOCABULARY.md` (critical) and
`OTTO_ENGINE_AND_ADAPTERS.md` + `OTTO_FOLDER_TAXONOMY.md` (high), and runs
`otto_describe_stack` to ground records in the live stack/adapter.

## Local commands
`/otto-local-tool` is the project-local counterpart to `/otto-tooling`. Where
`/otto-tooling` authors universal commands in the otto root (registry +
`root/commands/`), `/otto-local-tool` adds a command that applies only to the current
Otto-based project: source of truth `<repo>/.otto/commands/`, install copy in
`.cursor/commands/`. Those files are **never** synced or promoted to the otto root.
`/otto-sync` (via `tools/resolve-commands.js`) overlays them after writing the
universal set, and skips a local name that collides with the registry. It loads
`OTTO_CONTEXT_INDEX.md` + `OTTO_CONSTRAINTS.md` (critical) and
`OTTO_CODE_PATTERN_PROTOCOL.md` + `OTTO_VOCABULARY.md` (high).

## Application pointer commands
Each app folder in `server/`, `client/`, and `webApps/` also gets a generated
`/<folder-name>` command (see `OTTO_FOLDER_TAXONOMY.md`). Those files are
produced by `root/engine/src/config/appCommands.js` during detect/write, link,
init, and command resolve — not authored into the universal registry.

## Pattern docs
Each pattern contributes its own docs, loaded after the root docs for the same command:
- otto-gmf (flagship example): `patterns/otto-gmf/docs/*` (e.g. GMF_FULLSTACK_WORKFLOW.md, DATABASE_ADAPTERS.md, GMF_WEBAPP_ARCHITECTURE.md).

## Maintenance
Update this index and `OTTO_COMMAND_REGISTRY.json` together when adding commands, docs,
or patterns. Pattern-specific docs are registered in the pattern, not here.
