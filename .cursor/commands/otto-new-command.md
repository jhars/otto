---
description: Add one universal /otto-* command to the framework. Prompt shape: <slug>, <description> (first comma separates). Updates OTTO_COMMAND_REGISTRY.json, optional root/commands/ override, then resolve/install (no /otto-sync needed).
---

# otto-new-command

**Active stack:** unresolved (no active pattern)
**Pattern:** unresolved (resolved from otto.config.json)

Add one new **universal** `/otto-*` command to the **Otto framework** (`/otto-framework`):
registry entry, optional `root/commands/` override, then resolve/install into the
current project. Not for project-local commands — use `/otto-local-tool`.

## Prompt shape (required)
The user supplies **one slug and one description**, separated by the **first comma**:

```text
/otto-new-command <slug>, <description of what the command does>
```

Examples:

```text
/otto-new-command deploy-check, Run pre-deploy checks across every app in the otto project
/otto-new-command my-widget, Explain the My Widget integration surface for this stack
```

### Parse rules
1. Split on the **first** comma only; trim both sides. If there is no comma, ask for
   `slug, description` and stop.
2. **Slug** → registry name `otto-<slug>`:
   - lowercase, spaces → hyphens, strip leading/trailing hyphens,
   - if the user already included an `otto-` prefix, do not duplicate it,
   - reject empty slug, invalid characters, or collision with an existing registry name
     (offer rename or update flow via `/otto-tooling` instead).
3. **Description** → `description` field in `OTTO_COMMAND_REGISTRY.json` and the
   generated command front matter. One or two sentences; state what the command does and
   when to use it.

## What to do (framework persist — mandatory)
Work against the **framework root** (`/otto-framework`). Do not author into
`.cursor/commands/` alone.

1. Choose `category`, `drivesTools`, `roleAware`, and `docs.critical` / `docs.high`
   from sibling commands with similar behavior (`OTTO_CONTEXT_INDEX.md`,
   `OTTO_COMMAND_REGISTRY.json`). Default `drivesTools` to `[]` unless MCP tools are
   obvious.
2. Add the entry to `root/docs/OTTO_COMMAND_REGISTRY.json`. Leave `toolkit`
   unset. Set `toolkit: true` only when the command belongs in the framework
   repository's own Cursor window (authoring or orienting the install).
   Application and pattern commands omit it, so they install into Otto
   application projects and stay out of this window.
3. If the standard generated template is not enough, add `root/commands/otto-<slug>.md`
   using `unresolved (no active pattern)`, `unresolved`, `- (no direct MCP tools; this is a context/workflow command)`, `- CRITICAL: root/docs/OTTO_CONTEXT_INDEX.md
- CRITICAL: root/docs/OTTO_CODE_PATTERN_PROTOCOL.md
- CRITICAL: root/docs/OTTO_VOCABULARY.md
- HIGH: root/docs/OTTO_CONSTRAINTS.md
- HIGH: root/docs/OTTO_ENGINE_AND_ADAPTERS.md`,
   `Add one universal /otto-* command to the framework. Prompt shape: <slug>, <description> (first comma separates). Updates OTTO_COMMAND_REGISTRY.json, optional root/commands/ override, then resolve/install (no /otto-sync needed).`.
4. Re-resolve and install (do not ask the user to run `/otto-sync`):

```bash
node tools/resolve-commands.js --config <app-repo>/otto.config.json --out <app-repo>/.cursor/commands
```

When there is no `otto.config.json`, use:

```bash
node tools/resolve-commands.js --pattern <activePattern> --out <repo>/.cursor/commands
```

5. Verify `.cursor/commands/otto-<slug>.md` exists. Mention `/otto-tooling` for
   follow-up doc/KB/engine changes that surround the new command.

## MCP tools this command drives
- (no direct MCP tools; this is a context/workflow command)

## Context loaded for this command
- CRITICAL: root/docs/OTTO_CONTEXT_INDEX.md
- CRITICAL: root/docs/OTTO_CODE_PATTERN_PROTOCOL.md
- CRITICAL: root/docs/OTTO_VOCABULARY.md
- HIGH: root/docs/OTTO_CONSTRAINTS.md
- HIGH: root/docs/OTTO_ENGINE_AND_ADAPTERS.md

## Constraints
Apply `root/docs/OTTO_CONSTRAINTS.md`. Never add project-local commands to the registry;
never auto-commit. Honor "not yet mapped" roles from `otto_describe_stack` when the
new command is role-aware.
