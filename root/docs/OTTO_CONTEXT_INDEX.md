# Otto Context Index

Maps otto commands to the documentation that should load when they run, so every
change passes through the filter of accumulated knowledge. The resolver merges these
**root (agnostic) docs** with the **active pattern's docs** to build each command's context.

## How it works
1. A user runs `otto-<command>`.
2. The pattern-aware hook reads `otto.config.json -> activePattern`.
3. It loads this index, pulls the command's CRITICAL then HIGH root docs, and layers the
   matching pattern docs (from `patterns/<activePattern>/docs`).
4. Role-aware commands also load `OTTO_FOLDER_TAXONOMY.md` and the active adapter's
   `describe()` (via `otto_describe_stack`) so the agent knows the concrete stack.

## Root docs inventory
- `OTTO_ENGINE_AND_ADAPTERS.md` — the MCP engine, IR, and adapter contract. (tooling, fullstack, server/client/webApp create)
- `OTTO_FOLDER_TAXONOMY.md` — role slots and placement rules. (all role-aware commands)
- `OTTO_WORKFLOWS.md` — feature/update/debug/preflight workflows. (plan, fullstack, server-new, debug)
- `OTTO_CONSTRAINTS.md` — always-apply guardrails, incl. #15 a finished feature or bug fix ends with the environment-specific run command and then the view URL (never open a browser), #16 agents never push a repository to a remote, #17 agents never update an AWS service, #18 agents never `terraform apply` or `terraform destroy` (print the terminal command), and #19 a temporary command grant (`/otto-allow-commands`, `/otto-end-allow-commands`) is the only way those three are lifted. (all commands; critical for migrate/devOps/git)
- `OTTO_VOCABULARY.md` — shared quality terminology. (all commands)
- `OTTO_CODE_PATTERN_PROTOCOL.md` — authoring adapters/patterns. (tooling, sync)
- `OTTO_STACK_DETECTION.md` — auto-detect signatures, morphable stack codes, config merge. (detect, context, install)
- `OTTO_HOSTING_INFRASTRUCTURE_GUIDE.md` — account-agnostic AWS hosting blueprint (default: no-ALB + managed RDS + Graviton) with cheaper/costlier alternatives. (infrastructure, devOps, detect)
- `OTTO_EXTERNAL_BUILD_ENVIRONMENTS.md` — accessing/understanding apps that build outside the host (VM/remote/container): the Full-Disk-Access host read, the observe-only shared-folder stack manifest (no SSH), and the manifest -> knowledge-catalog pipeline. (detect, context, tooling)
- `OTTO_GIT_MODES.md` — universal / per-app / linked version control. (git status, git commit, git push, git general)
- `OTTO_GIT_PUSH_PREFLIGHT.md` — `otto git-push-preflight` / deploy-branch checklist before `/otto-git-push`.
- `OTTO_MEETINGS.md` — whole-desktop meeting capture, the raw-media cap, and how a stopped session becomes a brief and tasks. (meeting-notes, meeting-brief, meeting-tasks)
- `OTTO_OTTOLINE_ARCHITECTURE.md` — OttoLine design spec: headless JS core, compartmentalized per-app sessions, the standardized OttoLine JSON protocol (JSON-RPC 2.0 over NDJSON), and the OS/location-agnostic LLM runtime model. (reference; not command-loaded)
- `OTTO_OTTOLINE_NATIVE_UI.md` — OttoLine native frontend definition: exactly what a native (Swift/macOS-first) client must implement to render a dynamic UI consistent with OttoLine, incl. required surfaces, keybindings, data models, and a parity checklist. (reference; not command-loaded)
- `OTTO_COMMAND_REGISTRY.json` — the command source of truth (drives resolution).
- `OTTO_CLAUDE_AGENT.md` — how the VS Code Claude Code agent gets the same slash commands as Cline and Continue (`tools/claude-agent.js`, `.claude/skills/`). (framework, tooling, sync)

## Command -> docs
See `OTTO_COMMAND_REGISTRY.json` (`commands[].docs.critical` / `.high`) for the
authoritative per-command mapping. The registry is the single source of truth; this
file is the human-readable companion.

