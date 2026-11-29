---
description: Capture and maintain application-specific knowledge for THIS project in a project-local knowledge base (<repo>/.otto/knowledge/) — contextual details about the app and, importantly, how it interrelates with the auto MCP infrastructure (role-slot mapping, detected stack, synthesized-adapter behavior, endpoints/config, conventions, and gotchas). Complements /otto-KB (universal): this output stays LOCAL to the project and is never promoted to the otto root.
---

# otto-local-kb

**Active stack:** unresolved (no active pattern)
**Pattern:** unresolved (resolved from otto.config.json)

Capture and maintain **application-specific** knowledge for the current project: the
contextual facts an agent needs to work well in *this* codebase, with special emphasis
on **how the app interrelates with the auto MCP infrastructure** (the otto engine,
detected stack, and the adapter that serves this repo).

Expect the prompt to carry the contextual information to record (or a question about
existing local context). Treat the prompt as the source of the knowledge to persist.

## Local vs universal — where this writes (read carefully)
This command is the **project-local** counterpart to `/otto-KB`:
- `/otto-KB` edits the **universal** otto knowledge base in the otto root.
- `/otto-local-kb` writes **only** into this repo's local KB and **must never** promote
  that content upstream to the otto root. Application-specific context is intentionally
  local; it stays with the app.
- Project-level and app-type information, commands, docs, and knowledge base that are
  not engine/MCP state belong in `<repo>/otto.local/` or `<role>/otto.local.<app-type>/`
  via `/otto.local`, not in `.otto/knowledge/`.

> Note on `/otto-tooling`: the *command definition* for `/otto-local-kb` lives in the
> otto root (registry + this override). But when a developer *runs* `/otto-local-kb`, its
> **output is local** — do not apply the `/otto-tooling` "auto-persist to root" default to
> the KB content this command produces.

## Local KB location & layout
Persist to a project-local knowledge folder (alongside otto's other per-repo state under
`.otto/`):

```
<repo>/.otto/knowledge/
├── INDEX.md                 # human + agent index of local topics (curated, editable)
├── mcp-interrelation.md     # how THIS app maps onto the otto MCP infrastructure
└── <topic>.md              # one file per contextual topic as they accumulate
```

- If `.otto/knowledge/` (or `INDEX.md`) does not exist, scaffold it on first run.
- Prefer appending/merging into an existing topic file over creating duplicates.
- Keep entries concise, dated, and scoped to a topic; update `INDEX.md` whenever a topic
  file is added or renamed.

## What to capture
General application context:
- Architecture, module boundaries, and how key features interrelate.
- Project conventions, naming, and patterns that differ from stack defaults.
- Environment specifics (local endpoints, ports, seeded accounts) and known gotchas.

MCP-infrastructure interrelation (the emphasis of this command):
- How this repo's role slots (`client` / `server` / `webApps` / `resources`) map to the
  actual apps here, and which slot holds what.
- The **detected stack** per role and which **adapter** serves the repo (curated pattern
  vs the **synthesized** virtual adapter), plus any "not yet mapped" capabilities.
- How the app expects otto MCP tools to behave against it (what `otto_generate` should
  target, migration/codegen quirks, preflight/dev-service specifics).
- Config facts from `otto.config.json` worth remembering (git mode, endpoints, build
  environments) and how they change agent behavior.

## How to run
1. Run `otto_describe_stack` to ground the record in the live stack: active pattern/adapter,
   role → tech mapping, detected stack, and constraints. Fold the relevant facts into the
   local KB (especially `mcp-interrelation.md`).
2. Read any existing `.otto/knowledge/INDEX.md` so you extend rather than duplicate.
3. Take the contextual information from the prompt, pick or create the right topic file,
   and present a **dry-run plan** (files to create/update + a diff summary) before writing.
4. On approval, write the local KB files and refresh `INDEX.md`. Keep everything inside
   `<repo>/.otto/knowledge/` — never write this content to the otto root.

## MCP tools this command drives
- `otto_describe_stack`

## Context loaded for this command
- CRITICAL: root/docs/OTTO_CONTEXT_INDEX.md
- CRITICAL: root/docs/OTTO_VOCABULARY.md
- HIGH: root/docs/OTTO_ENGINE_AND_ADAPTERS.md
- HIGH: root/docs/OTTO_FOLDER_TAXONOMY.md

## Constraints
Apply `root/docs/OTTO_CONSTRAINTS.md` (never auto-commit, never auto-migrate, never edit
generated files, respect role isolation). Additionally: this command's output is
**project-local only** — never promote local KB content to the otto root or the universal
knowledge catalog.
