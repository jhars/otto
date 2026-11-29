---
name: ottoline
description: "Refer to the standalone OttoLine application in THIS Otto toolkit repo (tools/ottoline) — the terminal-first unified agent console (Cursor + Claude agents, built-in editor, shell) and its Electron desktop shell for free Cmd / Cmd+Shift shortcuts. Orients to what OttoLine is, where it lives, and how to build and run it; changing OttoLine is framework/tool work via /otto-tooling."
argument-hint: "[prompt]"
disable-model-invocation: true
metadata:
  otto-managed: claude-skill
---

# ottoline

This skill runs the Otto command `/ottoline`.

Before any other step, read and follow `${CLAUDE_PROJECT_DIR}/.cursor/commands/ottoline.md`. That file is the procedure. Do not shorten or replace it.

The text the user typed after this slash command:

$ARGUMENTS

If that file is missing, stop and tell the user to run `/otto-sync`.
