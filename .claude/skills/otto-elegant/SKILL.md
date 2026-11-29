---
name: otto-elegant
description: "Reference Elegant code. The prompt is an example the user marks elegant or non-elegant. Record it in the Otto root knowledge base and in every doc, workflow, and command that defines the term. /otto finishes its own prompt, then records any such example the same way."
argument-hint: "[prompt]"
disable-model-invocation: true
metadata:
  otto-managed: claude-skill
---

# otto-elegant

This skill runs the Otto command `/otto-elegant`.

Before any other step, read and follow `${CLAUDE_PROJECT_DIR}/.cursor/commands/otto-elegant.md`. That file is the procedure. Do not shorten or replace it.

The text the user typed after this slash command:

$ARGUMENTS

If that file is missing, stop and tell the user to run `/otto-sync`.
