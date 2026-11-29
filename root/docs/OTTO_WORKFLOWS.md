# Otto Workflows (agnostic)

These workflows are stack-neutral. Each drives the agnostic MCP engine; the active
adapter turns the resulting IR into concrete code.

## Feature workflow (create)
1. **Describe** — `otto_start_feature({ description, entityName?, role? })`. The engine
   initializes the IR and runs the adapter's `onFeatureStart` (e.g. git checks).
2. **Model** — add fields/relationships with `otto_add_field` / `otto_add_relationship`
   using abstract IR types (the adapter maps them to concrete stack types).
3. **Preview & confirm** — `otto_preview_schema`, then `otto_confirm_schema({ confirm: true })`.
4. **Plan** — `otto_generate({ dryRun: true })` returns a file plan into role slots.
   Present it; do not write without approval.
5. **Generate** — on approval, write the planned files.
6. **Codegen** — `otto_run_codegen` returns the adapter's codegen steps (if any).
7. **Wire** — connect the new code to existing UI/consumers following sibling patterns.

## Feature workflow (update / 4-step)
1. **Trace** the data flow from the consumer back to the source across role slots.
2. **Identify the gap** (missing field, missing wiring, missing handler).
3. **Change the minimal layer(s)**, reusing existing helpers (DRY).
4. **Re-run codegen** if the contract changed; wire consumers.

## Debugging workflow (hypothesis-driven)
1. Generate 3–5 specific hypotheses about the cause.
2. Add targeted, removable instrumentation (region-marked); correlate with a trace id across roles.
3. Analyze evidence to CONFIRM/REJECT each hypothesis.
4. Fix only at ~100% confidence; then remove instrumentation.

## Preflight
`otto_preflight({ scope })` asks the adapter for environment checks (ports, processes,
data service). Run before starting or when the environment is suspect.

## Local dev servers (`/otto-run-all`)
Use `/otto-run-all` to bring up every app in the project (server, client, webApps) with
per-app health checks and restarts when stale.

When the **agent** starts servers, each app must run in its **own Cursor integrated
terminal** via the Shell tool with `block_until_ms: 0` and `working_directory` set to that
app's folder — the same background-terminal behavior used for long-running agent commands,
so the developer can open Terminal (**⌘J**) and read live logs. Set each Shell
`description` to **`port: {port} ; app: {appName}`** so terminal
tabs are easy to tell apart. Do not hide processes with `nohup` or log-only redirection
unless the user explicitly requests it.

Role-specific stops use `/otto-kill-server`, `/otto-kill-webApp`, and `/otto-kill-client`.
Full workflow and probe rules: `root/commands/otto-run-all.md`.

## Plan persistence
Use `otto-save-plan` / `otto-build-plan` to persist and resume build plans across
sessions (stored under `resources/active-build-plans`). Meeting plans from
`/otto-meeting-notes` and `/otto-meeting-tasks` are the exception: they live with
the brief and tasks in `otto.local/information/meetings/PLAN_<id>.md`.

### Plan file naming (required)
Any plan file Otto writes — every `/otto-save-plan`, every archived
`/otto-build-plan`, and any other turn where the agent persists a plan to disk —
is named `<subject>_<NNNNNNNNNNNNN>.md`:

- **`<subject>`** — a filename-safe slug of the plan's subject/title: lowercase,
  words joined by hyphens, every character outside `[a-z0-9-]` dropped (e.g.
  "AWS credentials remediation" → `aws-credentials-remediation`). The subject
  always comes first, so plans sort and read by topic.
- **`_<NNNNNNNNNNNNN>`** — one underscore, then a **13-digit zero-padded**
  incremental id (e.g. `_0000000000001`).
- The id is **per folder**: one greater than the highest id already postfixed to a
  `*_<digits>.md` file in the target folder, or `0000000000001` when the folder has
  none. Always take `max + 1`; never reuse an id or go backwards.

**Compute the name — prefer the helper.** Do not derive the slug and id by hand; run
the Otto helper, which returns the exact filename (slug + per-folder `max + 1` +
13-digit pad) so smaller local models cannot get the multi-step part wrong:

```bash
node .otto/helpers/next-plan-id.cjs --dir resources/active-build-plans --subject "<plan title>"
```

It prints `<subject>_<id>.md`; create that file in that folder. (`--id-only` returns
just the id.) See `root/helpers/README.md` for the helper convention. Fallback, only
when a shell helper cannot run, compute it inline (base-10, so leading zeros are not
read as octal):

```bash
dir="resources/active-build-plans"; n=$(ls "$dir" 2>/dev/null | sed -n 's/.*_\([0-9][0-9]*\)\.md$/\1/p' | sort -n | tail -1); printf '%013d\n' $(( 10#${n:-0} + 1 ))
```

The final name is `<subject>_<that number>.md` in that same folder. The host's
plan-mode scratch file (named by the host, e.g. under `~/.claude/plans/`) is not an
Otto plan file; when a plan from that draft is persisted here, save it under this
convention. The meeting-plan `PLAN_<id>.md` form above keeps its own id (it
cross-links the brief and tasks) and is the one exception.

