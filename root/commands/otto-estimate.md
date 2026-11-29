---
description: {{DESCRIPTION}}
---

# otto-estimate

**Active stack:** {{STACK_SUMMARY}}
**Pattern:** {{PATTERN}} (resolved from otto.config.json)

> Role-aware: run `otto_describe_stack` and load `root/docs/OTTO_FOLDER_TAXONOMY.md` so
> the estimate names the real apps, role slots, and tech in this project.

Estimate collaboration time for a **past or future task** that involves **one or more
applications** in this otto project.

- **Future** — the task is not done yet. Estimate how long an AI agent and the
  developer will take, working together, to implement it.
- **Past** — the work already happened, or the prompt names previous tasks or a time
  period. Reconstruct how many hours were worked.

This is a **read-only** pass. It produces an estimate. It leaves project files, the
scope-tracker index, and git history unchanged.

## Expected input
The prompt should contain:

- the task (or tasks), **or** a time period ("last week", "since 2026-09-01", "the
  September deploy"), and
- which applications are involved, when the user knows (any app reported by
  `otto_describe_stack`: server, client, or webApps).

If the prompt names neither a task nor a period, ask before estimating. Leave the
task list empty until the user supplies one.

If the prompt does not name apps, infer them from the task and the live inventory,
state that assumption, and ask only when two readings are equally plausible.

Decide the mode from the prompt:

- language about implementing, building, or how long the work will take → **future**
- language about hours already spent, previous tasks, or a past period → **past**
- both, when the prompt asks for both

## How to run
1. Confirm the active stack with `otto_describe_stack`. List every app (name, role,
   directory, tech, stack-app role). Honor any role reported as "not yet mapped".
2. Bind the request to the apps it actually touches. Read `otto.config.json` `git.mode`
   so later git evidence comes from the repository that mode selects (universal =
   project root; per-app and linked = each app's own repo). See
   `root/docs/OTTO_GIT_MODES.md`.
3. Run the matching mode below. When the prompt asks for both, produce both sections.

### Future mode
1. Inspect the code in the affected apps (search, then read the modules the task would
   touch). Note existing patterns, reuse, cross-app wiring, data-layer or migration
   work, and the test or QA surface.
2. Break the work into collaboration slices:
   - **Agent** — reading the code, implementing, iterating on review comments, and
     drafting tests or verification the agent can run.
   - **Developer** — decisions, prompting and course-correction, reviewing diffs,
     approving migrations or commits, manual checks in the running app, environment
     and secrets, and deploy.
3. Estimate each slice as a **range in hours** (for larger work, days are fine if you
   also show the hour equivalent). Also give a **collaboration elapsed** range: the
   wall-clock time of working together. When the agent and the developer share a
   session, report elapsed separately from the sum of their effort hours.
4. Classify complexity (trivial / small / medium / large / unknown) and confidence
   (low / medium / high). List the assumptions and unknowns that would move the range.
5. Calibrate against measured history before you finalize (see Evidence). When a
   similar completed entry exists, say how it changed the range.

### Past mode
1. Resolve the window. Use the period or task names in the prompt. When the prompt
   says "previous tasks" without names or dates, use the latest evidence you can find
   and state the window you assumed.
2. Collect evidence (see Evidence). Prefer measured durations over inferred ones.
3. For each task or session, report hours as a range plus confidence, and label every
   figure **measured** or **inferred**.
4. Split hours into **agent**, **developer**, and **elapsed collaboration** when the
   evidence supports a split. When it does not, report a single effort range and say
   the split is unknown.
5. Roll up a total for the window. Count a session once when it appears in both git
   and the scope tracker.

## Evidence
Use these sources, in this order. Skip a source that is missing.

1. **Measured** — `<otto-root>/scope-tracker/scope-index.json`, written by
   `/otto-scope-tracker-start` and `/otto-scope-tracker-stop`. `<otto-root>` is the
   toolkit root: the parent of the `root/engine` path in this repo's `.cursor/mcp.json`.
   Read `completed` (and still-open `active` entries, labeled in progress). Match on
   project, task name, stack, apps, or timestamp inside the window. `durationMinutes`
   is the measured figure. Convert to hours in the report and keep the raw minutes
   beside it.
2. **Git** — history for the affected apps, in the repository `git.mode` selects.
   Cluster commits into sessions (a gap of more than about two hours starts a new
   session). Treat a session's span as an upper bound on elapsed time. Pure working
   hours are a tighter range inside that span when you can justify it. Note authors
   when the log has them.
3. **Agent transcripts** — this workspace's Cursor agent transcripts, when they exist
   on the machine. Use them to identify which tasks the agent worked, and session
   start and end when timestamps exist. Duration comes from those timestamps.
4. **Code** — for a future task, the modules it would touch. For a past task with no
   tracker, git, or transcript evidence, say the figure is inferred from the diff or
   the resulting code only, and lower the confidence.

Call out which source moved a number.

## Report
Lead with the mode, the apps, and the totals. Then:

- a table of `task → agent hours → developer hours → elapsed → confidence → basis`
  (`basis` is measured or inferred, plus the source),
- the assumptions and the unknowns that would move the ranges,
- for a future estimate, the developer steps the agent cannot do alone (migration
  approval, commit, manual QA, secrets, deploy),
- for a past estimate, the window and any sessions you could not attribute.

After a **future** estimate, remind the user they can run `/otto-scope-tracker-start`
now and `/otto-scope-tracker-stop` when the work is done, so the measured duration
lands in the shared scope-tracker index. `/otto-scope` estimates a forward-looking
implementation range for a task list. This command splits agent and developer time
and reconstructs hours already worked.

## Estimation guidance
- Anchor every number in observed code or in the evidence above.
- Prefer ranges. Widen them when confidence is low, and say why.
- A small, well-patterned change in one app is usually a short collaboration. Cross-app
  work, a new data model, a migration, or an unmapped role widens the range and lowers
  confidence.
- Keep agent hours and developer hours visible even when one of them is small.
- Flag tasks that depend on unmapped roles, external services, or ambiguous
  requirements as higher-risk and lower-confidence.

## MCP tools this command drives
{{TOOLS_LIST}}

## Context loaded for this command
{{DOCS_LIST}}

## Constraints
Always apply `root/docs/OTTO_CONSTRAINTS.md` (never auto-commit, never auto-migrate,
never edit generated files, respect role isolation, split shell previews into one
copy-pasteable command per block). otto-estimate only estimates — it must not modify
project files, the scope-tracker index, run migrations, or commit.
