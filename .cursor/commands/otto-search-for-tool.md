---
description: Search the Otto framework when a Developer describes an operation without naming an /otto command. Report a matching command, reference, concept, process, skill, or workflow; when none matches, offer a combination of existing tools that can create that context; when nothing applies, say there are no results and recommend /otto-tooling, /otto-local-tool, or /otto-local-kb.
---

# otto-search-for-tool

**Active stack:** unresolved (no active pattern)
**Pattern:** unresolved (resolved from otto.config.json)

The **Developer** knows the operation they want and does not know which `/otto-*`
command performs it. The rest of the prompt is that description, in their own
words. Search the Otto framework and answer that Developer.

This is not glossary lookup (`/otto-define`), not stack inventory
(`/otto-context`), not a reference to the files in `root/commands/`
(`/otto-command`), and not authoring a command (`/otto-tooling`,
`/otto-new-command`, `/otto-local-tool`).

## Who you are answering
The audience is the user type whose **kind** is Developer. Its command is
always `/otto-usertype-<CallName> (Developer)`.

1. Call `otto_describe_stack` and read `userTypes[]`. Use the entry whose kind
   is Developer. Its `command` field is the prefixed name. The profile file is
   `otto.local/information/user-types/<CallName>.md`.
2. In the Otto toolkit repo, also read `otto.admin/knowledge/developer.md` when
   it exists. That note is toolkit-local (`/otto-local-kb`). The profile file
   is the source of truth for the user type.
3. Stay inside the applications and permissions the profile names. Do not
   invent either. If this project has no user type of kind Developer, still
   answer the search and address them as the Developer. Do not create a
   profile on this command. Creating one is `define /otto-user-type`.

## Prompt
Everything after `/otto-search-for-tool` is the operation description. A short
phrase is enough (`add a field to the user model`, `record a meeting`,
`where does this config value live`).

If the prompt has no description, ask for one short description of the
operation and stop. Do not search yet.

## Where to search
Resolve the framework root first: `otto.config.json` → `ottoHome`, else
`OTTO_HOME`, else walk up for a directory that contains `root/engine` and
`root/docs/OTTO_COMMAND_REGISTRY.json`. Search those files on disk. Do not
answer from memory.

**Otto framework** (this is the question the Developer asked):

| Kind of hit | Where to look |
| --- | --- |
| Command | `root/docs/OTTO_COMMAND_REGISTRY.json` (`name`, `description`), `root/commands/*.md`, `patterns/*/commands/*.md` |
| Concept, reference | `root/docs/OTTO_VOCABULARY.md`, other `root/docs/OTTO_*.md`, `root/knowledge/` (`README.md`, `INDEX.md`, `catalog.json`, `stacks/*.md`, `elegant-code.md`, `sloppy-code.md`), `root/rules/otto-no-sloppy-commit.mdc` |
| Process, workflow | `root/docs/OTTO_WORKFLOWS.md`, `root/docs/OTTO_CONTEXT_INDEX.md`, How-to-run sections in `root/commands/` and `root/docs/` |
| Skill | A command or doc whose procedure is the reusable skill. Generated `.cline/skills/` and `.cursor/commands/` copies are installs, not a second catalog. |

A registry command with `requiresTech` is installed only when detection finds that tech. `/otto-strapi-collection` (Strapi's name for a table) and `/otto-strapi-entry` (Strapi's name for a record in that table) install into `server/otto.local.server/commands/` when a server app depends on an `@strapi/*` package.

**This project** (report separately; a hit here is not a framework hit):

- `<repo>/.otto/commands/` and `LOCAL_REGISTRY.json`
- `<repo>/.otto/knowledge/`
- `<repo>/otto.local/`
- `<repo>/server/otto.local.server/`, `<repo>/client/otto.local.client/`, `<repo>/webApps/otto.local.webApp/`
- Toolkit repo only: `otto.admin/commands/`, `otto.admin/docs/`, `otto.admin/knowledge/`

Match on the operation, not on the Developer having guessed a command name.
Prefer a command whose description covers the operation. A document that only
shares a word is not a match.

## What to report
Lead with one outcome. Then list only the items that matter. For each item
give its kind (command, reference, concept, process, skill, or workflow), its
name, where it lives, and one line on why it fits. For a command, give the
slash invocation (`/otto-scope`).

### 1. Found
A framework command, reference, concept, process, skill, or workflow already
covers the operation. Say that it exists in the Otto framework and how to
invoke or open it. Mention a close alternative only when it covers a real part
of the description.

When the framework has nothing and this project does, say it is **not** in the
Otto framework and that it exists in this project. Point at the local command
or local KB file. That is still a found result.

### 2. Combination
Nothing on its own covers the operation, and existing framework or
project-local tools together can perform it or can create the context the
Developer needs. Offer that combination in the order to use it. For each step
name the command or document and the part of the operation it covers.

Do not run those commands. Do not treat "go create the missing command" as a
combination. That recommendation is outcome 3.

### 3. No results
Nothing in the framework or this project matches, and no combination of
existing tools covers the operation. Say there are no results. Then recommend
adding the missing skill, process, workflow, concept, or command:

- `/otto-tooling` — it should exist for every Otto project (universal command, doc, or knowledge). One new universal command can also start as `/otto-new-command <slug>, <description>`.
- `/otto-local-tool` — it should be a command for this project only.
- `/otto-local-kb` — it should be a concept, process, skill, or workflow recorded for this project only.

Name the best fit first, and still name the other two so the Developer can
choose. Do not add it in this turn.

## MCP tools this command drives
- `otto_describe_stack`

## Context loaded for this command
- CRITICAL: root/docs/OTTO_CONTEXT_INDEX.md
- CRITICAL: root/docs/OTTO_VOCABULARY.md
- CRITICAL: root/docs/OTTO_FOLDER_TAXONOMY.md
- HIGH: root/docs/OTTO_CONSTRAINTS.md
- HIGH: root/docs/OTTO_WORKFLOWS.md

## Constraints
Apply `root/docs/OTTO_CONSTRAINTS.md`. Read-only — no writes, commits, or
environment changes. Do not promote a project-local command or local KB entry
into the framework. Do not edit generated `.cursor/commands/` or `.cline/`
files.
