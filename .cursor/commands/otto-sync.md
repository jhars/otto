---
description: Resolve + install otto commands into a repo (Cursor/Claude) for the active pattern; overlays project-local commands from <repo>/.otto/commands/ without promoting them to the otto root.
---

# otto-sync

**Active stack:** unresolved (no active pattern)
**Pattern:** unresolved (resolved from otto.config.json)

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
4. **User-type commands** — one `/otto-usertype-<CallName> (<Kind>)` file per
   profile in `otto.local/information/user-types/` (generated as
   `.cursor/commands/otto-usertype-<CallName>.md`; the profile is the source
   of truth; not in the universal registry). Stale user-type commands are
   removed when the profile is gone. The prefixed command is skipped when
   that full name is already a command.
5. **Cline slash commands** for that same set. Each file only links to
   `.cursor/commands/<name>.md` (the procedure stays there). Templates live in
   `root/agents/cline/`.
   - `<repo>/.clinerules/workflows/<name>.md` — the folder VS Code Cline reads.
     Invoke with `/<name>.md` (for example `/otto.md`).
   - `<repo>/.cline/workflows/<name>.md` — the same workflow for Cline versions
     that read `.cline/workflows`.
   - `<repo>/.cline/skills/<name>/SKILL.md` — `/<name>` when the slug is a
     lowercase Cline skill name.
6. **Cline terminal rule** `<repo>/.clinerules/terminal-safety.md`, from
   `root/agents/cline/terminal-safety.md`. Left alone if the file exists and is
   not Otto-managed.
7. **Continue.dev prompts** for that same set: `<repo>/.continue/prompts/<name>.md`.
   Each file only links to `.cursor/commands/<name>.md`. The front-matter `name`
   is the slash command (`/otto`). Template: `root/agents/continue/`.
8. **Claude Code skills** for that same set: `<repo>/.claude/skills/<name>/SKILL.md`.
   Each file only links to `.cursor/commands/<name>.md`. The directory name is
   the slash command (`/otto`). `disable-model-invocation: true`, so the user
   invokes it. Template: `root/agents/claude/`. Point the VS Code Claude Code
   agent at `tools/claude-agent.js` (`root/docs/OTTO_CLAUDE_AGENT.md`).

Local commands are **never** copied to the otto root, the universal registry,
`root/commands/`, `root/agents/cline/`, `root/agents/continue/`, or `root/agents/claude/`. A local command whose name collides
with a registry command is skipped (local commands cannot shadow universal ones).
Application pointer commands that collide with a registry or local name get a
`role-` prefix (e.g. `/webApps-admin`) or are skipped. User-type commands that
collide are skipped (the call name is not prefixed). Cline, Continue, and Claude
Code links for both stay in this repo.

## Toolkit repository
When `<repo>` is the Otto toolkit repository (the install that contains
`root/` and `patterns/`), this command installs only the toolkit command set:
registry entries with `toolkit: true`, then `otto.admin/commands/`. It does
not install the rest of the registry, pattern commands (for example
`/otto-ios`), `<repo>/.otto/commands/`, application pointer commands, or
user-type commands. It deletes previously installed command files in that
repo's `.cursor/commands/` that are outside the set, and prunes the matching
Cline, Continue, and Claude Code stubs. Application projects still receive the full set
above.

## How to run
1. Confirm the active stack with `otto_describe_stack` (the MCP engine loads the unresolved adapter).
2. Resolve + install from the otto root into this repo:
   ```bash
   node tools/resolve-commands.js --config <repo>/otto.config.json --out <repo>/.cursor/commands
   ```
   Run that from the otto root (`<otto-home>/tools/resolve-commands.js`). The
   resolver writes the universal set, then overlays `<repo>/.otto/commands/`.
   The same run installs Cline workflow and skill links, Continue.dev prompts
   under `<repo>/.continue/prompts/`, Claude Code skills under
   `<repo>/.claude/skills/`,
   and copies `root/design/figma-plugin/` into `<repo>/UIDesign/figma-plugin/`
   when that manifest is not already there.
3. Verify `.cursor/commands/` contains both the registry commands and any local
   `otto-*.md` files, and that `.clinerules/workflows/`,
   `.continue/prompts/`, and `.claude/skills/` link at those files.
   Do **not** add local command files to the otto root as part of this sync.

## MCP tools this command drives
- (no direct MCP tools; this is a context/workflow command)

## Context loaded for this command
- CRITICAL: root/docs/OTTO_CODE_PATTERN_PROTOCOL.md
- HIGH: root/docs/OTTO_CONTEXT_INDEX.md
- HIGH: root/docs/OTTO_CLAUDE_AGENT.md

## Constraints
Always apply `root/docs/OTTO_CONSTRAINTS.md` (never auto-commit, never auto-migrate,
never edit generated files, respect role isolation, split shell previews into one
copy-pasteable command per block). Honor any "not yet mapped" roles reported by the
active adapter. Never promote `<repo>/.otto/commands/` to the otto root.
