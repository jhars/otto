---
description: Evolve the Otto framework (/otto-framework): universal knowledge base, docs, engine/adapters/patterns, and how /otto-* commands are registered, documented, and installed; auto-persists to OTTO_HOME by default (no /otto-sync needed). For one new universal command use /otto-new-command <slug>, <description>.
---

# otto-tooling

**Active stack:** unresolved (no active pattern)
**Pattern:** unresolved (resolved from otto.config.json)

Work on the **Otto framework** (`/otto-framework`): the universal knowledge base, docs,
engine/adapters, and how specific `/otto-*` commands are defined, documented, and
installed into Otto-based application projects. Use this command when the task spans
more than a single new slash command — registry + KB + engine + pattern changes — or
when you need to explain or adjust how commands interact with the pre-defined framework
structure.

For **one new universal command** with a fixed prompt shape, prefer **`/otto-new-command
<slug>, <description>`** (see `root/commands/otto-new-command.md`).

## Relationship to `/otto-framework`
- **`/otto-framework`** — read/orient: framework folder layout, `root/knowledge/`,
  command registry sources, install/distribution paths (`tools/resolve-commands.js`,
  `otto install`, `/otto-sync`).
- **`/otto-tooling` (this command)** — write/evolve: persist changes into that tree
  (docs, knowledge, engine, patterns, registry) and re-resolve installs so application
  projects pick up behavior. Every change should remain consistent with
  `OTTO_CONTEXT_INDEX.md` (what each command loads) and `OTTO_VOCABULARY.md`.

## Source of truth (under framework root)
Command definitions are **not** authored directly in a project's `.cursor/commands/`
(those are generated installs). Canonical sources:
- `root/docs/OTTO_COMMAND_REGISTRY.json` — every agnostic command + doc mapping.
- `root/commands/<name>.md` — optional hand-authored override (`{{…}}` tokens).
- `patterns/<pattern>/commands/<name>.md` — optional stack-specific override.
- `root/knowledge/`, `root/docs/OTTO_*.md` — universal KB and guardrails commands load.

`tools/resolve-commands.js` merges these into each repo's `.cursor/commands/`,
then installs Cline workflow and skill links (see `root/agents/cline/`),
Continue.dev prompts under `.continue/prompts/` (see `root/agents/continue/`),
and Claude Code skills under `.claude/skills/` (see `root/agents/claude/`).
Those files point at the resolved command markdown; they are not a second copy
of the procedure. `tools/claude-agent.js` is the script to point the VS Code
Claude Code agent at. It runs that same resolve and prints the project path.
Process: `root/docs/OTTO_CLAUDE_AGENT.md`.

## Exception — project-local commands (`/otto-local-tool`)
Commands authored via `/otto-local-tool` are **not** framework changes. They live in
`<repo>/.otto/commands/` and install only into that repo's `.cursor/commands/`,
the matching Cline links under `.cline/`, Continue prompts under
`.continue/prompts/`, and Claude Code skills under `.claude/skills/`.
**Never** add them to `OTTO_COMMAND_REGISTRY.json`, `root/commands/`, or
`patterns/<pattern>/commands/`. Route project-only workflows to `/otto-local-tool`.

## Stack reference commands (`requiresTech`)
A reference command that applies only when a platform is detected is still a framework command. Set `requiresTech` on the registry entry (for example `["strapi"]`) and do **not** set `toolkit`. Leave the hand-authored prompt in `root/commands/`. The resolver does not install it into every project or into the toolkit window.

When detection finds that tech on a **server** app, it writes the command into `server/otto.local.server/commands/` and installs the slash command. Strapi's commands are:

- `/otto-strapi-collection` — the name Strapi uses for a table (a collection)
- `/otto-strapi-entry` — the name Strapi uses for one record in a collection

The signal is an `@strapi/*` package in that server app. Do not author these as `/otto-local-tool` copies, and do not install them into `client/` or `webApps/`.

## Default behavior — auto-persist to the framework root (no `/otto-sync` needed)
**Every `/otto-tooling` run writes to the Otto framework install (`OTTO_HOME` / `ottoHome`)
by default.** New or updated universal commands, docs, and knowledge are persisted there
proactively — **without** asking the user to run `/otto-sync`. Never leave a universal
command as a one-off only in one project's `.cursor/commands/`.

### New or renamed universal command
Either the user invoked **`/otto-new-command <slug>, <description>`** or this command
with the same intent — follow the same steps:
1. Registry entry in `root/docs/OTTO_COMMAND_REGISTRY.json`.
2. Optional `root/commands/<name>.md` override.
3. Re-resolve + install yourself:

```bash
node tools/resolve-commands.js --config <repo>/otto.config.json --out <repo>/.cursor/commands
```

4. Registry + `root/commands/` are the deliverable; `.cursor/commands/`, the
   Cline links under `.cline/`, Continue prompts, and Claude Code skills are downstream.

### New or updated information (KB, docs, engine, patterns)
Write under the appropriate framework path — `root/docs/`, `root/knowledge/`,
`root/engine/`, `patterns/<pattern>/`, etc. Update `OTTO_CONTEXT_INDEX.md` or
vocabulary when command↔doc relationships change.

This auto-persist step is mandatory and is not gated on approval of a dry-run plan for
registry/KB/doc-only work; engine/code changes still follow `OTTO_WORKFLOWS.md`
(dry-run file plan → approval when applicable).

## MCP tools this command drives
- (no direct MCP tools; this is a context/workflow command)

## Context loaded for this command
- CRITICAL: root/docs/OTTO_ENGINE_AND_ADAPTERS.md
- CRITICAL: root/docs/OTTO_CODE_PATTERN_PROTOCOL.md
- CRITICAL: root/docs/OTTO_CONTEXT_INDEX.md
- CRITICAL: root/docs/OTTO_VOCABULARY.md
- HIGH: root/docs/OTTO_WORKFLOWS.md
- HIGH: root/docs/OTTO_CONSTRAINTS.md
- HIGH: root/docs/OTTO_CLAUDE_AGENT.md

## How to run
1. Orient with `/otto-framework` when the framework root or install layout is unclear.
2. Confirm the active stack with `otto_describe_stack` when adapter/pattern context matters.
3. Follow `root/docs/OTTO_WORKFLOWS.md` for engine/adapter code; present dry-run plans
   before writing when the engine would emit files into role slots.
4. **Always** auto-persist to the framework root and re-resolve/install affected repos —
   never defer to `/otto-sync` alone.
5. Re-resolving the toolkit repository itself installs only registry commands
   marked `toolkit: true`, plus `otto.admin/commands/`. A new application or
   pattern command stays out of this window. Do not set `toolkit: true` on a
   command that belongs only in an Otto application project.

## Constraints
Always apply `root/docs/OTTO_CONSTRAINTS.md` (never auto-commit, never auto-migrate,
never execute a remote git push, an AWS service update, or a Terraform apply/destroy unless an unexpired command grant covers that class (#19) — otherwise print the terminal command, never edit
generated `.cursor/commands/`, `.cline/`, `.continue/prompts/`, or `.claude/skills/` stubs as source of truth, respect role isolation, split shell
previews into one copy-pasteable command per block, never promote local commands or
local KB to the framework root). Honor any "not yet mapped" roles reported by the
active adapter.
