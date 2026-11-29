---
description: {{DESCRIPTION}}
---

# otto.local

**Active stack:** {{STACK_SUMMARY}}
**Pattern:** {{PATTERN}} (resolved from otto.config.json)

> Role-aware: run `otto_describe_stack` and load `OTTO_FOLDER_TAXONOMY.md` so the
> knowledge lands in the project-level `otto.local/` folder or the correct
> app-type folder (`otto.local.server`, `otto.local.client`, `otto.local.webApp`).

Add or update **project-specific and app-specific information, commands, docs,
and knowledge-base material** in the local-knowledge folder that fits the context.
Expect the prompt to carry the information to record (or a question about existing
content). Treat the prompt as the source of what to persist, and use the current
context (the file being discussed, the app/role slot in play, the active task) to
pick **project level** or **one app type**.

## Where the folders live
Every otto project, scaffolded on `otto init` / `otto install` / `otto sync` and
surfaced via `otto_describe_stack` (`localKnowledge.dirs`):

```
otto.local/                    # project-level
server/otto.local.server/      # backend / API services
client/otto.local.client/      # front-of-house client apps (mobile/desktop)
webApps/otto.local.webApp/     # web applications — admin/management/portals
```

The project-level folder holds material relevant **across the otto project**.
Each app-type folder holds the **same kinds of material**, local to this project
and that app type. A legacy `<role>/otto.local/` folder is renamed to
`<role>/otto.local.<app-type>/` on the next sync (`webApps` uses the suffix `webApp`).

## Where this writes vs the other "local" commands (read carefully)
- **`/otto.local` (this command)** → `<repo>/otto.local/` when the material is
  project-level, or `<role>/otto.local.<app-type>/` when it is specific to one
  app type. Both hold information, commands, docs, and a knowledge base.
- `/otto-local-kb` → `<repo>/.otto/knowledge/` — engine-facing project KB,
  especially how this repo interrelates with the otto MCP infrastructure.
- `/otto-local-tool` → `<repo>/.otto/commands/` — an **installable** project-local
  slash command for this repo only. Notes about commands can live under
  `otto.local/**/commands/`; the command file that `/otto-sync` installs does not.

> Note on `/otto-tooling`: the *command definition* for `/otto.local` lives in the
> otto root (registry + this override). But when a developer *runs* `/otto.local`,
> its **output is project-local** — do NOT apply the `/otto-tooling` "auto-persist to
> root" default to the content this command produces. Everything written by
> `/otto.local` stays inside this repo's `otto.local/` and `otto.local.<app-type>/`
> folders and is **never** promoted to the otto root or shared across projects.

## Choosing the target (context-driven)
1. If the prompt names the project (cross-app, project conventions, project docs),
   write to the repo-root `otto.local/`.
2. If the prompt names a slot or app, write to that app-type folder:
   `server/otto.local.server/`, `client/otto.local.client/`, or
   `webApps/otto.local.webApp/`.
3. Otherwise infer from context: the app/file currently in focus, the role slot the
   task touches, and the role → app mapping from `otto_describe_stack`.
4. If the material is specifically how this repo maps onto the otto MCP engine,
   route to `/otto-local-kb`. If it is a new installable slash command for this
   repo only, route to `/otto-local-tool`.
5. If it is ambiguous between the project folder and an app-type folder, ask
   before writing.
6. Never invent a new folder name and never write this content into `.otto/` or
   the otto root.

## Layout inside each folder
```
<folder>/
├── README.md            # seeded on scaffold — what the folder is for (don't clobber a hand-edited one)
├── INDEX.md             # curated index of topics (create if missing)
├── information/         # facts, conventions, notes
├── commands/            # command notes for this scope
├── docs/                # documentation
├── knowledge-base/      # curated knowledge topics
└── <topic>.md           # legacy topic files at the folder root stay here
```
- Put **new** material in the matching subfolder (`information/`, `commands/`,
  `docs/`, or `knowledge-base/`).
- Topic markdown that already lives at the folder root stays there. Do not move
  it unless the prompt asks for that.
- The seeded `README.md` is left intact when it has been edited. Prefer
  appending/merging into an existing topic file over creating duplicates.
- Keep entries concise, dated, and scoped to a topic; refresh `INDEX.md` when a
  topic file is added or renamed.

## How to run
1. Run `otto_describe_stack` to ground the record in the live stack: role → app/tech
   mapping, the active pattern/adapter, and the `localKnowledge.dirs` list.
2. Determine the target from context (see **Choosing the target**). If that folder
   is missing, scaffold it (mirroring the seeded README and the four subfolders).
3. Read the target's existing files (README/INDEX/topics and the subfolders) so you
   extend rather than duplicate.
4. Present a **dry-run plan** (files to create/update + a diff summary) before writing.
5. On approval, write the file(s) and refresh that folder's `INDEX.md`. Keep
   everything inside the chosen `otto.local` or `otto.local.<app-type>` folder —
   never write this content to the otto root.

## MCP tools this command drives
{{TOOLS_LIST}}

## Context loaded for this command
{{DOCS_LIST}}

## Constraints
Apply `root/docs/OTTO_CONSTRAINTS.md` (never auto-commit, never auto-migrate, never
edit generated files, respect role isolation, split shell previews into one
copy-pasteable command per block). Additionally: this command's output is
**project-local** — never promote `otto.local/` or `otto.local.<app-type>/` content
to the otto root or the universal knowledge catalog.
