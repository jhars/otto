# Git push preflight

Linked and per-app otto projects keep **separate git repos per app**. After a session
that touches multiple apps, it is easy to lose track of which repos still need commits
or pushes, and **which remote branch** triggers staging vs production.

The preflight answers:

1. Which app directories are git repos and push targets (`resolveGitTargets`).
2. Branch, upstream, ahead/behind, dirty paths (what to open in the editor or stage).
3. For each **deploy environment**, which `origin/<branch>` would receive `HEAD` if you
   push there, and how many commits are not on that branch yet.

It does **not** push. Choosing a deploy target and printing the push command remains
**`/otto-git-push`**. The agent never runs that command (see `OTTO_CONSTRAINTS.md` #16).

## Commands

| Entry | Use |
|-------|-----|
| `otto git-push-preflight [dir]` | Human-readable report |
| `otto git-push-preflight [dir] --json` | Machine-readable |
| `node <otto-home>/tools/git-push-preflight.js --config <repo>/otto.config.json` | Same without CLI on PATH |
| `/otto-git-push-preflight` | Agent workflow: run the script, summarize, then `/otto-git-push` |

## Deploy environment discovery

1. **Bitbucket Pipelines** — `bitbucket-pipelines.yml` in each app repo: `pipelines.branches.<branch>` plus `deployment: staging|production` (and `trigger: manual` when present).
2. **Project override** — `<project>/.otto/deploy-environments.json` when CI is missing or incomplete.

Override shape (keys are repo-relative app `dir` values from `otto.config.json`):

```json
{
  "apps": {
    "webApps/agenda-app-frontend": {
      "environments": [
        {
          "name": "staging",
          "remote": "origin",
          "branch": "master",
          "note": "S3/CloudFront staging; auto pipeline on push"
        },
        {
          "name": "production",
          "remote": "origin",
          "branch": "master",
          "manual": true,
          "note": "S3/CloudFront production; manual pipeline step"
        }
      ]
    },
    "webApps/agenda-admin": {
      "environments": [],
      "note": "No bitbucket-pipelines.yml in repo"
    }
  }
}
```

Only document environments that already exist in your AWS/CI setup. Do not invent branches.

## Typical workflow

When the question is how to merge, rebase, or reconcile a branch with local
and remote history, start with `/otto-git-general` before staging or pushing.

1. `/otto-git-add-functional` → `/otto-git-commit` per app (as needed).
2. **`otto git-push-preflight`** — see repos with ⚠ needs attention.
3. **`/otto-git-push`** — pick staging/production per app; type `push` to run commands.

## Implementation

- Library: `cli/lib/gitPushPreflight.js`
- CLI: `cli/commands/gitPushPreflight.js` via `otto git-push-preflight`
- Script: `tools/git-push-preflight.js`
