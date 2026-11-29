---
description: "Reference a Strapi collection: the name the Strapi platform uses for a table. The prompt refers to that table in the server app. Installed only when a server app depends on an @strapi/* package, into server/otto.local.server/commands/."
ottoStackReference: strapi
---

# otto-strapi-collection

`/otto-strapi-collection` is a **reference command**. It names a **Strapi collection**: the word the Strapi platform uses for a table.

A collection (Strapi also says **collection type**) is one content-type that holds many records. In a database that shape is a table. One record in that table is an **entry** (`/otto-strapi-entry`).

This command is installed only when tech-stack detection finds the Strapi platform on a **server** app: a dependency on `@strapi/strapi` or any other `@strapi/*` package. The copy that belongs to this project is `server/otto.local.server/commands/otto-strapi-collection.md`. A Strapi app lives in the `server/` slot. This command is not installed for `client/` or `webApps/`, and it is not part of the universal command install.

## What a Strapi collection is
- **Collection** — Strapi's name for a table. The content-type schema (its fields and relations) is the table shape. The Content-Type Builder and `src/api/<name>/content-types/<name>/schema.json` in the server app define it.
- **Not an entry** — one row of that table is an entry. Use `/otto-strapi-entry` for a record.
- **Not a Single Type** — a Strapi single type holds one entry. This command is the many-record table.
- **Server slot only** — the collection lives in the Strapi app under `server/`. Do not look for Strapi collections in `client/` or `webApps/`.

## What the prompt means
Read the rest of the prompt as referring to a Strapi collection (a table) in this project's server app:

- A collection name (`article`, `dealer`, `dashboard`) → that content-type in the Strapi app.
- A request about tables, content-types, or collection schemas → those collections.
- A prompt that names both a collection and its records → the table is this command; the records are `/otto-strapi-entry`.

When the prompt is only `/otto-strapi-collection`, name the term, name the server app whose dependencies include `@strapi/*`, and stop. Do not invent collections that are not in that app.

## How to run
1. Call `otto_describe_stack`. Confirm a server app is the Strapi platform (`stackReferences` and that app's tech). If none is, say this command does not apply and stop.
2. Scope reads and edits to that server app. Server-slot notes are `server/otto.local.server/`.
3. Carry out the rest of the prompt as referring to Strapi collections in that app. The collection schema is the source of truth for the table.
4. Read-only unless the prompt explicitly asks to change a collection.

## MCP tools this command drives
- `otto_describe_stack`

## Context loaded for this command
- CRITICAL: root/docs/OTTO_VOCABULARY.md
- CRITICAL: root/docs/OTTO_STACK_DETECTION.md
- HIGH: root/docs/OTTO_FOLDER_TAXONOMY.md
- HIGH: root/knowledge/stacks/strapi.md

## Constraints
Apply `root/docs/OTTO_CONSTRAINTS.md`. A Strapi collection is the platform's table, not a table name borrowed from another stack. This project copy is generated and refreshed on sync; change `root/commands/otto-strapi-collection.md` in the Otto framework, not the copy under `server/otto.local.server/`. Honor any "not yet mapped" roles reported by `otto_describe_stack`.
