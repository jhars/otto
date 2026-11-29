---
description: {{DESCRIPTION}}
---

# otto-update-plan

**Active stack:** {{STACK_SUMMARY}}
**Pattern:** {{PATTERN}} (resolved from otto.config.json)

> Role-aware: when the revision changes which apps or role slots the plan touches,
> run `otto_describe_stack` and load `OTTO_FOLDER_TAXONOMY.md`. Do not invent work
> for a role the active stack reports as **not yet mapped**.

The prompt after **`/otto-update-plan`** updates a **Plan**: the structured plan the
agent drafted earlier in **this chat thread**. It always means the **most recent**
such plan. The rest of the prompt is the revision.

A Plan is the agent's latest unexecuted planning pass in this thread — from
`/otto-plan`, `/otto-synthesize`, the host's plan mode, or any other turn that
presented a structured plan. It is not a saved build plan under
`resources/active-build-plans` (`/otto-save-plan`, `/otto-build-plan`) and not a
meeting plan file, unless that file is the same plan this thread just drafted.

## What to do
1. Find that Plan in the current thread. Walk backward from the latest assistant
   message. Use the newest structured plan. Ignore earlier plans.
2. If this thread also wrote that same plan to a file (for example under
   `.cursor/plans/`), treat the file and the in-chat plan as one Plan. Apply the
   revision to both, and keep them identical.
3. If this thread has no Plan, stop and say so. Do not draft a new one.
   `/otto-plan` creates a plan.
4. If the prompt is only `/otto-update-plan` and names no change, ask what to
   change. Do not guess.
5. Revise the Plan to satisfy the prompt. Keep sections, role slots, files, and
   steps the prompt does not change. When an earlier change makes a later step
   inconsistent, adjust that later step and say why.
6. When the revision adds, drops, or moves work across apps or role slots, run
   `otto_describe_stack` first and map the change onto the live stack. Honor any
   role reported **not yet mapped**.
7. Present the **full revised Plan** in the reply, so it becomes the most recent
   Plan in the thread. Lead with what changed, then the plan.
8. Stop there. Do not write application code, run migrations, commit, save the
   plan to `resources/active-build-plans`, or start a second plan. Executing the
   revised plan is a later, explicit step.

## MCP tools this command drives
{{TOOLS_LIST}}

## Context loaded for this command
{{DOCS_LIST}}

## Constraints
Always apply `root/docs/OTTO_CONSTRAINTS.md`. In particular #5 (plan before
executing): this command only updates the plan. Never auto-commit, never
auto-migrate, never edit generated files, respect role isolation, and split shell
previews into one copy-pasteable command per block. Honor any "not yet mapped"
roles reported by the active adapter.
