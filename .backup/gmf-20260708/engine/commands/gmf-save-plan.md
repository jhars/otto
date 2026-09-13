---
description: Save the current build plan to resources/active-build-plans
---

Save the current or proposed build plan to a new file under `resources/active-build-plans/` so it can be referenced later and shared across sessions.

## When to Use

Use `/gmf-save-plan` when:

- You've just produced a plan (e.g. from `/gmf-plan`, `/gmf-fullstack`, or a planning discussion) and want to persist it
- The user asks to "save this plan" or "write this to a file"
- You want to create a named, versioned plan for an upcoming feature or refactor

## Workflow

### 1. Confirm the plan to save

- If there is an existing plan in the conversation, use that.
- If not, ask: "What should the plan be called, and what content should I save?" or summarize the agreed plan and ask for a filename.

### 2. Choose a filename

- **Location:** `resources/active-build-plans/`
- **Pattern:** `PLAN_<short-feature-name>_<optional-descriptor>.md` (e.g. `PLAN_draft_context_refactor.md`, `PLAN_paginate_player_pool.md`)
- Use lowercase and underscores; keep it short but identifiable.

### 3. Write the file

Create a single Markdown file that includes:

- **Title** — Clear one-line title
- **Goal** — What we're building or changing
- **Scope** — Layers/touchpoints (server, client, webApp, DB, etc.)
- **Steps** — Numbered or ordered steps
- **Dependencies** — Migrations, env, or other prerequisites if any
- **Notes** — Open questions, follow-ups, or references

### 4. Confirm

- Tell the user the path of the saved file.
- Optionally suggest: "You can move this to `resources/Saved Build Plans/` when the work is done or the plan is no longer active."

## Examples

**User:** "Save this plan as the draft context refactor."

**Agent:** Writes `resources/active-build-plans/PLAN_draft_context_refactor.md` with the plan from the conversation, then confirms.

**User:** "/gmf-save-plan — call it PLAN_stats_management_phase2"

**Agent:** Asks for or uses the current plan content, then writes `resources/active-build-plans/PLAN_stats_management_phase2.md`.

## Related

- **Create/refine plans** → `/gmf-plan`
- **Full-stack feature** → `/gmf-fullstack`
- **Historical plans** → `resources/Saved Build Plans/`
- **Sync GMF commands** → `/gmf-sync`
