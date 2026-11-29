---
name: {{SKILL_NAME}}
description: {{DESCRIPTION}}
argument-hint: "[prompt]"
disable-model-invocation: true
metadata:
  otto-managed: claude-skill
---

# {{COMMAND}}

This skill runs the Otto command `/{{COMMAND}}`.

Before any other step, read and follow `${CLAUDE_PROJECT_DIR}/{{COMMAND_PATH}}`. That file is the procedure. Do not shorten or replace it.

The text the user typed after this slash command:

$ARGUMENTS

If that file is missing, stop and tell the user to run `/otto-sync`.
