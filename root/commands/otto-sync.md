---
description: {{DESCRIPTION}}
---

# otto-sync

**Active stack:** {{STACK_SUMMARY}}
**Pattern:** {{PATTERN}} (resolved from otto.config.json)

Resolve + install otto commands into a repo (Cursor/Claude) for the active pattern.

## What gets installed
1. **Universal commands** from the otto root registry (`root/docs/OTTO_COMMAND_REGISTRY.json`
   + `root/commands/` + optional `patterns/<pattern>/commands/` overrides).
2. **Project-local commands** from `<repo>/.otto/commands/*.md` (authored via
   `/otto-local-tool`). These overlay onto `.cursor/commands/` **after** the
   universal set. They stay in this repo.
3. **Application pointer commands** — one `/<folder-name>` file per app in
   `server/`, `client/`, or `webApps/` (generated from the project inventory;
   not authored, not in the universal registry). Stale pointer commands are
   removed when the app is gone.

Local commands are **never** copied to the otto root, the universal registry, or
`root/commands/`. A local command whose name collides with a registry command is
skipped (local commands cannot shadow universal ones). Application pointer
commands that collide with a registry or local name get a `role-` prefix
(e.g. `/webApps-admin`) or are skipped.

## How to run
1. Confirm the active stack with `otto_describe_stack` (the MCP engine loads the {{PATTERN}} adapter).
2. Resolve + install from the otto root into this repo:
   ```bash
   node tools/resolve-commands.js --config <repo>/otto.config.json --out <repo>/.cursor/commands
   ```
   Run that from the otto root (`<otto-home>/tools/resolve-commands.js`). The
   resolver writes the universal set, then overlays `<repo>/.otto/commands/`.
3. Verify `.cursor/commands/` contains both the registry commands and any local
   `otto-*.md` files. Do **not** add local command files to the otto root as part
   of this sync.

## MCP tools this command drives
{{TOOLS_LIST}}

## Context loaded for this command
{{DOCS_LIST}}

## Constraints
Always apply `root/docs/OTTO_CONSTRAINTS.md` (never auto-commit, never auto-migrate,
never edit generated files, respect role isolation, split shell previews into one
copy-pasteable command per block). Honor any "not yet mapped" roles reported by the
active adapter. Never promote `<repo>/.otto/commands/` to the otto root.
