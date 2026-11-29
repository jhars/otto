---
description: TERMINAL command — run `otto init` in your shell to set up an otto project
---

# otto-init

> ⌨️ **This is a terminal command, not an AI chat command.** Run it in your shell:
>
> ```bash
> otto init            # interactive
> otto init my-app     # name the project dir
> otto init . --yes    # non-interactive, current dir, all defaults
> ```

**Active stack (once configured):** {{STACK_SUMMARY}}

`otto init` mirrors the classic project-setup flow, adapted to the otto taxonomy and
engine. It is deterministic for prompts + scaffolding, but engine/agent-assisted: it
runs stack detection to suggest a pattern and emits `SETUP_PLAN.md` for the agent.

## What it asks
- Project name + description
- **Tech Stack:** choose a pre-existing **CODE** (e.g. `GMF`), create a new one, none (start without a stack), or “I will add project folders to the server/client/webapp directories and you can auto-detect”
- Project type (fullstack / mobile+server / webapp / server+db) — skipped for auto-detect
- Role directory names (planted into `server/`, `client/`, `webApps/`) — empty slots for auto-detect
- Database (type + name) — attached to the primary app folder; each server / webApp / client may also have its own
- **Git mode** (universal vs per-app) — chosen once, up front

Host/port are not asked; defaults are written for the dashboard (server `:4000`, Expo `:8081`,
Vite `:5173` / Angular `:4200`, Postgres `:5432`). Edit `otto.config.json` to change.

## What it does
1. Writes `otto.config.json` (roles, git.mode, apps + default status endpoints, `activePattern` / `stackCode` when chosen).
2. Runs `tools/otto-install.sh` when a CODE is chosen; otherwise wires MCP only until detect/install.
3. Writes a `/<folder-name>` application pointer command for each app in `server/`, `client/`, and `webApps/`, and refreshes `/otto-usertype-<CallName> (<Kind>)` user-type commands from `otto.local/information/user-types/`.
4. Writes the agent action guards (`.cursor/rules/otto-no-remote-git-push.mdc`, `.cursor/rules/otto-no-aws-service-update.mdc`, `.cursor/rules/otto-no-terraform-aws-update.mdc`, and `.cursor/hooks.json`). The hook honors an unexpired `.otto/command-allow.json` from `/otto-allow-commands`.
5. Scaffolds role folders from the stack templates (or empty stubs / empty slots).
6. Applies the chosen git mode (see `OTTO_GIT_MODES.md`).
7. Emits `SETUP_PLAN.md` — the agent hand-off.

## If the user types `/otto-init` in chat
Explain that setup runs in the terminal, and show the commands above. Then, after they
run it, continue from `SETUP_PLAN.md`.

## Flags (non-interactive)
`--yes/-y`, `--name`, `--description`, `--pattern|--code|--stack`, `--stack-mode`,
`--type`, `--server`, `--client`, `--webapp`, `--database`, `--db-name`,
`--git-mode`, `--skip-install`, `--no-git`.

## Context loaded for this command
{{DOCS_LIST}}
