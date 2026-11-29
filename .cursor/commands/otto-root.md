---
description: Reference the Otto root: the project folder that holds the Otto framework, and the repository application projects download /otto-framework commands and docs from. Today that folder is the local toolkit checkout; later it is a remote repository. Read-only; the agent never clones, fetches, or pushes.
---

# otto-root

**Active stack:** unresolved (no active pattern)
**Pattern:** unresolved (resolved from otto.config.json)

`/otto-root` is a **reference command**. It names the **Otto root**: the
repository that holds the Otto framework. The prompt after `/otto-root` refers
to that repository.

Today the Otto root is the local project folder of the toolkit checkout — the
directory that contains `root/`, `patterns/`, and `tools/`. On the machine that
authors Otto, that folder is the workspace that contains
`root/docs/OTTO_COMMAND_REGISTRY.json`. Later the same repository is a remote
that application projects download `/otto-framework` commands and docs from
(`root/commands/`, `root/docs/`, and `root/docs/OTTO_COMMAND_REGISTRY.json`).

## What the Otto root is
- **Otto root (`/otto-root`)** — the git repository of the framework. The local
  checkout is the project folder. A configured remote is the download source
  for `/otto-framework` commands and docs. `toolkit: true`, so this reference
  is installed in the toolkit window and in application projects.
- **Otto framework (`/otto-framework`)** — the install tree inside that
  repository (`root/`, `patterns/`, `tools/`) and how `otto install` /
  `/otto-sync` copies it into an application project. An application's
  `ottoHome` is a local checkout of this root.
- **Otto command (`/otto-command`)** — the hand-authored files in
  `root/commands/` inside this repository.
- **Otto project (`/otto-project`)** — the suite in `client/`, `server/`, and
  `webApps/` when this folder also has `otto.config.json`. Those slots are the
  suite. The repository itself is `/otto-root`.
- **Installed commands** — `.cursor/commands/`, `.cline/`, and
  `.continue/prompts/` in an application project are copies produced from this
  repository. They are not the Otto root.
- **Otto Root Repo** in `/otto-sync-kb` — this same repository. A push upstream
  publishes the framework git repo. The agent never runs that push.

## What the prompt means
Read the rest of the prompt as referring to this repository:

- The local checkout (the project folder).
- Its remotes, when the prompt is about where commands and docs are downloaded
  from.
- Framework sources that live in that checkout (`root/docs/`, `root/commands/`,
  `root/knowledge/`, `patterns/`, `tools/`).

When the prompt is only `/otto-root`, identify the repository and stop:
absolute path of the local checkout, each remote URL from `git remote -v`, and
that `/otto-framework` commands and docs are downloaded from this repository.
If `git remote -v` is empty, say the root is the local project folder and no
download remote is configured yet. Do not invent a remote URL.

## How to run
1. Resolve the **local checkout**. Walk up from the workspace for a directory
   that contains `root/engine` and `root/docs/OTTO_COMMAND_REGISTRY.json`. If
   that walk fails, use `otto.config.json` → `ottoHome` when that path contains
   those markers, else `OTTO_HOME` when it contains them. If none match, say
   the Otto root checkout is not on this machine and stop. Do not clone.
2. Call `otto_describe_stack` when it shows whether this workspace is the
   toolkit checkout or an application project whose `ottoHome` points at that
   checkout. The Otto root is the checkout either way.
3. Read remotes with `git -C <checkout> remote -v` and confirm
   `git -C <checkout> rev-parse --show-toplevel` is that checkout. Read-only.
   Do not `git fetch`.
4. Report the absolute checkout path and the remote URLs. The remote, when one
   exists, is where application projects download `/otto-framework` commands
   and docs. The local folder is that repository until the prompt is about the
   remote.
5. Carry out the rest of the prompt against that repository. A change to
   framework sources is `/otto-tooling`. A request to download, clone, fetch,
   or pull prints one git command for the user's terminal and stops. Do not
   execute it. A request to push or publish follows `OTTO_CONSTRAINTS.md` #16
   the same way: print the command and stop.

## MCP tools this command drives
- `otto_describe_stack`

## Context loaded for this command
- CRITICAL: root/docs/OTTO_FOLDER_TAXONOMY.md
- CRITICAL: root/docs/OTTO_VOCABULARY.md
- CRITICAL: root/docs/OTTO_CONTEXT_INDEX.md
- HIGH: root/docs/OTTO_CONSTRAINTS.md
- HIGH: root/docs/OTTO_CLI.md

## Constraints
Apply `root/docs/OTTO_CONSTRAINTS.md`. Read-only unless the prompt explicitly
requests a change. Never clone, fetch, pull, or push this repository from an
agent. Honor any "not yet mapped" roles reported by `otto_describe_stack`.
