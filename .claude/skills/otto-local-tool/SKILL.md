---
name: otto-local-tool
description: "Add or update a project-local Otto command for THIS repo only (<repo>/.otto/commands/, installed into .cursor/commands/). Expect a prompt describing the local command to add. Complements /otto-tooling (universal): local commands apply only to the current Otto-based project and are never synced or promoted to the otto root."
argument-hint: "[prompt]"
disable-model-invocation: true
metadata:
  otto-managed: claude-skill
---

# otto-local-tool

This skill runs the Otto command `/otto-local-tool`.

Before any other step, read and follow `${CLAUDE_PROJECT_DIR}/.cursor/commands/otto-local-tool.md`. That file is the procedure. Do not shorten or replace it.

The text the user typed after this slash command:

$ARGUMENTS

If that file is missing, stop and tell the user to run `/otto-sync`.
