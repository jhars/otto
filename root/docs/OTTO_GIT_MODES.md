# otto Git Modes

otto supports three version-control strategies for a project. Because they have
different complications, the mode is **chosen once at `otto init`** and persisted to
`otto.config.json` as `git.mode`. The choice also shapes the project structure: picking
`linked` makes `otto init` ask for **pre-existing folders to link** rather than
scaffolding new ones.

```json
{ "git": { "mode": "universal" } }
```

## universal (default)

One git repository at the project root versions every app together.

- `git init` at the project root.
- A single root `.gitignore`.
- **Pros:** simple; atomic cross-app commits; one history.
- **Cons:** all apps share tags/branches/CI; large monorepo over time.

```
my-app/            ← one git repo
  server/…
  client/…
  webApps/…
```

## per-app

Each app directory is its own independent git repository.

- `git init` inside each resolved app dir (`server/<app>`, `client/<app>`, `webApps/<app>`).
- A per-app `.gitignore` in each.
- The **root is intentionally not a repo**; the root `.gitignore` lists the app dirs
  so a stray root repo won't swallow the nested ones.
- **Pros:** independent history/CI/deploy per app; clean separation.
- **Cons:** cross-app changes require a commit in each app repo; no single root history.

```
my-app/            ← NOT a git repo (root .gitignore lists app dirs)
  server/api/      ← git repo
  client/mobile/   ← git repo
  webApps/admin/   ← git repo
```

> Submodules are a possible future variant of per-app mode; not implemented yet.

## linked

The project is **assembled from pre-existing repositories** attached in place, for
setup with existing code. Each role slot is a **symlink** to an external folder that
already owns its own `.git` — nothing is moved or copied, and no git remotes/history
need to be re-defined.

- **No `git init` anywhere.** Otto never initializes or writes a `.gitignore` into a
  linked repo, and the **root is intentionally not a repo**.
- The root `.gitignore` lists the linked app dirs (as bare paths, so the symlinks
  themselves aren't tracked — they point at machine-specific absolute paths).
- **Pros:** onboard existing repos instantly; each keeps its own history/remote/CI.
- **Cons:** no root history; cross-repo changes are committed in each repo.

```
my-app/                       ← NOT a git repo (root .gitignore lists linked dirs)
  server/legacy-api  ──▶ /abs/path/to/legacy-api   (pre-existing repo, symlinked)
  webApps/admin      ──▶ /abs/path/to/admin        (pre-existing repo, symlinked)
```

At init, `linked` mode prompts for a path per role (blank = skip); or pass
`--link-server` / `--link-client` / `--link-webapp`. You can also attach repos later
with `otto link <role> <path>` under any mode.

## Linked (external) repos in universal / per-app

Linking isn't exclusive to `linked` mode — `otto link` / `otto init --link-<role>` can
attach a pre-existing folder into a slot under **any** mode. Such a folder already owns
its own `.git`, so otto treats it as external and self-owned.

The attach **mechanism is inferred, never prompted** — a **symlink** that materializes
the slot on disk, or an **absolute-path role** that references it from config only. The
git strategy is one of the inference signals (see `OTTO_FOLDER_TAXONOMY.md`):

- otto **never** runs `git init` inside a linked slot and never writes a `.gitignore` into it.
- **universal:** symlinked slots are listed in the root `.gitignore`, so the root repo
  tracks neither the symlink nor the linked repo's contents. A self-owned external repo
  that lives outside the project is instead attached as an **absolute-path role**: it is
  out-of-tree, so there is no symlink to track and nothing to ignore.
- **per-app:** linked slots are skipped (not re-initialized); they simply keep their
  existing repo, attached as symlinks (the root is not a tracked repo, so nothing leaks).
  `otto-git-commit` still routes to them because they resolve to a `.git`.

## How commands respect the mode

- **`otto init`** applies the chosen mode via `cli/lib/gitMode.js` → `applyGitMode()`.
- **`otto-git-commit`** resolves its targets via `resolveGitTargets(config, repoRoot)`:
  - `universal` → operate on the project root repo.
  - `per-app` / `linked` → operate on each app dir that is a git repo (linked dirs
    resolve to their pre-existing `.git`).
  Always requires explicit user approval before committing (see `OTTO_CONSTRAINTS.md`).
- **`otto-git-status`** is read-only. It reports one summary covering every
  application in the project:
  - `universal` → one root repository, with changes partitioned under each app dir.
  - `per-app` / `linked` → each app dir that has its own `.git` (linked dirs
    resolve through their symlink or absolute path). The project root is not a
    repository in those modes.
- **`otto-git-push-preflight`** (terminal: `otto git-push-preflight`) is read-only.
  It lists each app repo, branch/upstream, dirty paths, and deploy environment →
  remote/branch mappings so you know what to inspect before **`otto-git-push`**.
  See `OTTO_GIT_PUSH_PREFLIGHT.md`.
- **`otto-git-general`** is an inquiry. The prompt is a git situation — usually a
  merge conflict, a rebase, or divergence between branches, the local checkout,
  and the remote, and also any other git operation. It inspects the same
  repositories as `otto-git-status` (one root repo under `universal`, each app
  repo under `per-app` / `linked`) and recommends how to reconcile them. It
  does not merge, rebase, reset, commit, or push. A published history is
  reconciled with merge; an unpushed feature branch may be rebased. Each app
  repo gets its own recommendation.
- **`otto-git-push`** is only for separately managed app repositories
  (`per-app`, `linked`, or a self-owned app repo attached under another mode).
  It asks which existing deploy environment each app should be pushed to, or
  whether to skip that app. After every app is answered, it shows the exact
  `git push` commands for the user to run in their own terminal. The agent does
  not execute them, even if the user says to push or deploy (see
  `OTTO_CONSTRAINTS.md` #16). It does not stage or commit. A single root
  repository (`universal` with no separate app repos) is out of scope — use
  `otto-git-commit` and `otto-deploy`, and still only print a remote publish
  for the user to run.

## Switching modes later

Switching after setup is a manual migration (initializing or removing nested repos)
and is not automated. Choose deliberately at `otto init`.
