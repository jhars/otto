---
description: Reference the hand-authored Otto command prompts in root/commands/ under the framework install (OTTO_HOME). The prompt after /otto-command refers to those files. Read-only unless the prompt asks for a change.
---

# otto-command

**Active stack:** unresolved (no active pattern)
**Pattern:** unresolved (resolved from otto.config.json)

`/otto-command` is a **reference command**. The rest of the prompt refers to the
hand-authored Otto command files in **`root/commands/`** of the Otto framework
install (`OTTO_HOME`).

That folder is `<framework root>/root/commands/`. It is not the operating-system
path `/root/commands`, and it is not the installed copy under `.cursor/commands/`.

## What those files are
- **`root/commands/*.md`** — the source text of a universal `/otto-*` command when
  the generated template is not enough. `tools/resolve-commands.js` merges each
  file over the registry entry. Placeholder tokens in those files are filled at
  install time. Read the file in this folder; do not treat the installed copy as
  the source.
- **Registry** — `root/docs/OTTO_COMMAND_REGISTRY.json` lists every universal
  command. A registry name with no file here uses the generated template.
- **Not this folder** — pattern overrides (`patterns/<pattern>/commands/`),
  project-local commands (`<repo>/.otto/commands/`, `/otto-local-tool`), admin
  commands (`otto.admin/commands/` in the toolkit repo only), and installed
  stubs (`.cursor/commands/`, `.cline/`, `.continue/prompts/`).
- **Stack reference commands in this folder** — `otto-strapi-collection.md` and
  `otto-strapi-entry.md` are hand-authored here, and the registry marks them
  `requiresTech: ["strapi"]`. They are installed only when a server app depends
  on an `@strapi/*` package, into `server/otto.local.server/commands/`. They are
  not part of the universal install. `/otto-strapi-collection` is Strapi's name
  for a table. `/otto-strapi-entry` is Strapi's name for one record in that table.
- **`/otto-framework`** — the whole install (docs, knowledge, engine, patterns,
  and this folder). Use it when the prompt is about the framework, not one
  command file.
- **`/otto-root`** — the repository that contains this folder. The prompt is
  about the project folder (and later the remote that folder is downloaded
  from), not about one command file.
- **`/otto-search-for-tool`** — the Developer describes an operation and does
  not name a command. This command is for the files that already exist here.
- **`/otto-new-command` and `/otto-tooling`** — author or change a universal
  command. This command reads those files unless the prompt asks for a change.

## What the prompt means
Read the rest of the prompt as referring to `root/commands/`:

- A slug or `/otto-*` name → `root/commands/<name>.md` (`otto-command` is this file).
- Several names → those files.
- A question about the folder (what a command covers, how two differ, which file
  defines a procedure) → the matching files in this folder.

When the prompt is only `/otto-command`, list the `*.md` files in that folder
and stop: file name, and the description from front matter when the file has
one. Do not invent files. Do not list registry-only commands, pattern overrides,
project-local commands, or `otto.admin/commands/` unless the prompt asks for
that comparison.

## How to run
1. Resolve the **framework root**: `otto.config.json` → `ottoHome`, else
   `OTTO_HOME`, else walk up for a directory that contains `root/engine` and
   `root/docs/OTTO_COMMAND_REGISTRY.json`. The folder is
   `<framework root>/root/commands/`.
2. Call `otto_describe_stack` when it clarifies whether this workspace is the
   toolkit install or an application project bound to that install. The files
   stay at the framework root either way.
3. Carry out the prompt against those files. When a name is in the registry but
   has no `root/commands/<name>.md`, say so and point at the registry entry.
   Do not read `.cursor/commands/<name>.md` as the source.
4. Read-only unless the prompt explicitly asks to change a command file.
   Writing or editing a universal command is `/otto-tooling` (one new command
   with a fixed prompt shape is `/otto-new-command`). Do not edit
   `.cursor/commands/`, `.cline/`, or `.continue/prompts/` as source. Re-resolve
   after a real edit so the install matches `root/commands/`.

## MCP tools this command drives
- `otto_describe_stack`

## Context loaded for this command
- CRITICAL: root/docs/OTTO_CONTEXT_INDEX.md
- CRITICAL: root/docs/OTTO_VOCABULARY.md
- CRITICAL: root/docs/OTTO_FOLDER_TAXONOMY.md
- HIGH: root/docs/OTTO_CONSTRAINTS.md
- HIGH: root/docs/OTTO_CLI.md

## Constraints
Apply `root/docs/OTTO_CONSTRAINTS.md`. Read-only unless the prompt explicitly
requests a change to a universal command. Never promote a project-local command
into `root/commands/`. Honor any "not yet mapped" roles reported by
`otto_describe_stack`.
