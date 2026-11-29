---
name: otto-root
description: "Reference the Otto root: the project folder that holds the Otto framework, and the repository application projects download /otto-framework commands and docs from. Today that folder is the local toolkit checkout; later it is a remote repository. Read-only; the agent never clones, fetches, or pushes."
argument-hint: "[prompt]"
disable-model-invocation: true
metadata:
  otto-managed: claude-skill
---

# otto-root

This skill runs the Otto command `/otto-root`.

Before any other step, read and follow `${CLAUDE_PROJECT_DIR}/.cursor/commands/otto-root.md`. That file is the procedure. Do not shorten or replace it.

The text the user typed after this slash command:

$ARGUMENTS

If that file is missing, stop and tell the user to run `/otto-sync`.
