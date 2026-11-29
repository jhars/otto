---
name: otto-project
description: "Reference the Otto project open in this chat: the suite of connected applications in client/, server/, and webApps/ at the root of an Otto-based project that already has otto init (or equivalent) in Cursor, VS Code, or Zed. The prompt refers to that suite. Read-only unless the prompt asks for a change."
argument-hint: "[prompt]"
disable-model-invocation: true
metadata:
  otto-managed: claude-skill
---

# otto-project

This skill runs the Otto command `/otto-project`.

Before any other step, read and follow `${CLAUDE_PROJECT_DIR}/.cursor/commands/otto-project.md`. That file is the procedure. Do not shorten or replace it.

The text the user typed after this slash command:

$ARGUMENTS

If that file is missing, stop and tell the user to run `/otto-sync`.
