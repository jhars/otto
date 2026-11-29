---
name: otto-new-command
description: "Add one universal /otto-* command to the framework. Prompt shape: <slug>, <description> (first comma separates). Updates OTTO_COMMAND_REGISTRY.json, optional root/commands/ override, then resolve/install (no /otto-sync needed)."
argument-hint: "[prompt]"
disable-model-invocation: true
metadata:
  otto-managed: claude-skill
---

# otto-new-command

This skill runs the Otto command `/otto-new-command`.

Before any other step, read and follow `${CLAUDE_PROJECT_DIR}/.cursor/commands/otto-new-command.md`. That file is the procedure. Do not shorten or replace it.

The text the user typed after this slash command:

$ARGUMENTS

If that file is missing, stop and tell the user to run `/otto-sync`.
