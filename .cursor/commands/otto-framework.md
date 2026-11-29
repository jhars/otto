---
description: Formal pointer to the Otto framework install (OTTO_HOME): folder structure, universal knowledge base (root/knowledge/), and agnostic command library (registry + root/commands/), plus how that source tree is distributed into the current Otto-based project. Read-only unless the prompt also requests framework changes.
---

# otto-framework

**Active stack:** unresolved (no active pattern)
**Pattern:** unresolved (resolved from otto.config.json)

Formal pointer to the **Otto framework** — the locally defined, stored, distributed,
and maintained **Otto install folder** (`OTTO_HOME`): its folder structure, universal
knowledge base, and agnostic command library. Use **`/otto-framework`** (or that phrase
in a prompt) when the work is about those sources and how they are installed into the
current Otto-based project — not about a single app under `server/`, `client/`, or
`webApps/`, and not only about `otto.config.json` (that file *binds* an application
project to the framework; see vocabulary below).

This is not the application suite (`/otto-project`), not stack inventory
(`/otto-context`), not glossary lookup (`/otto-define`),
not a search for an unnamed command (`/otto-search-for-tool`),
not the repository that holds this install (`/otto-root`),
not the hand-authored command files in `root/commands/` (`/otto-command`),
not the source of truth for data named in a prompt (`/otto-SoT`), and not
authoring new universal commands (`/otto-new-command` / `/otto-tooling`).

## Formal vocabulary
- **Otto framework** — the maintained install directory that contains `root/`
  (engine, docs, knowledge, command overrides), `patterns/` (code-pattern adapters),
  `tools/` (resolve, install, CLI helpers), and `otto.config.schema.json`. This is
  the canonical copy of the universal structure, KB, and command sources. It is
  versioned in git, updated on the machine that owns `OTTO_HOME`, and **distributed**
  into application repos via `otto install` / `/otto-sync`.
- **Otto framework folder** — same as **Otto framework**; the path resolved as
  `ottoHome` in an application's `otto.config.json`, else `OTTO_HOME`, else the engine's
  located install root when you are working inside the toolkit repository.
- **Otto-based application project** — the repo you are in when it contains
  `otto.config.json`: role slots, `.otto/`, `otto.local/`, and **installed** copies
  of framework commands under `.cursor/commands/`. It consumes the framework; it is not
  the framework source tree unless this repo *is* the install (`root/` present).
  The suite of apps in that repo is **`/otto-project`**.
- **Otto project (`/otto-project`)** — the suite of connected applications in
  `client/`, `server/`, and `webApps/` at a project root that already has
  `otto init` or equivalent (Cursor, VS Code, or Zed). Distinct from this
  framework install. `toolkit: true`, so the reference is installed in the
  toolkit repository window and in application projects.
- **Otto project file** — **`otto.config.json`** at the application project root.
  Points at `ottoHome`, pattern, roles, apps, git mode, and detection. Discuss config
  fields when the prompt asks; do not treat the project file as the whole framework.
- **Tube (`/otto-tube`)** — a saved OttoLine session connected to an Otto-framework
  Cursor project. The channel you communicate through to that Cursor codebase. Not
  the OttoLine application (`/ottoline`) and not this framework install.

## Framework layout (source of truth under `OTTO_HOME`)
Summarize what exists on disk (read directories; do not invent):

| Area | Path (under install root) | Role |
| --- | --- | --- |
| Agnostic docs + registry | `root/docs/` (`OTTO_COMMAND_REGISTRY.json`, `OTTO_*`) | Command→doc mapping, workflows, constraints |
| Command overrides | `root/commands/` | Hand-authored `/otto-*` bodies merged by the resolver. `/otto-command` refers to these files |
| Knowledge repository | `root/knowledge/` | Stack catalog, probe manifests — feeds patterns and agents |
| MCP engine + IR | `root/engine/` | Agnostic tools; adapters consume IR |
| Code patterns | `patterns/<id>/` | Stack adapters, pattern docs/commands |
| Install / resolve | `tools/resolve-commands.js`, `tools/otto-install.sh` | Merge registry → `.cursor/commands/`, then Cline, Continue, and Claude Code links |
| Claude Code pointer | `tools/claude-agent.js`, `root/agents/claude/`, `root/docs/OTTO_CLAUDE_AGENT.md` | Slash commands for the VS Code Claude Code agent |
| Toolkit-only admin | `otto.admin/` (install repo only) | Admin slash commands; not synced to app projects |

The toolkit repository's own Cursor window is not an application project.
Installing commands into that window keeps the toolkit set only (`toolkit: true`
plus `otto.admin/commands/`). `/otto-tooling` belongs there. Pattern commands
such as `/otto-ios` stay in application projects whose active pattern defines
them. `/otto-project` is in this window too: it names the suite in `client/`,
`server/`, and `webApps/`. `/otto-command` names the files in `root/commands/`.

## What to do
1. Resolve **framework root**: `otto.config.json` → `ottoHome`, else `OTTO_HOME`, else
   walk up for a directory containing `root/engine` and `root/docs/OTTO_COMMAND_REGISTRY.json`.
2. Resolve **application project root** when `otto.config.json` exists (walk up from cwd).
3. Report concisely:
   - absolute path to the **framework root**,
   - when in an app project: path to `otto.config.json` and how install/sync reaches
     `.cursor/commands/` and MCP wiring,
   - counts or highlights: registry command total, `root/commands/` overrides,
     `root/knowledge/` presence, active `patterns/` entries,
   - where **this session's cwd** sits relative to framework vs app project.
4. Call `otto_describe_stack` when it adds linkage (e.g. `localKnowledge.dirs`, active
   pattern, constraints) not obvious from the filesystem alone.
5. When the prompt names a slice (e.g. "command registry", "knowledge catalog",
   "pattern docs"), focus there and cite paths under the framework root.
6. Read-only unless the prompt explicitly requests framework or project changes
   (use `/otto-tooling`, `/otto-new-command`, `/otto-sync`, etc.).

## MCP tools this command drives
- `otto_describe_stack`

## Context loaded for this command
- CRITICAL: root/docs/OTTO_FOLDER_TAXONOMY.md
- CRITICAL: root/docs/OTTO_VOCABULARY.md
- CRITICAL: root/docs/OTTO_CONTEXT_INDEX.md
- HIGH: root/docs/OTTO_CLI.md
- HIGH: root/docs/OTTO_CODE_PATTERN_PROTOCOL.md
- HIGH: root/docs/OTTO_ENGINE_AND_ADAPTERS.md
- HIGH: root/docs/OTTO_CLAUDE_AGENT.md

## Constraints
Apply `root/docs/OTTO_CONSTRAINTS.md`. Read-only by default — no writes, commits, or
environment changes unless the prompt requests them separately.
