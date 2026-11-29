---
description: {{DESCRIPTION}}
---

# otto-synthesize

**Active stack:** {{STACK_SUMMARY}}
**Pattern:** {{PATTERN}} (resolved from otto.config.json)

> Role-aware: run `otto_describe_stack` and load `root/docs/OTTO_FOLDER_TAXONOMY.md` so the
> synthesized plan maps the feature onto the correct role slots (client / server / webApps)
> and the **real network architecture** of the interconnected otto apps.

Take a **generic, plain-language description** of how a new or existing application should
interact with the set of interconnected networked otto apps (everything under `client/`,
`server/`, `webApps/`) and **synthesize** it into a **human-readable technical integration
plan**. The prompt is intentionally high-level — it describes *the final vision*, not the
steps. otto-synthesize's job is to turn that vision into concrete, ordered steps and to
explain, in technical-but-readable language, exactly how the new work plugs into the
**pre-existing systems**.

This is a **read-only planning / synthesis pass**: it produces a plan (and the series of
prompts that would execute it). It must **not** write code, run migrations, or commit.

## Always run in plan mode (required)
otto-synthesize must run inside the host agent's **plan / read-only planning mode** — Cursor
**Plan Mode**, Claude Code **plan mode**, or the equivalent read-only planning mode of whatever
agentic AI is executing it. This is a hard rule, not a suggestion:
- **Enter plan mode first.** If you are not already in plan mode, switch into it before doing
  anything else (in Cursor, switch to Plan Mode; in Claude Code, enter plan mode; otherwise use
  the host's read-only/planning equivalent).
- **If you cannot switch automatically**, stop and ask the user to enable plan mode before you
  proceed — do not run otto-synthesize in a write-capable mode.
- **Never leave plan mode** to write, edit, migrate, or commit during otto-synthesize. The
  deliverable is the synthesis document plus the series of prompts; executing those prompts is a
  separate, explicit step the user takes afterward (outside plan mode).

## Expected input
The prompt supplies the generic description, as either:
- **inline prose** — a general description of the desired feature / integration, or
- **a reference to a markdown document** in the repo (a feature spec such as
  `webApps/agenda-app-frontend/docs/WELCOME_FEATURE.md`). Read the referenced file in full
  and treat it as the source-of-truth vision.

Example intent: *"Use `WELCOME_FEATURE.md` to generate all the steps needed to execute the
final vision the document describes"* — i.e. read that spec, map it onto the live stack, and
emit the ordered series of prompts that would build it end-to-end.

If no description or doc reference is provided, ask for one — never invent the vision.

## What to produce
A single, readable synthesis document with these sections:

1. **Vision restatement** — 2–4 sentences capturing the final outcome in plain terms.
2. **System map** — which interconnected apps participate and their roles, grounded in
   `otto_describe_stack`'s network architecture (who owns data, who serves, who consumes,
   which app-local databases are involved). Show the data flow end-to-end (e.g.
   `strapi-db → MAIN SERVER API → PUBLIC WEBAPP`). A short Mermaid or arrow diagram is
   encouraged (reuse the one from `otto_describe_stack` when helpful).
3. **Integration with pre-existing systems** — the critical section. Describe, in technical
   but human-readable language, exactly how the new feature/app plugs into what already
   exists:
   - the **API contract** between apps — endpoints, methods, request params, response shape
     (populate/mapping), error/availability cases;
   - the **data model** — collection types, components, fields, relations to existing
     entities;
   - the **adapters/services** that map server responses to frontend models;
   - the **specific existing files/modules** that get touched (real paths), and what is
     **new** vs. **reused**.
   Make the seams between apps explicit — a human reader should understand the whole
   integration from this section alone.
4. **Execution plan — a series of otto prompts** — decompose the vision into an **ordered**
   list of concrete, copy-pasteable otto command prompts that, run in sequence, build the
   feature. Each step is one prompt (naming the target role slot / app) plus a one-line
   rationale, ordered by dependency (data layer → server API → webApp/client wiring →
   validation/test). For example:
   - `/otto-server-new Create a "Welcome Experience" collection type with welcomeId, enabled,
     startsAt, endsAt, unavailableMessage, theme + transition components, and a pages dynamic
     zone …`
   - `/otto-server-update Add a resolve/:id controller that enforces availability and returns
     only ID + status + unavailableMessage for inactive records …`
   - `/otto-webApp-update-feature In agenda-app-frontend, replace the mock source in
     WelcomeService with the Strapi endpoint and map the response to WelcomeExperienceConfig …`
   The point of this section is that the user can execute the series **one prompt at a time**
   to reach the final vision.
5. **Contracts, risks & open questions** — cross-app contracts to lock down, "not yet mapped"
   role gaps, migration / availability / security concerns, and anything ambiguous in the
   vision that needs a decision before building.

## How to run
1. **Enter plan mode.** Confirm the host agent is in its plan / read-only planning mode (see
   "Always run in plan mode" above) before doing anything else. If it cannot be switched
   automatically, ask the user to enable it and wait.
2. Run `otto_describe_stack` to ground the plan in the live network architecture — every app
   in each role slot, its stack-app role, relationships, and any app-local database.
3. If the prompt references a markdown doc, read it **in full**; otherwise use the inline
   prose. Extract the intended final behavior, the apps it touches, and any stated
   contracts/rules.
4. Inspect the **relevant existing code** in the affected role slots (models, controllers,
   services, components) so the integration section reflects real files and patterns — not
   guesses. Prefer reusing existing scaffolding.
5. Produce the synthesis document (the sections above). Keep the language technical but
   readable for a human reviewer; prefer concrete file paths, endpoints, and model/field
   names over abstractions.
6. Present the **series of otto prompts** as the actionable output. Offer to run the first
   step, but do **not** execute or write anything as part of otto-synthesize itself.

## Guidance
- Anchor every claim in observed reality: the network architecture from `otto_describe_stack`
  and the actual files in the repo. Clearly distinguish what **exists** from what is **new**.
- Make each execution step a real, runnable otto command prompt targeting the right role
  slot, ordered by dependency, so the series can be executed prompt-by-prompt.
- Honor any "not yet mapped" role reported by the adapter — flag the gap rather than assuming
  the slot exists.

## MCP tools this command drives
{{TOOLS_LIST}}

## Context loaded for this command
{{DOCS_LIST}}

## Constraints
Always apply `root/docs/OTTO_CONSTRAINTS.md` (never auto-commit, never auto-migrate, never
edit generated files, respect role isolation, split shell previews into one copy-pasteable
command per block). otto-synthesize is **read-only** and **must run in the host agent's plan /
read-only planning mode** (Cursor Plan Mode, Claude Code plan mode, or equivalent) — enter plan
mode before starting and never leave it to write, migrate, or commit during the command. It
produces a plan and the series of prompts that would execute it, nothing more. Honor any
"not yet mapped" roles reported by the active adapter.