## Otto framework (`/otto-framework`) and tooling
- **`/otto-framework`** — orient to the Otto install (`OTTO_HOME`): `root/docs/`, `root/knowledge/`,
  `root/commands/`, registry, `patterns/`, and install/sync into application projects.
  Loads `OTTO_FOLDER_TAXONOMY.md`, `OTTO_VOCABULARY.md`, and `OTTO_CONTEXT_INDEX.md`
  (critical). Read-only unless the prompt requests changes.
- **`/otto-root`** — the prompt refers to the **Otto root** repository: the project
  folder of the toolkit checkout today, and later the remote application projects
  download `/otto-framework` commands and docs from. Loads `OTTO_FOLDER_TAXONOMY.md`,
  `OTTO_VOCABULARY.md`, and this index (critical) plus `OTTO_CONSTRAINTS.md` and
  `OTTO_CLI.md` (high). Runs `otto_describe_stack`. Read-only; the agent never
  clones, fetches, or pushes. `toolkit: true`. Distinct from `/otto-framework`
  (the install tree inside that repository).
- **`/otto-command`** — the prompt refers to the hand-authored command files in
  `root/commands/` of that install. Loads this index, `OTTO_VOCABULARY.md`, and
  `OTTO_FOLDER_TAXONOMY.md` (critical) plus `OTTO_CONSTRAINTS.md` and `OTTO_CLI.md`
  (high). Runs `otto_describe_stack`. Read-only unless the prompt asks for a change
  (`/otto-tooling`). `toolkit: true`. Distinct from `/otto-framework` (the whole
  install) and from `/otto-search-for-tool` (an operation with no command name).
- **`/otto-elegant`** — the prompt is an example of **Elegant code** (elegant or
  non-elegant). Loads `OTTO_VOCABULARY.md` and this index (critical) plus
  `OTTO_CONSTRAINTS.md` and `OTTO_WORKFLOWS.md` (high). Runs `otto_describe_stack`
  when it names the stack the example came from. Writes the example to
  `root/knowledge/elegant-code.md` and to every other Otto-root definition of
  that term. `toolkit: true`. `/otto` finishes the prompt's own work, then
  records any such example the same way. Distinct from `/otto-define` (glossary
  lookup) and from `/otto-local-kb` (this project only).
- **`/otto-sloppy`** — the prompt is an example of **Sloppy code**: code that
  must not be committed, especially to `master`, `main`, or `staging`, and
  most especially not to the remote of those branches. Loads `OTTO_VOCABULARY.md`
  and this index (critical) plus `OTTO_CONSTRAINTS.md` and `OTTO_WORKFLOWS.md`
  (high). Runs `otto_describe_stack` when it names the stack the example came
  from. Writes the example to `root/knowledge/sloppy-code.md`, adds the lesson
  to `root/rules/otto-no-sloppy-commit.mdc`, and updates every other Otto-root
  definition of that term. `toolkit: true`. `/otto` finishes the prompt's own
  work, then records any such example the same way. Distinct from
  `/otto-elegant` (the quality of a solution) and from `/otto-local-kb` (this
  project only).
- **`/otto-tooling`** — evolve that framework: KB, docs, engine/adapters, and how commands
  map to loaded context; auto-persists to the install root. Loads engine + pattern protocol
  + this index + vocabulary (critical).
- **`/otto-new-command`** — add one universal command: prompt `<slug>, <description>`;
  registry + optional `root/commands/` override + resolve/install.
