---
name: otto-tooling
description: "Evolve the Otto framework (/otto-framework): universal knowledge base, docs, engine/adapters/patterns, and how /otto-* commands are registered, documented, and installed; auto-persists to OTTO_HOME by default (no /otto-sync needed). For one new universal command use /otto-new-command <slug>, <description>."
argument-hint: "[prompt]"
disable-model-invocation: true
metadata:
  otto-managed: claude-skill
---

# otto-tooling

This skill runs the Otto command `/otto-tooling`.

Before any other step, read and follow `${CLAUDE_PROJECT_DIR}/.cursor/commands/otto-tooling.md`. That file is the procedure. Do not shorten or replace it.

The text the user typed after this slash command:

$ARGUMENTS

If that file is missing, stop and tell the user to run `/otto-sync`.
