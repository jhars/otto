---
name: otto-git-push
description: "For otto projects whose apps are separately managed git repositories (per-app or linked): ask each app which existing deploy environment to push to, or not to push that app. After every app is answered, show the exact git push commands for the user to run in their own terminal. The agent never executes the push. Does not stage or commit."
argument-hint: "[prompt]"
disable-model-invocation: true
metadata:
  otto-managed: claude-skill
---

# otto-git-push

This skill runs the Otto command `/otto-git-push`.

Before any other step, read and follow `${CLAUDE_PROJECT_DIR}/.cursor/commands/otto-git-push.md`. That file is the procedure. Do not shorten or replace it.

The text the user typed after this slash command:

$ARGUMENTS

If that file is missing, stop and tell the user to run `/otto-sync`.
