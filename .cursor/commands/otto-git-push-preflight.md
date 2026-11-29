---
description: Read-only push routing report: which app repos to inspect, branch/upstream/dirty state, paths to check, and deploy environment → remote/branch mappings. Run `otto git-push-preflight` (or the tools script) then continue with /otto-git-push. Never stages, commits, or pushes.
---

# otto-git-push-preflight

**Active stack:** unresolved (no active pattern)
**Pattern:** unresolved (resolved from otto.config.json)

Read-only **push routing** report before `/otto-git-push`. Lists every application
repo to inspect, git branch/upstream/dirty state, changed paths, and which **remote +
branch** each deploy environment uses (from CI plus optional project overrides).

Use this after a multi-app session (commit/add/push automation) to see **where** to
look and **which repos** might need a push — then run `/otto-git-push` for the
interactive environment picker and guarded push.

## Terminal (fast path)
From the otto project root (directory with `otto.config.json`):

```bash
otto git-push-preflight
```

JSON for agents/scripts:

```bash
otto git-push-preflight --json
```

Equivalent without the CLI on PATH:

```bash
node <otto-home>/tools/git-push-preflight.js --config <repo>/otto.config.json
```

## How to run (in chat)
1. Run the terminal command above (or execute the tools script). Paste or summarize
   the output for the user when helpful.
2. Highlight apps marked **needs attention**: dirty working tree, unpushed commits vs
   upstream, or commits on `HEAD` not yet on a deploy branch (`origin/<branch>`).
3. For each deploy environment line, note **manual** pipeline gates (production) vs
   auto runs on push (staging).
4. Tell the user the next step is **`/otto-git-push`** when they are ready to choose
   environments and push (still requires typing `push`).

## Project overrides
When CI does not define environments (or labels are unclear), add
`<project>/.otto/deploy-environments.json` — see `root/docs/OTTO_GIT_PUSH_PREFLIGHT.md`.
The preflight merges overrides per app `dir`. This file is project-local; never copy
to the otto root.

## MCP tools this command drives
- `otto_describe_stack`

## Context loaded for this command
- CRITICAL: root/docs/OTTO_CONSTRAINTS.md
- CRITICAL: root/docs/OTTO_GIT_MODES.md
- HIGH: root/docs/OTTO_GIT_PUSH_PREFLIGHT.md
- HIGH: root/docs/OTTO_FOLDER_TAXONOMY.md

## Constraints
Apply `root/docs/OTTO_CONSTRAINTS.md`. Read-only — never stage, commit, fetch, or push.
Deploy targets must come from existing CI or the project override file; do not invent
remotes or branches.
