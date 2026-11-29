---
name: otto-sync
description: "Resolve + install otto commands into a repo (Cursor/Claude) for the active pattern; overlays project-local commands from <repo>/.otto/commands/ without promoting them to the otto root."
argument-hint: "[prompt]"
disable-model-invocation: true
metadata:
  otto-managed: claude-skill
---

# otto-sync

This skill runs the Otto command `/otto-sync`.

Before any other step, read and follow `${CLAUDE_PROJECT_DIR}/.cursor/commands/otto-sync.md`. That file is the procedure. Do not shorten or replace it.

The text the user typed after this slash command:

$ARGUMENTS

If that file is missing, stop and tell the user to run `/otto-sync`.
