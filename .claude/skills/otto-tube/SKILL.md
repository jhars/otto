---
name: otto-tube
description: "Refer to an Ottoline tube: a saved OttoLine session connected to an Otto-framework Cursor project, the channel used to communicate with that Cursor codebase. The prompt after /otto-tube refers to that tube. Read-only unless the prompt asks for a change."
argument-hint: "[prompt]"
disable-model-invocation: true
metadata:
  otto-managed: claude-skill
---

# otto-tube

This skill runs the Otto command `/otto-tube`.

Before any other step, read and follow `${CLAUDE_PROJECT_DIR}/.cursor/commands/otto-tube.md`. That file is the procedure. Do not shorten or replace it.

The text the user typed after this slash command:

$ARGUMENTS

If that file is missing, stop and tell the user to run `/otto-sync`.
