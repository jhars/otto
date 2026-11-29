---
name: otto-framework
description: "Formal pointer to the Otto framework install (OTTO_HOME): folder structure, universal knowledge base (root/knowledge/), and agnostic command library (registry + root/commands/), plus how that source tree is distributed into the current Otto-based project. Read-only unless the prompt also requests framework changes."
argument-hint: "[prompt]"
disable-model-invocation: true
metadata:
  otto-managed: claude-skill
---

# otto-framework

This skill runs the Otto command `/otto-framework`.

Before any other step, read and follow `${CLAUDE_PROJECT_DIR}/.cursor/commands/otto-framework.md`. That file is the procedure. Do not shorten or replace it.

The text the user typed after this slash command:

$ARGUMENTS

If that file is missing, stop and tell the user to run `/otto-sync`.
