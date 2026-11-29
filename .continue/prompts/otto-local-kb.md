---
name: "otto-local-kb"
description: "Capture and maintain application-specific knowledge for THIS project in a project-local knowledge base (<repo>/.otto/knowledge/) — contextual details about the app and, importantly, how it interrelates with the auto MCP infrastructure (role-slot mapping, detected stack, synthesized-adapter behavior, endpoints/config, conventions, and gotchas). Complements /otto-KB (universal): this output stays LOCAL to the project and is never promoted to the otto root."
invokable: true
otto-managed: continue-prompt
---

# otto-local-kb

Continue prompt for the Otto command `/otto-local-kb`.

Before any other step, read and follow `.cursor/commands/otto-local-kb.md`. That file is the procedure. Do not shorten or replace it.

If that file is missing, stop and tell the user to run `/otto-sync`.
