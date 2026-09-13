---
description: {{DESCRIPTION}}
---

# otto-tooling

**Active stack:** {{STACK_SUMMARY}}
**Pattern:** {{PATTERN}} (resolved from otto.config.json)

Meta-level work on the otto toolkit itself (engine, adapters, commands).

## Source of truth
The **otto root repository** owns the toolkit. Command definitions are **not** authored
directly in a project's `.cursor/commands/` (those are generated installs). The canonical
sources are:
- `root/docs/OTTO_COMMAND_REGISTRY.json` — the single registry of every agnostic command.
- `root/commands/<name>.md` — optional hand-authored override body (a Markdown template
  that uses the standard `{{…}}` substitution tokens for stack summary, pattern, tools
  list, and docs list).
- `patterns/<pattern>/commands/<name>.md` — optional stack-specific override.

`tools/resolve-commands.js` merges these into each repo's `.cursor/commands/`.

## Exception — project-local commands (`/otto-local-tool`)
Commands authored via `/otto-local-tool` are **not** toolkit changes. They live in
`<repo>/.otto/commands/` and install only into that repo's `.cursor/commands/`.
**Never** add them to `OTTO_COMMAND_REGISTRY.json`, `root/commands/`, or
`patterns/<pattern>/commands/`. `/otto-sync` reinstalls them from the local folder
and must never copy them upstream. If the request is clearly a project-only
workflow, route it to `/otto-local-tool` instead of persisting it here.

## Default behavior — auto-persist to the otto root (no `/otto-sync` needed)
**Every `/otto-tooling` run automatically writes its output to the initial otto root
folder by default.** New or renamed **universal** commands **and any new information**
(docs, knowledge, engine/adapter/config changes) are persisted upstream to the otto
root as the primary deliverable — do this proactively, without being asked, and
**without requiring the user to run `/otto-sync`**. Never leave a *universal*
command as a one-off in a single project's `.cursor/commands/` (or anywhere else
project-local). Project-local commands are the exception above.

For a new or renamed **command**:
1. Add (or update) the command's entry in `root/docs/OTTO_COMMAND_REGISTRY.json`
   (`name`, `category`, `description`, `docs`, and `drivesTools` / `roleAware` as needed).
2. If the command needs behavior beyond the standard template, author a root override at
   `root/commands/<name>.md` using the standard substitution tokens described above.
3. Immediately re-resolve + install into the current repo **yourself, as part of this
   run** (the user does not invoke `/otto-sync` — you run the resolver directly):
   ```bash
   node tools/resolve-commands.js --config <repo>/otto.config.json --out <repo>/.cursor/commands
   ```
   Verify the generated `.cursor/commands/<name>.md` was written, and install into the
   other otto repos on the machine when relevant.
4. Treat the registry + `root/commands/` change as the deliverable; the generated project
   file is downstream output, not the source.

For new **information** (docs, knowledge, engine/adapter or schema changes): by default
write it into the appropriate otto-root location — `root/docs/`, `root/knowledge/`,
`root/engine/`, `patterns/<pattern>/`, etc. — so it is durable and shared across projects.

This auto-persist step is mandatory and is not gated on approval of the code plan below:
persisting the toolkit change to the otto root is the whole point of `/otto-tooling`.

## MCP tools this command drives
{{TOOLS_LIST}}

## Context loaded for this command
{{DOCS_LIST}}

## How to run
1. Confirm the active stack with `otto_describe_stack` (the MCP engine loads the {{PATTERN}} adapter).
2. Follow the agnostic workflow in `root/docs/OTTO_WORKFLOWS.md`; the adapter emits stack-specific code.
3. The engine returns a **dry-run file plan** by default — present it and get approval before writing.
4. **Always** auto-persist the toolkit change to the otto root folder as described in
   **Default behavior** above (registry + `root/commands/` + any docs/knowledge), then
   re-resolve/install into the affected repos yourself — never defer this to `/otto-sync`.

## Constraints
Always apply `root/docs/OTTO_CONSTRAINTS.md` (never auto-commit, never auto-migrate, never edit generated files, respect role isolation, split shell previews into one copy-pasteable command per block, never promote local commands or local KB to the otto root). Honor any "not yet mapped" roles reported by the active adapter.
