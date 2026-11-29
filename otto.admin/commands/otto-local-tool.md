---
description: Add or update a project-local Otto command for THIS repo only (<repo>/.otto/commands/, installed into .cursor/commands/). Expect a prompt describing the local command to add. Complements /otto-tooling (universal): local commands apply only to the current Otto-based project and are never synced or promoted to the otto root.
---

# otto-local-tool

**Active stack:** unresolved (no active pattern)
**Pattern:** unresolved (resolved from otto.config.json)

Add or update a **project-local** Otto command for the current repo. Expect the
prompt to describe the local command to add (name + what it should do). Treat the
prompt as the spec for a command that applies **only** to this Otto-based project.

## Local vs universal — where this writes (read carefully)
This command is the **project-local** counterpart to `/otto-tooling`:
- `/otto-tooling` authors **universal** commands in the otto root (registry +
  `root/commands/`) and installs them into every Otto repo.
- `/otto-local-tool` writes **only** into this repo's local command folder and
  **must never** promote that command upstream to the otto root. Project-specific
  workflows stay with the app.

> Note on `/otto-tooling`: the *command definition* for `/otto-local-tool` lives in
> the otto root (registry + this override). But when a developer *runs*
> `/otto-local-tool`, its **output is local** — do not apply the `/otto-tooling`
> "auto-persist to root" default to the command this produces. Never add a local
> command to `OTTO_COMMAND_REGISTRY.json`, `root/commands/`, or
> `patterns/<pattern>/commands/`. `/otto-sync` reinstalls local commands from this
> repo's folder; it never copies them upstream.

## Local command location & layout
Persist to a project-local commands folder (alongside otto's other per-repo state
under `.otto/`):

```
<repo>/.otto/commands/
├── LOCAL_REGISTRY.json     # index of local commands (never synced to otto root)
└── otto-<slug>.md          # one file per local command (source of truth)
```

Cursor/Claude install (downstream copy, regenerated on `/otto-sync`):

```
<repo>/.cursor/commands/otto-<slug>.md
```

- If `.otto/commands/` (or `LOCAL_REGISTRY.json`) does not exist, scaffold it on
  first run.
- The `.md` file in `.otto/commands/` is the source of truth. The copy in
  `.cursor/commands/` is the install Cursor reads. `tools/resolve-commands.js`
  overlays local commands onto the install after writing the universal set.
- Prefer updating an existing local command over creating a duplicate.

## Naming & collisions
- Name the command `otto-<slug>` (same `otto-` prefix as universal commands so it
  shows up as a slash command). Derive `<slug>` from the prompt; keep it short and
  project-specific.
- Do **not** use this command to create `/<app-folder>` pointers — those are
  generated automatically when an app is added to `server/`, `client/`, or
  `webApps/`.
- **Refuse a name that already exists in** `root/docs/OTTO_COMMAND_REGISTRY.json`
  (or as a pattern-exclusive command). Local commands cannot override or shadow
  universal ones — if the user wants a shared command, tell them to use
  `/otto-tooling` instead.
- Put `ottoLocal: true` in the command file's YAML frontmatter so later
  `/otto-tooling` / `/otto-sync` runs can recognize it as project-local.

## Referring to an Ottoline tube (`/otto-tube`)
A prompt may refer to an Ottoline **tube**. A tube is a saved OttoLine session
connected to an Otto-framework Cursor project (`/otto-framework` × Cursor): the
channel used to communicate with that Cursor codebase. `/otto-tube` is the
universal command for that referent. The rest of its prompt names the tube and
what to do through it.

When a local-command spec mentions a tube:

- Point the local command at `/otto-tube`. Keep the meaning aligned with
  `OTTO_VOCABULARY.md` (do not invent a second definition).
- **Do not** author a local command named `otto-tube`. That name is in
  `OTTO_COMMAND_REGISTRY.json`. Local commands cannot override it. Changing
  `/otto-tube` itself is `/otto-tooling`.

In this toolkit repo, `/otto-local-tool` still writes other commands only to
`otto.admin/commands/`. `/otto-tube` is not one of those files.

## What to author in the local command body
A local command is a Cursor command markdown file. Include:
- YAML frontmatter: `description` (one line) and `ottoLocal: true`.
- A short banner that it is **project-local** and must never be copied to the otto
  root.
- The behavior from the prompt (what the agent should do when the command is run).
- How to run (concrete steps for *this* project).
- Constraints: apply `OTTO_CONSTRAINTS.md`, plus **project-local only**.

You may use the standard substitution tokens (`unresolved (no active pattern)`, `unresolved`,
`Add or update a project-local Otto command for THIS repo only (<repo>/.otto/commands/, installed into .cursor/commands/). Expect a prompt describing the local command to add. Complements /otto-tooling (universal): local commands apply only to the current Otto-based project and are never synced or promoted to the otto root.`, `- `otto_describe_stack``, `- CRITICAL: root/docs/OTTO_CONTEXT_INDEX.md
- CRITICAL: root/docs/OTTO_CONSTRAINTS.md
- HIGH: root/docs/OTTO_CODE_PATTERN_PROTOCOL.md
- HIGH: root/docs/OTTO_VOCABULARY.md`) — the resolver fills them on
install. Ground steps in this repo's layout (`otto.config.json`, role slots, and
`.otto/knowledge/` when relevant).

## How to run
1. Run `otto_describe_stack` to ground the new command in the live stack (active
   pattern/adapter, role → tech mapping).
2. Read `root/docs/OTTO_COMMAND_REGISTRY.json` and any existing
   `<repo>/.otto/commands/LOCAL_REGISTRY.json` so you neither collide with a
   universal command nor duplicate a local one.
3. Take the spec from the prompt (command name + behavior). If the prompt is a
   question about existing local commands, list them from `LOCAL_REGISTRY.json`
   and stop.
4. Present a **dry-run plan** (files to create/update + a summary of the command
   body) before writing.
5. On approval, write:
   - `<repo>/.otto/commands/<name>.md` (source of truth, with `ottoLocal: true`)
   - `<repo>/.otto/commands/LOCAL_REGISTRY.json` (add/update the entry)
   - `<repo>/.cursor/commands/<name>.md` (install copy, same body after token
     substitution if you run the resolver)
   Keep everything inside this repo. **Never** write the new command to the otto
   root registry, `root/commands/`, or any other project's `.cursor/commands/`.

`LOCAL_REGISTRY.json` shape:

```json
{
  "_meta": {
    "description": "Project-local otto commands for THIS repo only. Never promoted to the otto root. Authored via /otto-local-tool.",
    "neverSyncToOttoRoot": true
  },
  "commands": [
    { "name": "otto-<slug>", "description": "<one line>", "added": "YYYY-MM-DD" }
  ]
}
```

## MCP tools this command drives
- `otto_describe_stack`

## Context loaded for this command
- CRITICAL: root/docs/OTTO_CONTEXT_INDEX.md
- CRITICAL: root/docs/OTTO_CONSTRAINTS.md
- HIGH: root/docs/OTTO_CODE_PATTERN_PROTOCOL.md
- HIGH: root/docs/OTTO_VOCABULARY.md

## Constraints
Apply `root/docs/OTTO_CONSTRAINTS.md` (never auto-commit, never auto-migrate, never
edit generated files, respect role isolation). Additionally: this command's output
is **project-local only** — never promote a local command to the otto root, the
universal registry, or another project.
