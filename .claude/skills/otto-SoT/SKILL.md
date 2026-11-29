---
name: "otto-SoT"
description: "Identify the source of truth for the data named in the prompt — the authoritative store, file, schema, or system that other copies are derived from — and read or change that data only there. Use when the prompt refers to data that also exists as a cache, export, generated file, fixture, or copy."
argument-hint: "[prompt]"
disable-model-invocation: true
metadata:
  otto-managed: claude-skill
---

# otto-SoT

This skill runs the Otto command `/otto-SoT`.

Before any other step, read and follow `${CLAUDE_PROJECT_DIR}/.cursor/commands/otto-SoT.md`. That file is the procedure. Do not shorten or replace it.

The text the user typed after this slash command:

$ARGUMENTS

If that file is missing, stop and tell the user to run `/otto-sync`.
