---
name: otto-git-push-preflight
description: "Read-only push routing report: which app repos to inspect, branch/upstream/dirty state, paths to check, and deploy environment → remote/branch mappings. Run `otto git-push-preflight` (or the tools script) then continue with /otto-git-push. Never stages, commits, or pushes."
metadata:
  otto-managed: cline-skill
---

# otto-git-push-preflight

This skill runs the Otto command `/otto-git-push-preflight`.

Before any other step, read and follow `.cursor/commands/otto-git-push-preflight.md`. That file is the procedure. Do not shorten or replace it.

If that file is missing, stop and tell the user to run `/otto-sync`.
