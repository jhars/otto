---
name: otto-git-status
description: "Read-only git summary of every application in the otto project: branch, upstream ahead/behind, cleanliness, and changed files, for universal, per-app, and linked git modes. Never stages, commits, or pushes."
argument-hint: "[prompt]"
disable-model-invocation: true
metadata:
  otto-managed: claude-skill
---

# otto-git-status

This skill runs the Otto command `/otto-git-status`.

Before any other step, read and follow `${CLAUDE_PROJECT_DIR}/.cursor/commands/otto-git-status.md`. That file is the procedure. Do not shorten or replace it.

The text the user typed after this slash command:

$ARGUMENTS

If that file is missing, stop and tell the user to run `/otto-sync`.
