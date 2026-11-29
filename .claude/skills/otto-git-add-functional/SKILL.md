---
name: otto-git-add-functional
description: "Output a single copy-pasteable `git add` command that stages only functional (code) files — excluding docs, data, env, logs, media, and generated artifacts — and never runs git add itself."
argument-hint: "[prompt]"
disable-model-invocation: true
metadata:
  otto-managed: claude-skill
---

# otto-git-add-functional

This skill runs the Otto command `/otto-git-add-functional`.

Before any other step, read and follow `${CLAUDE_PROJECT_DIR}/.cursor/commands/otto-git-add-functional.md`. That file is the procedure. Do not shorten or replace it.

The text the user typed after this slash command:

$ARGUMENTS

If that file is missing, stop and tell the user to run `/otto-sync`.
