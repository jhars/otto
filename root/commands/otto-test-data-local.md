---
description: {{DESCRIPTION}}
---

# otto-test-data-local

**Active stack:** {{STACK_SUMMARY}}
**Pattern:** {{PATTERN}} (resolved from otto.config.json)

> Role-aware: run `otto_describe_stack` and load `root/docs/OTTO_FOLDER_TAXONOMY.md` so
> the test-data helpers land in the correct role slot for the active stack.

Add **test data**, **pre-fill text/input fields**, or **create mock data objects** to
speed up local development. The prompt describes what to fill or fake (which form, which
fields, which model/record, and any specific values).

## The one non-negotiable rule — LOCAL ONLY
Everything this command introduces is a **local-development-only affordance**. Any UI
element, pre-filled value, "fill test data" button, seeded/mock object, or debug helper
it adds **must only ever appear and run in the local environment** — on every
environment tier, at all times.

- It must be **impossible** for these affordances to render or execute in any non-local
  environment (dev/staging/QA/preview/production/etc.).
- The **default and only** target is `local`. Do **not** expose these helpers anywhere
  else **unless the developer explicitly directs otherwise in the prompt** (e.g. "also
  enable this on staging"). When they do, gate it to exactly the environment(s) named and
  nothing more — never widen the scope on your own, and never include production unless
  it is named unambiguously.
- If you cannot reliably determine the environment at the point where the affordance
  lives, **stop and ask** rather than shipping something that might leak to a non-local
  environment.

## Expected input
The prompt should say what to populate, for example:
- "Pre-fill the login form with a valid test account."
- "Add a *Fill test data* button to the freelancer signup that stuffs realistic values."
- "Create 10 mock job records so I can see the dashboard populated."

If the prompt has no clear target (form/fields/model + intent), ask before writing.

## How to run
1. Confirm the active stack and role slots with `otto_describe_stack`, and read 1–2
   sibling files in the target role slot so the helper matches existing patterns.
2. Identify the **environment guard** for the active stack — the canonical way to check
   "is this the local environment?" — and wrap **every** added affordance in it:
   - a runtime/server check (e.g. an app-environment helper that returns the current
     tier), and/or
   - a template/client conditional that only renders the element locally, and/or
   - a build/bundler flag that strips the code from non-local builds.
   Prefer a guard that fails **closed** (hidden/off) when the environment is unknown.
   The active adapter emits the concrete guard for the detected stack.
3. Implement the smallest change that satisfies the prompt: pre-filled default values,
   a clearly-labeled test-data control, or a mock-data factory/seed — all behind the
   local guard.
4. Keep test values **obviously fake** (e.g. `Test`, `example.com`) so they can't be
   mistaken for real data, and never hardcode real secrets/credentials.
5. Present the **dry-run file plan** (the engine returns one by default) and get approval
   before writing. Call out exactly where the local guard is applied for each affordance.

## Verification checklist (before you finish)
- [ ] Every added UI element / pre-fill / mock helper is wrapped in a local-environment
      guard.
- [ ] Confirmed (by reading the code path) that nothing renders or runs in a non-local
      environment.
- [ ] No real credentials/PII; values are clearly test data.
- [ ] If the developer requested extra environments, the guard names **only** those and
      the request was explicit.

## MCP tools this command drives
{{TOOLS_LIST}}

## Context loaded for this command
{{DOCS_LIST}}

## Constraints
Always apply `root/docs/OTTO_CONSTRAINTS.md` (never auto-commit, never auto-migrate,
never edit generated files, respect role isolation, split shell previews into one
copy-pasteable command per block). On top of those: **test-data
affordances are local-only by default** and may only reach another environment when the
developer explicitly names it in the prompt — never production by inference.
