---
description: {{DESCRIPTION}}
---

# otto-user-condition

**Active stack:** {{STACK_SUMMARY}}
**Pattern:** {{PATTERN}} (resolved from otto.config.json)

> Role-aware: run `otto_describe_stack` and load `root/docs/OTTO_FOLDER_TAXONOMY.md` so
> auth/account code lands in the correct role slot(s) for the active stack — data layer
> (user model/migration), server auth, and client/webApp UI.

Implement or change a **user condition** — an auth/account state or action — for the
otto-managed application **at large** (the whole project, not one screen). The prompt
describes the condition: **logging in**, **logging out**, **signing up**, **removing or
disabling sign-in** (revoke a session, deactivate/delete an account, or block a login
path), or **creating a new user account with precise attributes**.

## Expected input
The prompt must name the condition and its specifics, for example:
- "Add email + password **login** with 'remember me' and a redirect to the dashboard."
- "**Log out** everywhere — invalidate all active sessions/tokens for the current user."
- "**Sign up** flow that creates a `freelancer` with name, email, password, and an
  agreed-to-terms timestamp; send them to onboarding."
- "**Remove sign-in** for suspended accounts — block login and revoke existing sessions."
- "**Create a user** with these exact attributes: `role=admin`, `email`, `name`,
  `plan=pro`, `emailVerifiedAt=now`, `password` (hashed)."

If the prompt does not identify a condition **and** its concrete attributes/behavior,
ask for them before writing anything — never invent user roles, permissions, or fields.

## Precise attributes — treat them literally
When the prompt lists account attributes, map them **exactly** to the active stack's
user model/identity layer via the engine's IR (`otto_add_field`): honor the given names,
types, required/optional, defaults, uniqueness, and any role/permission/plan values.
- Do **not** silently add, drop, or rename fields the prompt didn't ask for.
- Reuse the existing user/identity model and auth scaffolding first (read 1–2 sibling
  files in the target role slot); extend it rather than forking a parallel user system.
- If an attribute conflicts with the current schema (type/uniqueness/enum mismatch),
  surface it and propose a migration — do not overwrite data by inference.

## Security & data guardrails (auth is sensitive)
- Never store plaintext credentials; use the stack's canonical hashing/identity layer.
- Never hardcode real credentials, secrets, tokens, or PII; use the stack's env/secret
  mechanism (see `/otto-env`).
- "Removing sign-in" is destructive to access — enumerate exactly what it revokes
  (sessions, tokens, account row, login capability) and confirm scope before acting.
- Enforce existing authorization: creating privileged accounts (e.g. `admin`) or
  changing roles must respect the app's permission model, not bypass it.
- Any local-only test accounts or pre-filled login helpers belong to
  `/otto-test-data-local`, gated to the local environment — not this command.

## How to run
1. Confirm the active stack and role slots with `otto_describe_stack`; locate the
   existing user/identity model and auth entry points across the relevant slots.
2. Read sibling auth files (login/logout/signup handlers, user model, guards/middleware)
   so the change matches established patterns.
3. Model the condition with the engine: `otto_start_feature` for the auth flow, then
   `otto_add_field` for each **precise attribute** (create-user cases), then
   `otto_confirm_schema`.
4. `otto_generate` a **dry-run file plan** (the engine returns one by default) spanning
   the data layer, server auth, and client/webApp UI as needed. Present it — including
   any required migration — and get approval **before** writing.
5. On approval, write; for data-layer changes, stop at the plan and defer the actual run
   to `/otto-migrate-approve` (never auto-migrate).

## MCP tools this command drives
{{TOOLS_LIST}}

## Context loaded for this command
{{DOCS_LIST}}

## Constraints
Always apply `root/docs/OTTO_CONSTRAINTS.md` (never auto-commit, never auto-migrate,
never edit generated files, respect role isolation, split shell previews into one
copy-pasteable command per block). On top of those: map prompt-supplied
account attributes **exactly**, never weaken credential handling, and confirm the blast
radius of any "remove sign-in" action before executing.
