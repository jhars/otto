---
description: Reference the Otto project open in this chat: the suite of connected applications in client/, server/, and webApps/ at the root of an Otto-based project that already has otto init (or equivalent) in Cursor, VS Code, or Zed. The prompt refers to that suite. Read-only unless the prompt asks for a change.
---

# otto-project

**Active stack:** unresolved (no active pattern)
**Pattern:** unresolved (resolved from otto.config.json)

`/otto-project` is a **reference command**. It names the **Otto project** open in
this chat: the suite of connected applications that live in `client/`, `server/`,
and `webApps/` at the root of an Otto-based project.

The workspace root of this chat — in Cursor, VS Code, or Zed — is that project.
`otto init` (or an equivalent setup that wrote `otto.config.json`) has already
been performed. This command does not set the project up.

## What an Otto project is
- **Otto project (`/otto-project`)** — one local project root whose applications
  sit in the role slots `client/`, `server/`, and `webApps/`. Those apps are a
  connected suite. The project file is `otto.config.json`. When `roles` in that
  file points at a different path, use that path for the slot.
- **One application** — a single folder inside a role slot. Refer to it with that
  folder's pointer command (`/laxAPI`, `/admin`), not with `/otto-project`.
- **One role slot** — `/otto-server`, the client commands, and `/otto-webApp`.
  Those commands work inside a slot. `/otto-project` is the suite across slots.
- **Otto framework (`/otto-framework`)** — the install at `OTTO_HOME` (`root/`,
  `patterns/`, `tools/`). The toolkit repository is that install. It is not the
  application suite. `/otto-project` is still installed in that window so this
  reference can be invoked there.
- **Otto root (`/otto-root`)** — that toolkit repository: the project folder
  today, and later the remote that `/otto-framework` commands and docs are
  downloaded from. `/otto-project` names the suite inside the folder when the
  folder is also an initialized Otto project.
- **Stack inventory (`/otto-context`)** — lists tech, purpose, and relationships.
  Use it when the prompt asks for the inventory. `/otto-project` names the suite
  the rest of the prompt is about.

## What the prompt means
Read the rest of the prompt as referring to this project's suite:

- The root folder that contains `otto.config.json` (walk up from the workspace).
- Every app housed under `client/`, `server/`, and `webApps/` (or the `roles`
  paths when config remaps a slot).
- Work that crosses those apps, or that is about the project as a whole.

When the prompt is only `/otto-project`, identify the project and stop: absolute
root, confirmation that setup is already present, and the apps in each role slot.
Do not invent apps that are not on disk or in `otto.config.json`.

## How to run
1. Resolve the project root by walking up from the workspace for `otto.config.json`.
2. If that file is missing, say this chat is not an initialized Otto project and
   stop. Do not run `otto init`.
3. If this workspace is the Otto toolkit repository (it contains
   `root/docs/OTTO_COMMAND_REGISTRY.json` and is the framework install), say so.
   The suite is still `client/`, `server/`, and `webApps/` at that root. Source
   under `root/`, `patterns/`, and `tools/` is not an application in the suite.
4. Call `otto_describe_stack` and read the role slots so the suite matches the
   active pattern. When the tool is unavailable, read `otto.config.json` and the
   role directories on disk.
5. Restate the project in a few sentences: root path, the apps in `client/`,
   `server/`, and `webApps/`, and that setup is already in place. The same root
   is the project whether the chat is Cursor, VS Code, or Zed. An empty slot
   stays empty — do not invent apps.
6. Carry out the rest of the prompt against that suite. A change stays inside
   this project. Framework changes are `/otto-tooling`.

## MCP tools this command drives
- `otto_describe_stack`

## Context loaded for this command
- CRITICAL: root/docs/OTTO_FOLDER_TAXONOMY.md
- CRITICAL: root/docs/OTTO_VOCABULARY.md
- CRITICAL: root/docs/OTTO_CONTEXT_INDEX.md
- HIGH: root/docs/OTTO_CLI.md
- HIGH: root/docs/OTTO_ENGINE_AND_ADAPTERS.md

## Constraints
Apply `root/docs/OTTO_CONSTRAINTS.md`. Read-only unless the prompt explicitly
requests a change in this Otto project. In the toolkit repository, answer about
the role-slot suite at its root and leave framework source under `root/` to
`/otto-framework`. Honor any "not yet mapped" roles reported by `otto_describe_stack`.
