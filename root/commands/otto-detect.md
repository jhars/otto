---
description: {{DESCRIPTION}}
---

# otto-detect

**Active stack:** {{STACK_SUMMARY}}
**Pattern:** {{PATTERN}} (resolved from otto.config.json)

Scan **every** app in `client/`, `server/`, and `webApps/` (not just the first
folder in each slot), match each against tech signatures, detect any **app-local
database**, infer **purpose** and **relationships** to the other apps in this
otto project, and report (or write) the resulting stack profile.

## What to do
1. Call `otto_detect_stack` for a dry-run report (no file writes):
   - every app per role (`roles.<role>.apps[]`), not a single first-match
   - per-app tech, platform, confidence, evidence
   - per-app **stack-app role** (`MAIN SERVER API` / `ADMIN WEBAPP` / `MOBILE CLIENT` / `PUBLIC WEBAPP` / `NATIVE DESKTOP CLIENT` / `UNKNOWN`)
   - per-app **`hasLocalDatabase`** — `true` only if that app folder has a locally connected DB (not data requested through another server)
   - per-app purpose and relationships (`serves` / `consumes` / `sibling` / `persists-to`)
   - per-app `database` when a data layer lives in that project folder
   - `networkArchitecture` — communication summary, example API requests, Mermaid diagram
   - `devops` — the attempt to define **hosting and network infrastructure**
     (VPC, compute, ingress, DNS, managed data, IaC). This is not the
     app-to-app diagram. `defined: false` means no hosting shape was recognized.
2. Summarize the **full** inventory for the user (every app, its stack-app role,
   what it is for, how it connects, the network diagram, and whether DevOps
   was defined). Ask whether to persist.
3. If the user wants the config written/refreshed, call `otto_write_config`:
   - default merge preserves user-declared `activePattern` / `roles` / `stackCode` / `infrastructure`
     and user-authored purpose/relationships on existing `apps`
   - `devops` is refreshed from the latest detection
   - pass `{ force: true }` only when the user explicitly asks to overwrite
4. Optionally call `otto_describe_stack` afterward to confirm the `applications`
   inventory + constraints + aliases.
5. `otto_write_config` also refreshes **application pointer commands**: one
   `/<folder-name>` command per app in `server/`, `client/`, and `webApps/`
   (especially when a slot has more than one app). It also refreshes
   **user-type commands** (`/otto-usertype-<CallName> (<Kind>)`) from
   `otto.local/information/user-types/`. Confirm those files landed in
   `.cursor/commands/`.

## Notes
- Stack codes (e.g. `GMF`) are morphable agent-context labels — detection
  matches **signatures**, never display names. See `OTTO_STACK_DETECTION.md`.
- Engine boot also auto-detects when `otto.config.json` is missing or
  `activePattern`/`roles` are unset.

## MCP tools this command drives
{{TOOLS_LIST}}

## Context loaded for this command
{{DOCS_LIST}}
