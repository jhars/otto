---
description: Inquiry for a git situation named in the prompt — commonly a merge conflict, a rebase, or divergence between branches, the local checkout, and the remote, and also any other git operation. Inspect the relevant repos read-only and recommend how to reconcile them. The agent does not merge, rebase, reset, commit, or push.
---

# otto-git-general

**Active stack:** unresolved (no active pattern)
**Pattern:** unresolved (resolved from otto.config.json)

Inquiry for a **git situation** named in the prompt. The usual case is a merge
conflict, a rebase, or branches that have diverged between the local checkout
and the remote. The prompt may also be any other git operation. The deliverable
is a recommendation and an ordered plan. Inspect git. Do not perform the
reconciliation.

## Prompt
Everything after `/otto-git-general` is the situation, in the user's words
(`/otto-git-general rebase my feature branch onto master`,
`/otto-git-general this merge is conflicted in the admin app`).

When the prompt is empty, ask which repository, which branches, and what they
are trying to reconcile, then stop. Do not invent a situation from a dirty
worktree alone.

## What to leave untouched
This command does not merge, rebase, pull, cherry-pick, revert, reset, clean,
checkout, switch, restore, stash, stage, commit, or push. It does not edit
conflicted files. It does not delete or rename branches. `git fetch` is
allowed only as inspection: it updates remote-tracking refs and does not move
the current branch. `git pull` is not fetch.

