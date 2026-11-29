---
description: For otto projects whose apps are separately managed git repositories (per-app or linked): ask each app which existing deploy environment to push to, or not to push that app. After every app is answered, show the exact git push commands for the user to run in their own terminal. The agent never executes the push. Does not stage or commit.
---

# otto-git-push

**Active stack:** unresolved (no active pattern)
**Pattern:** unresolved (resolved from otto.config.json)

Show the user how to push **already committed** work in each separately managed app
repository to the remote branch that deploys an environment they pick for that app.
This command does not stage, commit, or push. The agent never runs the push, even
when the user explicitly says to push or deploy (constraint #16). Uncommitted changes
stay in the working tree.

Example: `/otto-git-push`

## When this command applies
Read `git.mode` from `otto.config.json` and `root/docs/OTTO_GIT_MODES.md`.

This command applies when each app keeps its own git history:

- `git.mode` is `per-app` or `linked`, or
- an app directory is a self-owned repository attached under another mode (its `.git` is not the project-root repository).

Resolve targets the same way `resolveGitTargets` does for `per-app` / `linked`: every app dir from `apps` (or `roles`) that contains its own `.git`. The project root is not a target in those modes. Linked dirs resolve through their symlink or absolute path.

When the project is a single root repository (`universal` and no app dir is its own repo), stop. Tell the user this command is for separately managed app repositories, and to use `/otto-git-commit` and `/otto-deploy` for the one repo.

## How to run
0. **Optional but recommended:** run `otto git-push-preflight` (see `/otto-git-push-preflight`)
   or `node <otto-home>/tools/git-push-preflight.js --config <repo>/otto.config.json`.
   Use its app list, dirty paths, unpushed commits, and deploy-branch map as the
   checklist before step 2. End state is still **`/otto-git-push`** for environment
   choices and the commands the user will run.
1. Confirm the active stack with `otto_describe_stack`. Note each app's role slot, directory, and whether it consumes another app's API. Ask and push in this order: server apps that others consume, then the apps that consume them, then any remaining repos.
2. Collect the target repositories. Drop any path that is not its own git repo. If none remain, stop as above.
3. **Read-only inspection** of every target (do not stage, commit, push, fetch, or checkout):
   - `otto_check_git_status` for the repo it covers.
   - In each app repo: `git status --porcelain`, `git status -sb`, `git rev-parse --abbrev-ref HEAD`, and `git log --oneline @{u}..HEAD` when an upstream exists (commits a push of the current branch would publish).
   - Or run **`otto git-push-preflight`** once to collect the same targets, dirty paths,
     and per-environment `origin/<branch>` unpushed counts (see `OTTO_GIT_PUSH_PREFLIGHT.md`).
4. Find the **existing** deploy environments for each repo. Look at that repo's CI config (Bitbucket Pipelines, GitHub Actions, or equivalent), `package.json` scripts, README, the project-level `otto.local/` notes, and the app-type folder (`server/otto.local.server/`, `client/otto.local.client/`, or `webApps/otto.local.webApp/`). Map each environment name to the remote and branch that already ship that environment to AWS.
   - AWS is the only devops target. Do not invent a new host, remote, or branch.
   - Keep any manual production gate that the pipeline already has. Do not bypass it.
   - An environment with no remote and branch in that repo is not a choice.

## Questions
Ask every target app before showing push commands. Use a multiple-choice prompt, one question per app. When the host can show several questions at once, send them together. Otherwise ask in the order from step 1 and wait for each answer.

Each question names the app, its directory, its current branch, ahead/behind (or no upstream), and whether the working tree is dirty. When `git log @{u}..HEAD` lists commits, include those subjects so the user can see what a push of the current branch would publish.

Choices:

- One choice per discovered environment. Label it with the environment name, the remote, and the branch (for example `staging — origin staging`).
- **Do not push this app** as the last choice.

When a repo defines no environment, the only choice is **Do not push this app**, and the question says the repo does not define a deploy environment.

Record the answer for every app. Do not run git write commands while collecting answers.

## Hand the user the commands
After every app has an answer, show a confirmation in chat.

- One block per app that will be pushed: directory, current branch, the chosen environment, remote, deploy branch, commits that the push will publish, and whether the working tree still has uncommitted changes (those changes are not part of the push).
- The exact push command for that app, alone in its own fenced code block:
  - Current branch is already the deploy branch: `git -C "<dir>" push <remote> <branch>`
  - Current branch is different: `git -C "<dir>" push <remote> HEAD:<branch>`, and say which local branch is published onto which remote branch.
- Apps answered **Do not push this app**, apps with no defined environment, and apps that are already up to date with that remote branch: listed, with no command.
- A deploy branch of `main` or `master` is named in that app's block.

If every app was skipped or is already up to date, stop. There is nothing to push.

**Stop after the commands are shown.** Do not run them. Do not ask the user to type `push` so the agent can run them. An explicit "push", "deploy", or "yes, run it" still does not authorize a remote publish (constraint #16). The user runs each command in their own terminal. Never add `--force` or `--force-with-lease`. Never stage, commit, pull, or rebase in this command.

## MCP tools this command drives
- `otto_describe_stack`
- `otto_check_git_status`

## Context loaded for this command
- CRITICAL: root/docs/OTTO_CONSTRAINTS.md
- CRITICAL: root/docs/OTTO_GIT_MODES.md
- HIGH: root/docs/OTTO_GIT_PUSH_PREFLIGHT.md
- HIGH: root/docs/OTTO_FOLDER_TAXONOMY.md
- HIGH: root/docs/OTTO_HOSTING_INFRASTRUCTURE_GUIDE.md

## Constraints
Always apply `root/docs/OTTO_CONSTRAINTS.md`. Never stage, commit, or push in this command. Never execute a remote publish; print the command for the user's terminal. Never add `--force` or `--force-with-lease`. Never auto-migrate. AWS stays the only devops target. When you show shell commands for the user to copy, put each command in its own fenced block.
