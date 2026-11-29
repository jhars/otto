---
description: "Reference a Strapi entry: the name the Strapi platform uses for one record in a collection. The prompt refers to that record in the server app. Installed only when a server app depends on an @strapi/* package, into server/otto.local.server/commands/."
ottoStackReference: strapi
---

# otto-strapi-entry

`/otto-strapi-entry` is a **reference command**. It names a **Strapi entry**: the word the Strapi platform uses for one record in a collection.

An entry is a single row of a Strapi collection (a table). The collection that holds it is `/otto-strapi-collection`. Strapi addresses an entry by its `documentId`.

This command is installed only when tech-stack detection finds the Strapi platform on a **server** app: a dependency on `@strapi/strapi` or any other `@strapi/*` package. The copy that belongs to this project is `server/otto.local.server/commands/otto-strapi-entry.md`. A Strapi app lives in the `server/` slot. This command is not installed for `client/` or `webApps/`, and it is not part of the universal command install.

## What a Strapi entry is
- **Entry** — Strapi's name for one record in a collection. Creating, reading, updating, or deleting "an entry" means that one record, not the table.
- **Not a collection** — the table, and the content-type schema that shapes every record, is a collection. Use `/otto-strapi-collection` for the table.
- **Belongs to one collection** — an entry is a record of a particular collection in the server app. A prompt that names both identifies the table and one of its records.
- **Server slot only** — entries live in the Strapi app under `server/`. Do not look for Strapi entries in `client/` or `webApps/`.

## What the prompt means
Read the rest of the prompt as referring to a Strapi entry (a record) in this project's server app:

- An entry id or `documentId`, with or without its collection name → that record.
- A request about rows, records, or documents in a collection → those entries.
- A prompt about the table shape, fields, or content-type → that is the collection (`/otto-strapi-collection`), not an entry, unless it also names a record.

When the prompt is only `/otto-strapi-entry`, name the term, name the server app whose dependencies include `@strapi/*`, and stop. Do not invent entries that are not in that app.

## How to run
1. Call `otto_describe_stack`. Confirm a server app is the Strapi platform (`stackReferences` and that app's tech). If none is, say this command does not apply and stop.
2. Scope reads and edits to that server app. Server-slot notes are `server/otto.local.server/`.
3. Carry out the rest of the prompt as referring to Strapi entries in that app. The collection schema says what fields a record has; the entry is one stored record.
4. Read-only unless the prompt explicitly asks to change an entry.

## MCP tools this command drives
- `otto_describe_stack`

## Context loaded for this command
- CRITICAL: root/docs/OTTO_VOCABULARY.md
- CRITICAL: root/docs/OTTO_STACK_DETECTION.md
- HIGH: root/docs/OTTO_FOLDER_TAXONOMY.md
- HIGH: root/knowledge/stacks/strapi.md

## Constraints
Apply `root/docs/OTTO_CONSTRAINTS.md`. A Strapi entry is one record in a collection, not the collection itself. This project copy is generated and refreshed on sync; change `root/commands/otto-strapi-entry.md` in the Otto framework, not the copy under `server/otto.local.server/`. Honor any "not yet mapped" roles reported by `otto_describe_stack`.
