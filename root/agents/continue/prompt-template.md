---
name: {{PROMPT_NAME}}
description: {{DESCRIPTION}}
invokable: true
otto-managed: continue-prompt
---

# {{COMMAND}}

Continue prompt for the Otto command `/{{COMMAND}}`.

Before any other step, read and follow `{{COMMAND_PATH}}`. That file is the procedure. Do not shorten or replace it.

If that file is missing, stop and tell the user to run `/otto-sync`.
