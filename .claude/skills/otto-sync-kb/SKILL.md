---
name: otto-sync-kb
description: "Promote locally-learned stacks/practices into the canonical knowledge catalog and sync upstream"
argument-hint: "[prompt]"
disable-model-invocation: true
metadata:
  otto-managed: claude-skill
---

# otto-sync-kb

This skill runs the Otto command `/otto-sync-kb`.

Before any other step, read and follow `${CLAUDE_PROJECT_DIR}/.cursor/commands/otto-sync-kb.md`. That file is the procedure. Do not shorten or replace it.

The text the user typed after this slash command:

$ARGUMENTS

If that file is missing, stop and tell the user to run `/otto-sync`.
