---
description: Sync GMF commands across Cursor, local Claude, and other agents using the GMF extension
---

Synchronize GMF commands and documentation so all agents (Cursor agent, local macOS Claude agent, and any other environment using the GMF extension) use the same command set and context.

## What Gets Synced

- **Command files** — All `gmf-*.md` from the GMF extension → `.cursor/commands/`
- **Claude command docs** — Regenerated `.claude/skills/gmf/command-docs.md` from the registry
- **Legacy index** — `resources/gql-mcp-fullstack-code-designer/docs/GMF_COMMANDS.json` (for backward compatibility)

**Source of truth:**  
`resources/gql-mcp-fullstack-code-designer/docs/COMMAND_REGISTRY.json` and  
`resources/gql-mcp-fullstack-code-designer/commands/*.md`

## How to Run Sync

From the **project root** (`production/`):

```bash
bash resources/gql-mcp-fullstack-code-designer/scripts/sync-commands.sh
```

**Options:**

- `--commands-only` — Only copy command files to `.cursor/commands/`
- `--docs-only` — Only regenerate command-docs.md and GMF_COMMANDS.json
- `--check` — Dry run; show what would be synced
- `--symlink` — Use symlinks instead of copies (useful for development)

## When to Use /gmf-sync

- After **adding or editing** a GMF command in the extension (e.g. new `.md` in `resources/gql-mcp-fullstack-code-designer/commands/` or changes in `COMMAND_REGISTRY.json`)
- After **pulling** repo changes that touch GMF commands, so Cursor and local Claude see the same commands
- When **another agent** (e.g. local Claude on macOS) will use this project and you want it to have the latest GMF command set

## Cross-Agent Persistence

| Agent / Environment      | How it gets GMF commands                                      |
|-------------------------|----------------------------------------------------------------|
| **Cursor**              | Reads `.cursor/commands/`; updated by running `sync-commands.sh` |
| **Local Claude (macOS)**| Uses `.claude/skills/gmf/` and project files; run sync in repo so `command-docs.md` and command list are current |
| **Other agents**        | Same repo + run `sync-commands.sh` from project root to refresh `.cursor/commands/` and generated docs |

There is no separate "GMF extension install" for local Claude: the extension lives in the repo under `resources/gql-mcp-fullstack-code-designer/`. Any agent with this repo runs the same sync script to stay aligned.

## After Adding a New Command

1. Add the command file to `resources/gql-mcp-fullstack-code-designer/commands/<command-name>.md`.
2. Add an entry to `resources/gql-mcp-fullstack-code-designer/docs/COMMAND_REGISTRY.json` (name, category, description, docs).
3. Run: `bash resources/gql-mcp-fullstack-code-designer/scripts/sync-commands.sh`
4. Optionally update `.claude/skills/gmf/SKILL.md` to list the new command in the right section.

## Related

- **Edit the tool system** → `/gmf-tooling`
- **Save a build plan** → `/gmf-save-plan`
- **Full sync script** — `resources/gql-mcp-fullstack-code-designer/scripts/sync-commands.sh`
- **Install only** (no doc regen) — `resources/gql-mcp-fullstack-code-designer/scripts/install-commands.sh`
