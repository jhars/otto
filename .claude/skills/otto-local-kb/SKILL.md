---
name: otto-local-kb
description: "Capture and maintain application-specific knowledge for THIS project in a project-local knowledge base (<repo>/.otto/knowledge/) — contextual details about the app and, importantly, how it interrelates with the auto MCP infrastructure (role-slot mapping, detected stack, synthesized-adapter behavior, endpoints/config, conventions, and gotchas). Complements /otto-KB (universal): this output stays LOCAL to the project and is never promoted to the otto root."
argument-hint: "[prompt]"
disable-model-invocation: true
metadata:
  otto-managed: claude-skill
---

# otto-local-kb

This skill runs the Otto command `/otto-local-kb`.

Before any other step, read and follow `${CLAUDE_PROJECT_DIR}/.cursor/commands/otto-local-kb.md`. That file is the procedure. Do not shorten or replace it.

The text the user typed after this slash command:

$ARGUMENTS

If that file is missing, stop and tell the user to run `/otto-sync`.
