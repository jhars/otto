---
name: "otto-git-general"
description: "Inquiry for a git situation named in the prompt — commonly a merge conflict, a rebase, or divergence between branches, the local checkout, and the remote, and also any other git operation. Inspect the relevant repos read-only and recommend how to reconcile them. The agent does not merge, rebase, reset, commit, or push."
invokable: true
otto-managed: continue-prompt
---

# otto-git-general

Continue prompt for the Otto command `/otto-git-general`.

Before any other step, read and follow `.cursor/commands/otto-git-general.md`. That file is the procedure. Do not shorten or replace it.

If that file is missing, stop and tell the user to run `/otto-sync`.
