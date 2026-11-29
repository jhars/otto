---
description: Identify the source of truth for the data named in the prompt — the authoritative store, file, schema, or system that other copies are derived from — and read or change that data only there. Use when the prompt refers to data that also exists as a cache, export, generated file, fixture, or copy.
---

# otto-SoT

**Active stack:** unresolved (no active pattern)
**Pattern:** unresolved (resolved from otto.config.json)

The prompt that includes **`/otto-SoT`** is about the **source of truth** for the
data it names: the authoritative location of that data. Other copies are derived
from it.

## What source of truth means
The **source of truth** is the one store, file, schema, or system that defines the
data. If it and a copy disagree, the source of truth is right and the copy is stale.

It is not:

- a cache, export, screenshot, or UI state
- a generated install (`.cursor/commands/`, codegen output, client types emitted from a schema)
- a fixture, seed, or local test file, unless the prompt says that file is the authority
- an API response, or a replica of a record that is owned somewhere else

Otto already treats several artifacts this way (constraints #4 and #8):

- Universal commands: `root/docs/OTTO_COMMAND_REGISTRY.json` and `root/commands/` — not `.cursor/commands/`
- Project-local commands: `<repo>/.otto/commands/` — not the installed copy
- Contracts and types: the schema / IR — not a hand-edited generated file
- Admin commands in the toolkit repo: `otto.admin/commands/`

Those are examples of the rule, not a closed list. The data in this prompt may be a
content record, a config value, a document, or a column.

## What the prompt means
Read the rest of the prompt as naming **which data** and, optionally, **what to do**
with it.

- `/otto-SoT dealership list` — find where the dealership list is authoritative.
- `fix the partner name /otto-SoT` — change the partner name in its authoritative location.
- `/otto-SoT the CSV I attached` — decide whether that file is the authority or a derivative, and say which.

When the prompt is only `/otto-SoT` and no data is named, ask which data. Do not guess.

## How to run
1. Name the data the prompt refers to, in one sentence.
2. Run `otto_describe_stack`. Note which app owns persistence (`hasLocalDatabase`, relationships, role slot). A client or webApp that only consumes an API does not own that data.
3. Search the owning app and the project for where that data is defined, stored, and copied. Prefer evidence on disk (schema, model, migration, content-type, config, document) over a familiar path.
4. State the source of truth as a concrete location: path, content type, table, config key, or external system. Say why it is authoritative. List the copies you will not treat as authority.
5. If two locations both look authoritative, stop and ask. Do not pick the easier file.
6. If the prompt asks to read or change the data, do that against the source of truth only. Leave generated files, caches, and exports alone unless the same prompt says to refresh them from the source.
7. A change that should show up in generated or derived output is done by changing the source and re-running the generator (constraint #4). Do not hand-edit the copy to match.

## Report
Lead with the location. Then the copies you set aside. Then the read or the change, if the prompt asked for one.

## MCP tools this command drives
- `otto_describe_stack`

## Context loaded for this command
- CRITICAL: root/docs/OTTO_VOCABULARY.md
- CRITICAL: root/docs/OTTO_FOLDER_TAXONOMY.md
- CRITICAL: root/docs/OTTO_CONSTRAINTS.md
- HIGH: root/docs/OTTO_CONTEXT_INDEX.md
- HIGH: root/docs/OTTO_ENGINE_AND_ADAPTERS.md

## Constraints
Always apply `root/docs/OTTO_CONSTRAINTS.md`. In particular #4 (never edit generated files) and #8 (single source of truth). Never auto-commit, never auto-migrate, respect role isolation, and split shell previews into one copy-pasteable command per block. Honor any "not yet mapped" roles reported by the active adapter.
