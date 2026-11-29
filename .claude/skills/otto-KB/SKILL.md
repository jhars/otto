---
name: "otto-KB"
description: "Add or update universal otto knowledge base documentation."
argument-hint: "[prompt]"
disable-model-invocation: true
metadata:
  otto-managed: claude-skill
---

# otto-KB

This skill runs the Otto command `/otto-KB`.

Before any other step, read and follow `${CLAUDE_PROJECT_DIR}/.cursor/commands/otto-KB.md`. That file is the procedure. Do not shorten or replace it.

The text the user typed after this slash command:

$ARGUMENTS

If that file is missing, stop and tell the user to run `/otto-sync`.
