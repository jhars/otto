---
name: otto-search-for-tool
description: "Search the Otto framework when a Developer describes an operation without naming an /otto command. Report a matching command, reference, concept, process, skill, or workflow; when none matches, offer a combination of existing tools that can create that context; when nothing applies, say there are no results and recommend /otto-tooling, /otto-local-tool, or /otto-local-kb."
argument-hint: "[prompt]"
disable-model-invocation: true
metadata:
  otto-managed: claude-skill
---

# otto-search-for-tool

This skill runs the Otto command `/otto-search-for-tool`.

Before any other step, read and follow `${CLAUDE_PROJECT_DIR}/.cursor/commands/otto-search-for-tool.md`. That file is the procedure. Do not shorten or replace it.

The text the user typed after this slash command:

$ARGUMENTS

If that file is missing, stop and tell the user to run `/otto-sync`.
