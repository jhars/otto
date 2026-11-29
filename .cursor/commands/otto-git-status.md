---
description: Read-only git summary of every application in the otto project: branch, upstream ahead/behind, cleanliness, and changed files, for universal, per-app, and linked git modes. Never stages, commits, or pushes.
---

# otto-git-status

**Active stack:** unresolved (no active pattern)
**Pattern:** unresolved (resolved from otto.config.json)

Read-only git summary of **every application** in this otto project. The deliverable
is the summary in chat. Do not stage, commit, push, fetch, checkout, stash, reset, or
otherwise change git state.

## What to cover
1. Confirm the active stack with `otto_describe_stack`. That inventory is the app list:
   every entry under `applications` (name, role slot, directory, tech, stack-app role).
   Skip empty role slots (a slot with no app). Mention them in one line only when the
   slot exists in config and has zero apps, so the user can see it was not forgotten.
2. Read `git.mode` from `otto.config.json` (`universal`, `per-app`, or `linked`). See
   `root/docs/OTTO_GIT_MODES.md`.
3. Resolve repositories the same way `resolveGitTargets` does (`cli/lib/gitMode.js`):
   - **universal** — one repository at the project root. Still report **per application**
     by assigning each changed path to the app directory it falls under. Paths that match
     no app directory are "project root (outside app dirs)".
   - **per-app** and **linked** — each app directory that contains its own `.git`. Linked
     and symlinked dirs resolve through that path; run git with `-C` on the app dir from
     config. The project root is not a repository. If an app dir has no `.git`, report
     that app as **not a git repository** instead of skipping it.
   - An app directory that is its own repository even under `universal` (a linked slot)
     is reported as its own repo, not folded into the root status.
4. `otto_check_git_status` only inspects the project root. Use it as the root signal.
   It is not the per-app summary. When it returns `isRepo: false`, that is expected for
   `per-app` and `linked`; continue with each app directory.

## How to inspect (read-only)
For each repository, from that repo's directory:

- `git status -sb` — branch, upstream, ahead/behind
- `git status --porcelain` — changed paths
- `git log -1 --format='%h %s (%cr)'` — latest commit
- `git rev-parse --abbrev-ref --symbolic-full-name @{u}` — upstream, when it exists
- `git stash list` — include a stash count only when it is greater than zero

Do not `git fetch`. Ahead/behind is against the last fetched upstream. Say so when you
report ahead/behind. If there is no upstream, say **no upstream**.

Under **universal**, run those commands once at the project root, then partition
`--porcelain` paths by the longest matching app `dir` prefix.

## Summary
Lead with the totals, then one block per application, in inventory order (server, then
client, then webApps).

**Totals line:** git mode, how many applications, how many are their own repo, how many
are dirty, how many are clean, how many are not a repository.

**Each application:**

- Name, role slot, stack-app role, tech, and directory (relative to the project root).
- Where its git lives: own repository, inside the project-root repository, or not a
  repository.
- Branch, upstream, and ahead/behind (or no upstream).
- Working tree: clean, or counts of staged, unstaged, and untracked changes.
- Latest commit: short hash, subject, relative time.
- When the tree is dirty, list the changed paths with their porcelain status codes.
  Cap a long list at 30 paths and say how many more remain. Do not print file contents.
  A path named like a secret (`.env`, keys) is still only a path.

Clean applications get the header fields only — no empty change list.

Under **universal**, add one closing block for changes outside any app directory, or say
that none exist. Under **per-app** / **linked**, state that the project root is not a
repository.

When the user is heading toward deploy, mention **`otto git-push-preflight`** and
**`/otto-git-push`** for deploy-branch routing (see `OTTO_GIT_PUSH_PREFLIGHT.md`).

## MCP tools this command drives
- `otto_describe_stack`
- `otto_check_git_status`

## Context loaded for this command
- CRITICAL: root/docs/OTTO_CONSTRAINTS.md
- CRITICAL: root/docs/OTTO_GIT_MODES.md
- HIGH: root/docs/OTTO_FOLDER_TAXONOMY.md

## Constraints
Apply `root/docs/OTTO_CONSTRAINTS.md`. This command only reads git state. It must never
stage, commit, push, fetch, or check out a branch. Do not propose a commit unless the
user asks; committing is `/otto-git-commit`.
