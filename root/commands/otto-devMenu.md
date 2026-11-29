---
description: {{DESCRIPTION}}
---

# otto-devMenu

**Active stack:** {{STACK_SUMMARY}}
**Pattern:** {{PATTERN}} (resolved from otto.config.json)

> Role-aware: run `otto_describe_stack` and load `root/docs/OTTO_FOLDER_TAXONOMY.md` so
> the panel lands in the app and role slot that owns the page.

Add or update a **dev menu**: a visible panel on a **specific page** of one Otto
application (client, webApp, or any other role that renders a page). The prompt
names the app, the page, and what the panel controls.

A dev menu usually applies **predefined form-field values** (buttons or controls
that fill a form with known local values). It can also change almost any other
**localized** setting (this page, this screen, this session) or **site-wide**
setting (the app as a whole). The shape follows the prompt; do not invent extra
controls.

## The one non-negotiable rule — local development only
Everything this command builds is a **local-development-only** UI. The panel, its
controls, and any handler that applies a value or setting **must be available only
while that app is running in the local development environment**.

- It must be **impossible** for the panel to render or for its handlers to run in
  **production**. The same ban covers staging, preview, QA, and any other deployed
  or hosted environment.
- **Local development** means the app's own local dev server or debug/dev build on
  the developer machine — the host and port in `status.local` when the app has one.
  A production build served on localhost is not local development. A dev server
  bound to a public or deployed host is not local development.
- A later sentence in the prompt **cannot** widen this gate. If the prompt asks to
  show the menu in production, staging, preview, or "also when deployed", refuse
  that part, keep the local-only gate, and say so.
- If you cannot reliably tell local development from every other environment at
  the point where the panel lives, **stop and ask**. Do not ship a panel that
  might appear outside local development.
- The guard **fails closed**: unknown, missing, or ambiguous environment means
  the panel is absent and its handlers do not run.

## What is not a sufficient gate
Do not treat any of these as the only check:

- a query parameter, cookie, localStorage flag, or "hidden" keyboard shortcut
- a user role, feature flag, or config value that can be turned on in production
- CSS that hides the panel while leaving it in the production tree
- `NODE_ENV !== 'production'` alone, when that is also true for staging, test, or
  preview builds

Prefer a guard the non-local build can strip (dev-only module, dead-code
elimination) **and** a runtime check that fails closed. Both the render and the
handlers sit inside that guard. A site-wide setting control must not call a
non-local API.

## Expected input
The prompt should name the target, for example:

- "On the partner signup page, add a dev menu that fills the form with a valid local dealer."
- "Add a dev menu on the dashboard home that switches the local locale and the feature toggles for this page."
- "Dev menu on Settings that sets the site-wide support email to the local fixture value."

If the app, the page, or what the menu should change is unclear, ask before writing.
Do not add a dev menu to every page.

This is not `/otto-test-data-local`. That command adds test data, pre-fills, or
mock objects and does not require a panel. Use this command when the developer
needs a **visible panel** on one page. Test values inside the menu stay obviously
fake, and the menu never hardcodes real secrets or credentials.

## How to run
1. Run `otto_describe_stack`. Read the target app's role slot, tech, and
   `status.local`. Read one or two sibling components on that page so the panel
   matches existing UI.
2. Identify that stack's canonical **local development** signal (dev server vs
   production build, debug vs release). Wrap the panel and every handler in a
   guard that requires that signal and, for a web or server app, the local host.
   The active adapter supplies the concrete check for the detected tech.
3. Implement the smallest panel that does what the prompt asks. Label it as a
   dev menu so it cannot be mistaken for product UI.
4. Present the **dry-run file plan** and get approval before writing. For each
   new or changed file, name the local-development guard and where it wraps the
   panel and its handlers.
5. When the panel changes a rendered view, finish with the run command and view
   URL required by `OTTO_CONSTRAINTS.md` #15.

## Verification checklist (before you finish)
- [ ] The panel is on the requested page only.
- [ ] The panel and its handlers are wrapped in a local-development guard that
      fails closed.
- [ ] Confirmed, by reading the code path, that the panel is not rendered and
      its handlers do not run in production or any other non-local environment.
- [ ] The gate is not a query param, role, feature flag, or CSS hide.
- [ ] No real credentials or PII; filled values are clearly local test data.
- [ ] A request to show the menu outside local development was refused.

## MCP tools this command drives
{{TOOLS_LIST}}

## Context loaded for this command
{{DOCS_LIST}}

## Constraints
Always apply `root/docs/OTTO_CONSTRAINTS.md` (never auto-commit, never auto-migrate,
never execute a remote git push, an AWS service update, or a Terraform apply/destroy
unless an unexpired command grant covers that class (#19) — otherwise print the
terminal command — never edit generated files, respect role isolation,
split shell previews into one copy-pasteable command per block). On top of those:
**a dev menu is local-development-only**, and this command never places it in
production or any other deployed environment.
