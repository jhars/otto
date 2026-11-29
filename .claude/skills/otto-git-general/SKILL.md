---
name: otto-git-general
description: "Inquiry for a git situation named in the prompt — commonly a merge conflict, a rebase, or divergence between branches, the local checkout, and the remote, and also any other git operation. Inspect the relevant repos read-only and recommend how to reconcile them. The agent does not merge, rebase, reset, commit, or push."
argument-hint: "[prompt]"
disable-model-invocation: true
metadata:
  otto-managed: claude-skill
---

# otto-git-general

This skill runs the Otto command `/otto-git-general`.

Before any other step, read and follow `${CLAUDE_PROJECT_DIR}/.cursor/commands/otto-git-general.md`. That file is the procedure. Do not shorten or replace it.

The text the user typed after this slash command:

$ARGUMENTS

If that file is missing, stop and tell the user to run `/otto-sync`.
