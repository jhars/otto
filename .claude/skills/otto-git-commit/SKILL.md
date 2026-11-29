---
name: otto-git-commit
description: "Prepare a commit (requires explicit user approval before committing)."
argument-hint: "[prompt]"
disable-model-invocation: true
metadata:
  otto-managed: claude-skill
---

# otto-git-commit

This skill runs the Otto command `/otto-git-commit`.

Before any other step, read and follow `${CLAUDE_PROJECT_DIR}/.cursor/commands/otto-git-commit.md`. That file is the procedure. Do not shorten or replace it.

The text the user typed after this slash command:

$ARGUMENTS

If that file is missing, stop and tell the user to run `/otto-sync`.
