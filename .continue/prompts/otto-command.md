---
name: "otto-command"
description: "Reference the hand-authored Otto command prompts in root/commands/ under the framework install (OTTO_HOME). The prompt after /otto-command refers to those files. Read-only unless the prompt asks for a change."
invokable: true
otto-managed: continue-prompt
---

# otto-command

Continue prompt for the Otto command `/otto-command`.

Before any other step, read and follow `.cursor/commands/otto-command.md`. That file is the procedure. Do not shorten or replace it.

If that file is missing, stop and tell the user to run `/otto-sync`.
