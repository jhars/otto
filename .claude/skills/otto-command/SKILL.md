---
name: otto-command
description: "Reference the hand-authored Otto command prompts in root/commands/ under the framework install (OTTO_HOME). The prompt after /otto-command refers to those files. Read-only unless the prompt asks for a change."
argument-hint: "[prompt]"
disable-model-invocation: true
metadata:
  otto-managed: claude-skill
---

# otto-command

This skill runs the Otto command `/otto-command`.

Before any other step, read and follow `${CLAUDE_PROJECT_DIR}/.cursor/commands/otto-command.md`. That file is the procedure. Do not shorten or replace it.

The text the user typed after this slash command:

$ARGUMENTS

If that file is missing, stop and tell the user to run `/otto-sync`.
