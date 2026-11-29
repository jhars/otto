---
description: Output a single copy-pasteable `git add` command that stages only functional (code) files — excluding docs, data, env, logs, media, and generated artifacts — and never runs git add itself.
---

# otto-git-add-functional

**Active stack:** unresolved (no active pattern)
**Pattern:** unresolved (resolved from otto.config.json)

Produce a single, copy-pasteable `git add` command that stages **only functional files**
— source/code that changes how the application builds or runs — and deliberately leaves
out non-functional changes (docs, notes, data dumps, env/secrets, logs, media/screenshots,
editor/OS junk, and generated/build artifacts).

The **only** deliverable is the command. This command never runs `git add` itself: it
inspects the working tree, classifies every change, and hands you a ready-to-paste line so
you stage functional work in one shot without sweeping in noise.

## What counts as "functional"
Functional = files whose contents change application behavior, build output, or shipped
runtime config for the active stack. Resolve this per role slot using the active adapter
(`otto_describe_stack` + `OTTO_FOLDER_TAXONOMY.md`); when unsure, defer to the stack's own
conventions. Sensible defaults:

- **Include (functional):** application source in any role slot (controllers, models,
  migrations/seeders, routes, components, screens, hooks, services, etc.), framework/app
  config that ships with the app, and dependency manifests + lockfiles when a dependency
  actually changed.
- **Exclude (non-functional):** `*.md` / docs / NOTES, `*.csv` and other data dumps or
  fixtures not loaded at runtime, `.env*` and secrets, `*.log`, screenshots/media that are
  not app assets, editor/OS junk (`.DS_Store`, `.idea/`, `.vscode/`), scratch/temp files,
  and anything generated or compiled (`dist/`, `build/`, `.next/`, coverage, etc.).

Borderline files: state your call and the reason in the summary, and leave them **out** of
the command unless the user asked to include them (they can always add them by hand).

## How to run
1. Confirm the active stack with `otto_describe_stack`, and note the git mode from
   `otto.config.json` (`root/docs/OTTO_GIT_MODES.md`). Under **per-app** git, treat each
   app as its own repo and emit one `git add` block per affected repo, with paths relative
   to that repo's root.
2. Gather the working-tree state with `otto_check_git_status` (fall back to `git status`
   / `git status --porcelain` if needed) to enumerate modified, added, deleted, renamed,
   and untracked paths.
3. Classify every changed path as functional vs non-functional using the rules above and
   the adapter's knowledge of the active stack's role slots.
4. Emit the result (see **Output**).

## Output
Always finish with the copy-pasteable command(s). Never chain commands — one `git add` per
fenced block (one block per repo under per-app git), listing each functional path
explicitly and quoting any path that contains spaces:

```bash
git add "path/to/functional/file1" "path/to/functional/file2"
```

Then, in prose (not inside the code block), list the non-functional paths you excluded so
the user can eyeball the split. If there are no functional changes, say so and output no
command. Do **not** append `git commit` — this stages only; committing is a separate,
explicitly-approved step (see `/otto-git-commit`).

## MCP tools this command drives
- `otto_check_git_status`

## Context loaded for this command
- CRITICAL: root/docs/OTTO_CONSTRAINTS.md
- HIGH: root/docs/OTTO_FOLDER_TAXONOMY.md
- HIGH: root/docs/OTTO_GIT_MODES.md

## Constraints
Apply `root/docs/OTTO_CONSTRAINTS.md` (never auto-commit, never auto-stage on the user's
behalf, never auto-migrate, respect role isolation, and split shell previews into one
copy-pasteable command per block). This command only *emits* a `git add` command for the
user to run — it must never execute staging, commits, or pushes itself.