## Updating a plan in the current chat (`/otto-update-plan`)
`/otto-plan` and other planning passes draft a **Plan** in the chat. `/otto-update-plan`
revises the most recent one in that same thread. The text after the command is the
revision. Present the full revised plan. Do not write application code, run
migrations, or commit. Saving the plan for another session is still `/otto-save-plan`;
building it is still `/otto-build-plan`.

## Estimation
`/otto-estimate` reports collaboration time for a past or future task on one or more
apps in the project.

- **Future** — split the work into AI-agent hours, developer hours, and elapsed time
  working together. Inspect the apps the task would touch before numbering anything.
- **Past** — reconstruct hours for named tasks or a time period. Prefer measured
  `durationMinutes` in `<otto-root>/scope-tracker/scope-index.json`. Fill gaps from
  git history (the repository `git.mode` selects) and from agent transcripts when
  they exist. Label every figure measured or inferred.

The pass is read-only. `/otto-scope` still estimates a forward task list as
implementation ranges and reads the same index to calibrate.

## Design workflow (Figma)
Both directions use the same Design IR. The Figma link is the one saved on the
dashboard Figma tab (`<repo>/.otto/design-link.json`); a pasted URL overrides it.

1. **Import (main path).** `otto_set_design` → `otto_extract_design` (`full`, `structure`, or `guided`) → `otto_design_to_code`. Present the dry-run file plan. Write source only after approval.
2. **Export.** `otto_code_to_design` writes `UIDesign/exports-to-figma/`. The user pastes that JSON into the Import Otto Design plugin in Figma Desktop.

Mapper tiers:
- **Adapter** — otto-gmf client emits and parses React Native.
- **Profile** — Angular, and React webviews (including Tauri/Electron frontends). Tauri output stays in the webview `src/`. No Rust or native controls.
- **Unmapped** — extract still returns the tree. Flutter, .NET MAUI, and native mobile stay agent-authored.

## View and test handoff
Applies when a feature or bug fix is done and a developer can run it and see the result — `otto-fullstack`, `otto-design`, app-pointer commands, a finished Build Plan, a plain request, and any other turn where the agent treats the problem as solved. (Constraint #15.)

The response ends with exactly these two lines. Nothing follows the URL.

```
npx ng serve --build-target=agenda-app:build:staging
http://localhost:4200/fp27/welcome/5
```

1. **Command.** One fenced code block, one line, no `&&` or `;`. It starts the app in the environment that shows this change. If the default dev script points at a different API or build (for example production while the change is on staging data), use the target that loads the right environment. Read `package.json`, the framework config, and env file replacements, or `otto_describe_stack`.
2. **URL.** The next line is only the local URL. No "Preview" label, no "Then open", no markdown link. Deep-link to the route that shows the change. Ports: Angular `ng serve` 4200, Next.js 3000, Vite 5173, Strapi admin 1337/admin. Include a base path or locale when the app uses one.
3. **Do not open a browser** (no browser tools, no `open <url>`) to show the change. Only use a browser if the user explicitly asks.
4. Several apps changed: the closing pair is the app and route where the developer should look. Mention any other app above that pair.
5. Shared component, modal, or conditional state: the URL is the nearest route. Say how to reach the change above the closing pair.
6. Docs-only, constraint-only, and other edits with no runnable screen omit both lines.

## Elegant code feedback
Applies to `/otto` and to any other prompt that includes an example the user marks as elegant or non-elegant code. "Unelegant", "non-elegant", and "not elegant" are the non-elegant side. A "code smell" offered as a quality counterexample is the non-elegant side. Code that is only there to be changed is not an example.

1. Finish the prompt's own work first. Recording does not replace a feature, a fix, or a plan.
2. Follow `/otto-elegant`. Append the example to `root/knowledge/elegant-code.md`, and update every other place in the Otto root that defines Elegant code, Elegant solution, Unelegant suggestion, or Architectural elegance.
3. Leave project-local knowledge (`<repo>/.otto/knowledge/`, `otto.local/`) unchanged. Do not commit.

## Sloppy code feedback
Applies to `/otto` and to any other prompt that includes an example the user marks as sloppy, or as code that must not be committed. A true opposite of elegance is hard to define. Sloppy means the code must stay out of a commit, especially a commit to `master`, `main`, or `staging`, and most especially must not reach the remote of those branches. Hardcoded credentials, logging sensitive keys, tokens, or data, multi-level nested `if` statements, and a code smell offered on that commit bar are this side. A code smell offered only as a quality counterexample stays in Elegant code feedback. Code that is only there to be changed is not an example.

1. Finish the prompt's own work first. Recording does not replace a feature, a fix, or a plan.
2. Follow `/otto-sloppy`. Append the example to `root/knowledge/sloppy-code.md`, add the lesson to `root/rules/otto-no-sloppy-commit.mdc`, and update every other place in the Otto root that defines Sloppy code. Redact secret values to `<redacted>`.
3. Refresh the coding rule into the current project with `node tools/install-agent-git-guard.js <repo>` from the Otto root. Do not hand-edit the installed `.cursor/rules/` copy.
4. Leave project-local knowledge (`<repo>/.otto/knowledge/`, `otto.local/`) unchanged. Do not commit. Do not put the recorded code onto `master`, `main`, or `staging`.