- **`/otto-allow-commands`** — temporarily let the agent run named shell commands
  that #16–#18 block. The prompt is the scope (`allow all commands to aws cli tools
  including amplify` grants `aws-cli` and `amplify-cli` only). Writes
  `.otto/command-allow.json` until `/otto-end-allow-commands` or expiry (default
  4 hours, maximum 12). Does not run those commands by itself.
- **`/otto-end-allow-commands`** — delete this project's command grant so #16–#18
  apply in full again.
- **`/otto-search-for-tool`** — the Developer describes an operation and does not name
  a command. Search the framework command library and knowledge base. Read-only.
- **`/ottoline`** — refer to the standalone OttoLine application (the unified agent console
  that runs alongside this project; lives in the Otto install under `tools/ottoline`, with an
  Electron desktop shell for free Cmd / Cmd+Shift shortcuts). Terminal onboarding is
  `tools/ottoline/GETTING_STARTED.md` (`:connect`, then `npm run app:dev`). Orient + build/run (`otto
  ottoline`); loads `OTTO_OTTOLINE_ARCHITECTURE.md` (critical) plus `OTTO_OTTOLINE_NATIVE_UI.md`,
  `OTTO_CLI.md`, and this index (high). Read-only unless the prompt asks to change OttoLine,
  which is framework/tool work (`/otto-tooling`).
- **`/otto-tube`** — the prompt refers to an Ottoline **tube**: a saved OttoLine session connected
  to an Otto-framework Cursor project, the channel used to communicate with that Cursor codebase.
  Loads `OTTO_OTTOLINE_ARCHITECTURE.md` and `OTTO_VOCABULARY.md` (critical) plus this index and
  `OTTO_FOLDER_TAXONOMY.md` (high). Runs `otto_describe_stack`. Read-only unless the prompt asks
  for a change.

## Otto project (`/otto-project`)
- **`/otto-project`** — reference command for the suite of connected applications in
  `client/`, `server/`, and `webApps/` at the root of the Otto-based project open in
  this chat (Cursor, VS Code, or Zed). That root already has `otto init` or an
  equivalent setup. Loads `OTTO_FOLDER_TAXONOMY.md`, `OTTO_VOCABULARY.md`, and this
  index (critical) plus `OTTO_CLI.md` and `OTTO_ENGINE_AND_ADAPTERS.md` (high). Runs
  `otto_describe_stack`. Read-only unless the prompt asks for a change in the project.
  It is distinct from the framework install (`/otto-framework`). `toolkit: true`
  installs it in the toolkit repository's command window and in application projects.

## Local knowledge folders (`otto.local`)
`/otto.local` records project-specific information, commands, docs, and knowledge base
material that stays in the project repo and is never promoted to the otto root.

- **Project level:** `<repo>/otto.local/` — relevant across the otto project.
- **App type:** `<repo>/server/otto.local.server/`, `<repo>/client/otto.local.client/`,
  `<repo>/webApps/otto.local.webApp/` — the same kinds of material, local to that
  project and that app type. A legacy `<role>/otto.local/` folder is renamed to the
  app-type name on init/sync.

See `OTTO_FOLDER_TAXONOMY.md`. The command loads that doc and `OTTO_CONTEXT_INDEX.md`
(critical) plus `OTTO_ENGINE_AND_ADAPTERS.md` and `OTTO_VOCABULARY.md` (high), and runs
`otto_describe_stack` so `localKnowledge.dirs` picks the target folder.

## Stack reference commands (Strapi)

Installed only when a **server** app depends on an `@strapi/*` package. A Strapi app belongs in `server/`. The generated copies live in `server/otto.local.server/commands/` and are also slash commands. They are not a universal install. Source of truth is `root/commands/`. `otto_describe_stack` lists them on `stackReferences`.

- **`/otto-strapi-collection`** — Strapi's name for a table (a collection / collection type). The prompt refers to that table in the server app. Loads `OTTO_VOCABULARY.md` and `OTTO_STACK_DETECTION.md` (critical) plus `OTTO_FOLDER_TAXONOMY.md` (high). Runs `otto_describe_stack`.
- **`/otto-strapi-entry`** — Strapi's name for one record in a collection. The prompt refers to that record. Same install rule, same docs, same tool.

`config/database.js` or `src/api` alone is not the Strapi platform. A Strapi-only file counts only when `package.json` cannot be read.

## Local knowledge base
`/otto-local-kb` is the project-local counterpart to `/otto-KB`. Where `/otto-KB` edits the
universal otto knowledge base in the otto root, `/otto-local-kb` records application-specific
context — especially how the app interrelates with the auto MCP infrastructure — into a
per-repo `<repo>/.otto/knowledge/` folder that stays with the app and is never promoted
upstream. Project-level and app-type docs that are not engine/MCP state belong in
`otto.local/` via `/otto.local`, not here. It loads `OTTO_CONTEXT_INDEX.md` + `OTTO_VOCABULARY.md` (critical) and
`OTTO_ENGINE_AND_ADAPTERS.md` + `OTTO_FOLDER_TAXONOMY.md` (high), and runs
`otto_describe_stack` to ground records in the live stack/adapter.

## Local commands
`/otto-local-tool` is the project-local counterpart to `/otto-tooling`. Where
`/otto-tooling` authors universal commands in the otto root (registry +
`root/commands/`), `/otto-local-tool` adds a command that applies only to the current
Otto-based project: source of truth `<repo>/.otto/commands/`, install copy in
`.cursor/commands/`. Those files are **never** synced or promoted to the otto root.
`/otto-sync` (via `tools/resolve-commands.js`) overlays them after writing the
universal set, installs matching Cline links, Continue.dev prompts under
`.continue/prompts/`, and Claude Code skills under `.claude/skills/` that point
at `.cursor/commands/`, and skips a local name that collides with the registry.
Point the VS Code Claude Code agent at `tools/claude-agent.js`
(`OTTO_CLAUDE_AGENT.md`). A prompt may
refer to an Ottoline **tube** (`/otto-tube`); the local command points at that
universal command and must not author a second command named `otto-tube`. It loads
`OTTO_CONTEXT_INDEX.md` + `OTTO_CONSTRAINTS.md` (critical) and
`OTTO_CODE_PATTERN_PROTOCOL.md` + `OTTO_VOCABULARY.md` (high).

## Otto admin folder (`otto.admin`)
The Otto toolkit repository (the repo that contains `root/`) is the framework
install, not an Otto application project. Its Cursor slash commands are the
toolkit set only: registry commands with `toolkit: true`, plus the
administrative commands in `otto.admin/`. Application commands and pattern
commands such as `/otto-ios` are not installed in that window. `/otto-project`,
`/otto-command`, `/otto-root`, `/otto-elegant`, and `/otto-sloppy` are `toolkit: true`, so those references are installed there. The admin
files are not extra registry entries and are not installed into application
projects.

- `/otto-tooling` — prompt is a command or development tool to add under `root/`,
  the same outcome as `/otto-tooling` in an external Otto project.
- `/otto-local-tool` — prompt is a command to add under `otto.admin/commands/`.
- `/otto-local-kb` — prompt is a doc or a development-concept explanation to add
  under `otto.admin/docs/` or `otto.admin/knowledge/`.

In an application project those three slash commands keep their universal
behavior (`root/` for tooling, `<repo>/.otto/commands/` for local tools,
`<repo>/.otto/knowledge/` for the local knowledge base). See
`OTTO_FOLDER_TAXONOMY.md`.

## Application pointer commands
Each app folder in `server/`, `client/`, and `webApps/` also gets a generated
`/<folder-name>` command (see `OTTO_FOLDER_TAXONOMY.md`). Those files are
produced by `root/engine/src/config/appCommands.js` during detect/write, link,
init, and command resolve — not authored into the universal registry.

## User types (`/otto-user-type`)
A **user type** (system-user type) is a kind of person who uses one or more
applications in an Otto project's suite. The profile is
`otto.local/information/user-types/<CallName>.md`.

- **Reference** (no `define`, `update`, or `remove`): read that profile and use
  it as the lens for the prompt. With no call name, list every user type.
- **`define` / `update` / `remove`** is the word immediately before
  `/otto-user-type`, or the first word after it. Those verbs write the profile.
- The **call name** is a practical given name (`David`, `Adam`, `Fred`).
  Defining a profile installs `/otto-usertype-<CallName> (<Kind>)` — for
  example `/otto-usertype-David (Developer)` and
  `/otto-usertype-Adam (admin user)`. Cursor, Continue, and the VS Code Claude
  Code agent invoke `/otto-usertype-<CallName>`. VS Code Cline invokes
  `/otto-usertype-<CallName>.md`. The file is
  `.cursor/commands/otto-usertype-<CallName>.md`, generated by
  `root/engine/src/config/userTypeCommands.js`. The profile is the source of truth.

The command loads `OTTO_VOCABULARY.md`, `OTTO_FOLDER_TAXONOMY.md`, and this
index (critical) and `OTTO_CONSTRAINTS.md` (high), and runs
`otto_describe_stack` (`userTypes[]`). It does not create login accounts
(`/otto-user-condition` does that). Profiles and generated commands stay in
the project and are not registry entries.

## Plans in the current chat
`/otto-plan` drafts a structured **Plan** and does not execute it. `/otto-update-plan`
revises the most recent Plan already drafted in this chat thread. The prompt is the
revision. It loads the same docs as `/otto-plan`: `OTTO_WORKFLOWS.md`,
`OTTO_FOLDER_TAXONOMY.md`, and `OTTO_CONSTRAINTS.md` (critical) plus
`OTTO_ENGINE_AND_ADAPTERS.md` and `OTTO_VOCABULARY.md` (high). It does not call MCP
tools unless the revision changes which apps or role slots the plan touches, in
which case it runs `otto_describe_stack`. It does not save the plan
(`/otto-save-plan`) or build it (`/otto-build-plan`).

## Estimation
`/otto-estimate` estimates AI-agent and developer collaboration time for a past or
future task on one or more apps in the project, including hours already worked on
previous tasks or over a time period. It loads `OTTO_WORKFLOWS.md` +
`OTTO_FOLDER_TAXONOMY.md` (critical) and `OTTO_ENGINE_AND_ADAPTERS.md`,
`OTTO_CONTEXT_INDEX.md`, and `OTTO_GIT_MODES.md` (high), and runs
`otto_describe_stack`. Measured durations live in
`<otto-root>/scope-tracker/scope-index.json` (also read by `/otto-scope`).

## Meeting notes
`/otto-meeting-notes` records every display, the system audio mix, and the microphone
for the Otto project that contains `otto.config.json`. It does not ask which meeting
app is open. A live capture stops itself after 10 minutes with no meeting on screen
and no computer activity (`meetings.idleMinutes` in `otto.config.json`, `0` disables
it). The brief uses the meeting window in `meeting-window.md`, not the idle tail.
`stop` (and `ingest` of a video file) writes a brief and agent-ready
tasks in the same turn. `/otto-meeting-brief` and `/otto-meeting-tasks` only rewrite
those documents for a session that already exists. All three load `OTTO_MEETINGS.md`,
`OTTO_WORKFLOWS.md`, and `OTTO_FOLDER_TAXONOMY.md` (critical) and run
`otto_describe_stack` when they write the plan. Raw media is `<repo>/.otto/meetings/`
(gitignored, oldest raw discarded first under the cap). Published brief, tasks, and
plan files for every Otto project live in `<repo>/otto.local/information/meetings/`.

## Infrastructure
`/otto-infrastructure` takes a prompt about network and server infrastructure
(hosting, VPC, compute, DNS, TLS, managed data). It reads the `devops`
definition from `otto detect` and the `infrastructure` choice from `otto init`.
Repetitive infrastructure jobs attach as processes inside that command, not as
new slash commands. It loads `OTTO_HOSTING_INFRASTRUCTURE_GUIDE.md`,
`OTTO_CONSTRAINTS.md`, and `OTTO_FOLDER_TAXONOMY.md` (critical) and
`OTTO_STACK_DETECTION.md` + `OTTO_VOCABULARY.md` (high), and runs
`otto_describe_stack`. `/otto-devOps` remains the deploy command.

## Search for a tool
`/otto-search-for-tool` takes the rest of the prompt as a short description of an
operation. The person asking does not know which `/otto-*` command to run. The
answer is for the user type whose kind is **Developer**
(`/otto-usertype-<CallName> (Developer)`) when that profile exists in this project. The agent searches the
Otto framework — `OTTO_COMMAND_REGISTRY.json`, `root/commands/`,
`patterns/*/commands/`, `root/docs/`, and `root/knowledge/` — and reports one of
three outcomes: a matching command, reference, concept, process, skill, or
workflow; a combination of existing tools that can create the missing context;
or no results, recommending `/otto-tooling`, `/otto-local-tool`, or
`/otto-local-kb`. Project-local hits are labeled as this project, not as the
framework. It loads this index, `OTTO_VOCABULARY.md`, and
`OTTO_FOLDER_TAXONOMY.md` (critical) and `OTTO_CONSTRAINTS.md` +
`OTTO_WORKFLOWS.md` (high), and runs `otto_describe_stack`. It does not add the
missing command.

## Source of truth
`/otto-SoT` is the authoritative location of the data named in the prompt: the store,
file, schema, or system that caches, exports, generated files, fixtures, and UI state
are derived from. The agent reads or changes that location only. It loads
`OTTO_VOCABULARY.md`, `OTTO_FOLDER_TAXONOMY.md`, and `OTTO_CONSTRAINTS.md` (critical)
and this index plus `OTTO_ENGINE_AND_ADAPTERS.md` (high), and runs
`otto_describe_stack`. It is not glossary lookup (`/otto-define`) and not the
framework install (`/otto-framework`).

## Dev menu
`/otto-devMenu` adds or updates a visible panel on one page of an Otto application
(client, webApp, or any other role that renders a page). The panel usually applies
predefined form-field values, and it can also change a localized or site-wide
setting. The panel and every control it contains exist only while that app is
running in the local development environment. They must not render or run in
production, staging, preview, or any other deployed environment, and a prompt
cannot widen that gate. It loads `OTTO_FOLDER_TAXONOMY.md`, `OTTO_CONSTRAINTS.md`,
and `OTTO_WORKFLOWS.md` (critical) and `OTTO_ENGINE_AND_ADAPTERS.md` +
`OTTO_VOCABULARY.md` (high), and runs `otto_describe_stack`. It is not
`/otto-test-data-local` (test data and pre-fills without requiring a panel).

## Browser view
`/otto-browser-view` is a read-only snapshot of an Otto app open in the IDE browser
while it is being developed. The agent uses that browser's developer tools (page
structure, screenshot, console, and network) and reports the URL, whether the
instance is local, staging, or production, which app and role slot it is, and the
visual and data state on screen. It loads `OTTO_CONTEXT_INDEX.md` +
`OTTO_FOLDER_TAXONOMY.md` (critical) and `OTTO_CONSTRAINTS.md` + `OTTO_DASHBOARD.md`
(high), and runs `otto_describe_stack`. The URL is classified against each app's
`status.local` and `status.remote` in `otto.config.json`.

## Agent action guards
Every Otto project installs always-on copies of constraints #16, #17, #18, and #20 so they
hold in every agent mode, not only inside an `/otto-*` command:

- `.cursor/rules/otto-no-remote-git-push.mdc` — the agent prints a git push or remote
  deploy command and does not run it.
- `.cursor/rules/otto-no-aws-service-update.mdc` — the agent prints an AWS change and
  does not run it. Read-only AWS calls stay allowed.
- `.cursor/rules/otto-no-terraform-aws-update.mdc` — the agent prints `terraform apply`
  or `terraform destroy` (and the OpenTofu / Terragrunt equivalents) and does not run
  them. `terraform plan` stays allowed.
- `.cursor/rules/otto-no-sloppy-commit.mdc` — sloppy code stays out of commits,
  especially commits to `master`, `main`, and `staging`, and most especially
  out of the remote of those branches (constraint #20). This is a coding rule.
  The shell hook does not judge the contents of a commit.
- `.cursor/hooks.json` — one Cursor `beforeShellExecution` hook. It runs
  `root/hooks/block-remote-git-publish.js` and denies those commands, including when
  they sit inside a package script.

An explicit request to push, deploy, update AWS, or apply Terraform does not authorize
the agent to execute the command. The only exception is a command grant (#19):
`/otto-allow-commands` writes `.otto/command-allow.json`, and the hook allows a
blocked command only when every blocked action in it is a class named there and
the file has not expired. `/otto-end-allow-commands` deletes the file. `aws-cli`
does not cover Amplify, CDK, SAM, Serverless, eksctl, Pulumi, Terraform, or git
publish. `otto init` and `tools/resolve-commands.js` (via
`/otto-sync` and `otto install`) refresh the rules and the hook from
`tools/install-agent-git-guard.js`. A legacy `command-submit` hooks file is moved to
`.cursor/otto-context-hooks.json` first. Slash-command context still comes from the
resolved command files.

## Pattern docs
Each pattern contributes its own docs, loaded after the root docs for the same command:
- otto-gmf (flagship example): `patterns/otto-gmf/docs/*` (e.g. GMF_FULLSTACK_WORKFLOW.md, DATABASE_ADAPTERS.md, GMF_WEBAPP_ARCHITECTURE.md).

## Maintenance
Update this index and `OTTO_COMMAND_REGISTRY.json` together when adding commands, docs,
or patterns. Pattern-specific docs are registered in the pattern, not here.
