---
description: Show the active otto stack, role mapping, and command context
---

# otto-context

**Active stack:** {{STACK_SUMMARY}}
**Pattern:** {{PATTERN}} (resolved from otto.config.json)

Read-only orientation command. Use it before other commands to understand the active
stack and what context loads.

## What to do
1. Call `otto_describe_stack` to report:
   - the active pattern and how it was resolved (config / alias / auto-detect),
   - stack code + aliases and the **constraints** guideline payload,
   - `applications[]` — **every** app in client / server / webApps (not just the
     first), each with a stack-app role (`MAIN SERVER API` / `ADMIN WEBAPP` /
     `MOBILE CLIENT` / `PUBLIC WEBAPP` / `NATIVE DESKTOP CLIENT` / `UNKNOWN`),
     purpose, `hasLocalDatabase` (locally connected DB on that app folder only —
     not data requested through another server), relationships, and any
     app-local database. Each app also has a
     generated `/<folder-name>` pointer command for referring to it directly,
   - `userTypes[]` — each system-user type (call name, kind, applications,
     profile, and its `/otto-usertype-<CallName> (<Kind>)` command),
   - `networkArchitecture` — how the apps communicate, example API requests,
     and a Mermaid diagram of the interfaces,
   - the per-role tech mapping (summary + the full `detected.roles.*.apps` list),
   - `rolePatterns` and `detected` provenance when present,
   - `roleStatus` — which roles are "mapped" vs "not yet mapped",
   - resolved role slot paths.
2. Summarize which docs load for each command (see `root/docs/OTTO_CONTEXT_INDEX.md`).
3. Do not modify anything.

## MCP tools this command drives
{{TOOLS_LIST}}

## Context loaded for this command
{{DOCS_LIST}}