Read-only commands and that fetch are the only git writes. Commit stays on
`/otto-git-commit`. Push stays on `/otto-git-push` (the agent never runs it;
see `OTTO_CONSTRAINTS.md` #16).

## Which repositories
1. Confirm the active stack with `otto_describe_stack`. The app list is
   `applications` (name, role slot, directory, tech, stack-app role).
2. Read `git.mode` from `otto.config.json` (`universal`, `per-app`, or `linked`).
   See `root/docs/OTTO_GIT_MODES.md`.
3. Resolve repositories the same way `otto-git-status` and `resolveGitTargets`
   do (`cli/lib/gitMode.js`):
   - **universal** — one repository at the project root. Attribute paths to the
     longest matching app `dir`. Paths outside every app dir are "project root
     (outside app dirs)". An app directory that is its own repository is its
     own repo.
   - **per-app** and **linked** — each app directory that contains its own
     `.git`. Run git with `-C` on that directory. The project root is not a
     repository. An app dir with no `.git` is **not a git repository**.
4. `otto_check_git_status` inspects the project root only. Use it as the root
   signal. When it returns `isRepo: false`, that is expected for `per-app` and
   `linked`; continue with each app directory.
5. When the prompt names an app, path, branch, or remote, inspect that
   repository. Otherwise inspect every repository, and put the recommendation
   on the ones that are mid-operation, conflicted, diverged, or named by the
   question. Give each clean, unaffected repo one line.

## What to inspect
For each repository in scope, from that repo's directory. Ahead/behind is
against the last fetched upstream until you fetch.

- `git status -sb` and `git status` — branch, upstream, ahead/behind, and any
  in-progress merge, rebase, cherry-pick, or revert
- `git status --porcelain` — staged, unstaged, untracked, and unmerged paths
- `git rev-parse --abbrev-ref --symbolic-full-name @{u}` — upstream, or
  **no upstream**
- `git rev-list --left-right --count HEAD...@{u}` — commits only local vs only
  on the upstream, when an upstream exists
- `git log --oneline --left-right HEAD...@{u}` — those commits, capped at 15
  per side; say how many more remain
- The other branch or remote the prompt names, the same way, when it is not
  `@{u}`

When the prompt is about whether local matches the remote, run `git fetch` for
that remote (default `origin`) before counting. Say that you fetched. Skip the
fetch when the question is only about the working tree or two local branches.

**Potential conflicts** (nothing in progress): compare the two tips with
`git merge-tree --write-tree --name-only` on the current branch and the branch
being integrated. That writes a tree object and does not touch the index or
worktree. Report whether the merge would conflict and list the paths. Cap a
long list at 30 paths. A conflict-free tip merge does not prove a rebase will
be conflict-free at every replayed commit; say that when the recommendation
is rebase.

**Already conflicted:** list unmerged paths from porcelain (`U`, `AA`, `DD`,
and the other unmerged codes). Do not print file contents. For a secret-shaped
path (`.env`, keys), print the path only. When you describe a hunk, say which
side is which:

- **Merge:** "ours" is the current branch; "theirs" is the branch being merged in.
- **Rebase:** "ours" is the branch being replayed onto; "theirs" is the commit
  being replayed.

## How to choose
Lead with one strategy per affected repository: **merge**, **rebase**,
**continue** the in-progress operation, **abort** it, or **no history change**.
Apply these in order.

1. **An operation is already in progress.** Do not start a second strategy on
   top of it. Recommend finishing it (resolve, then the matching `--continue`)
   or aborting back to the commit from before it started. Abort is the
   recommendation only when the user asked to back out, or when that strategy
   contradicts the rules below and nothing has been staged as a resolution.
   When resolutions are already staged, say so and keep **continue** as the
   default.
2. **The worktree is dirty** and the strategy would rewrite commits (rebase,
   amend, reset). Recommend a commit via `/otto-git-commit`, or a stash the
   user runs, before that rewrite. Do not stash or commit here.
3. **The commits that would be rewritten are published.** Published means the
   branch has an upstream and those commits are on it, or the branch is
   `main`, `master`, `develop`, `staging`, or `production`, or the prompt says
   other people use it. Recommend **merge**. Do not recommend rebasing those
   commits. Do not recommend a force-push. Print a force-push only when the
   user explicitly asked to rewrite published history, label the commits it
   would replace, and do not run it.
4. **The branch is local-only, or the commits to replay are unpushed** (no
   upstream, or ahead of upstream and not behind on those commits). Recommend
   **rebase** onto the updated base when the user asked to rebase or to update
   a feature branch onto a newer base. Recommend **merge** when they asked to
   merge. When they only said "reconcile" or "diverged", rebase an unpushed
   feature branch and merge when either side's unique commits are already on
   a remote.
5. **Any other git operation** (undo a commit, rename a branch, cherry-pick,
   and the rest). Inspect the same way and plan the operation against the
   real branch and dirty state. Name the commits or dirty paths that would be
   discarded before recommending a destructive command. Prefer `git revert`
   over `git reset --hard` when the goal is to undo a commit that should stay
   in history.

Under **per-app** or **linked**, one recommendation per repository. A single
rebase does not cover every app. Under **universal**, one repository, and name
which app dirs the conflicting or diverging paths fall under.

## What to report
Lead with the recommendation: repository, strategy, and why, in one or two
sentences.

Then the evidence, per affected repository:

- Directory relative to the project root, branch, upstream, ahead/behind (say
  whether this is after a fetch you ran, or against the last fetched upstream).
- In-progress operation, if any.
- Working tree: clean, or counts of staged, unstaged, untracked, and unmerged.
- The commits on each side that the other does not have (short hash and
  subject, capped).
- Conflicting or unmerged paths, when you checked.

Then the ordered steps the user runs. Each command is its own fenced block
(`OTTO_CONSTRAINTS.md` #11). Number them. Say which directory, using
`git -C <dir>` inside the block or a line above it. Prefer an explicit
`git fetch` and then `git merge` or `git rebase` over `git pull`, so the
strategy is visible.

When a step commits, point at `/otto-git-commit` and do not commit. When a
step publishes, point at `/otto-git-push-preflight` and `/otto-git-push`, print
the push command, and do not run it. A snapshot with no recommendation is
`/otto-git-status`. Staging code files is `/otto-git-add-functional`.

## MCP tools this command drives
- `otto_describe_stack`
- `otto_check_git_status`

## Context loaded for this command
- CRITICAL: root/docs/OTTO_CONSTRAINTS.md
- CRITICAL: root/docs/OTTO_GIT_MODES.md
- HIGH: root/docs/OTTO_FOLDER_TAXONOMY.md
- HIGH: root/docs/OTTO_GIT_PUSH_PREFLIGHT.md

## Constraints
Apply `root/docs/OTTO_CONSTRAINTS.md`. This command plans a reconciliation. It
must not merge, rebase, reset, commit, or push. Honor universal, per-app, and
linked git modes. Do not propose a force-push or a hard reset unless the user
explicitly asked to discard published history or local changes, and then only
as a command for them to run, with the commits or files it destroys named
first.
