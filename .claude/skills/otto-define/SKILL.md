---
name: otto-define
description: "Define a term or concept from this human↔agent conversation — usually jargon the agent recently introduced while diagnosing or proposing a software, infrastructure, or network fix. Read-only; no code or repo changes."
argument-hint: "[prompt]"
disable-model-invocation: true
metadata:
  otto-managed: claude-skill
---

# otto-define

This skill runs the Otto command `/otto-define`.

Before any other step, read and follow `${CLAUDE_PROJECT_DIR}/.cursor/commands/otto-define.md`. That file is the procedure. Do not shorten or replace it.

The text the user typed after this slash command:

$ARGUMENTS

If that file is missing, stop and tell the user to run `/otto-sync`.
