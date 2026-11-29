# otto.local.webApp — webApps

Local knowledge for **web applications — admin/management/portals (the `webApps/` role slot)** in this project.

This folder holds the same kinds of material as the project-level `otto.local/`
folder — information, commands, docs, and a knowledge base — scoped to the
app(s) in the `webApps/` role slot.

## Layout
- `information/` — facts, conventions, and notes for this app type
- `commands/` — command notes for this app type (installable slash commands stay in `.otto/commands/` via `/otto-local-tool`)
- `docs/` — documentation for this app type
- `knowledge-base/` — curated knowledge topics for this app type
- `INDEX.md` — index of topics in this folder
- Topic `*.md` files already at this folder's root stay here

## How otto uses it
- Auto-created whenever this project is **initialized or synced**
  (`otto init`, `otto install`/`otto sync`, and stack detect/write).
- A legacy `webApps/otto.local/` folder is renamed to `webApps/otto.local.webApp/` when the new folder does not already exist.
- Surfaced to the agent via `otto_describe_stack` (`localKnowledge`) so otto consults it before planning or writing code in this slot.

## Scope
- **Project-local and app-type-scoped.** These notes live with this repo and are **never** promoted to the otto root or shared across projects.
- Project-wide notes belong in the repo-root `otto.local/` folder.
- Engine-facing MCP interrelation notes stay in `.otto/knowledge/` via `/otto-local-kb`.
