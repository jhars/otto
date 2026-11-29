# otto.local — project

Project-level local knowledge for this otto project.

This folder holds **information, commands, docs, and a knowledge base** that
apply across the project (more than one app type, or the project as a whole).

## Layout
- `information/` — project facts, conventions, and cross-app notes
- `commands/` — project-level command notes (installable slash commands stay in `.otto/commands/` via `/otto-local-tool`)
- `docs/` — project documentation
- `knowledge-base/` — curated project knowledge topics
- `INDEX.md` — index of project-level topics

## App-type folders
The same kinds of material, scoped to one app type in this project, live beside the apps:

- `server/otto.local.server/` — backend / API services
- `client/otto.local.client/` — front-of-house client apps (mobile/desktop)
- `webApps/otto.local.webApp/` — web applications (admin/management/portals)

## How otto uses it
- Auto-created whenever this project is **initialized or synced**
  (`otto init`, `otto install`/`otto sync`, and stack detect/write).
- Surfaced to the agent via `otto_describe_stack` (`localKnowledge`).

## Scope
- **Project-local only.** These notes live with this repo and are **never** promoted
  to the otto root or shared across projects.
- App-type notes belong in that slot's `otto.local.<app-type>/` folder.
- Engine-facing MCP interrelation notes stay in `.otto/knowledge/` via `/otto-local-kb`.
