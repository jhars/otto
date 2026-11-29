---
description: {{DESCRIPTION}}
---

# otto-user-type

**Active stack:** {{STACK_SUMMARY}}
**Pattern:** {{PATTERN}} (resolved from otto.config.json)

A **user type** (system-user type) is a kind of person who uses one or more
applications in this Otto project's suite — an admin user, a fantasy user, a
partner user. It is a **profile the agent can refer to**. It is not a login
account (`/otto-user-condition` creates those) and not an application folder
(`/admin` is an application pointer).

The profile's practical **call name** becomes a slash command, the same way an
application folder becomes `/<folder-name>`. The command **always** uses the
prefix `otto-usertype-`, and the written name adds the generic type in
parentheses:

- `/otto-usertype-David (Developer)`
- `/otto-usertype-Adam (admin user)`
- `/otto-usertype-Fred (fantasy user)`
- `/otto-usertype-Perry (partner user)`

Those names are examples of the pattern. Do not create them unless the prompt
asks for those call names.

## Verbs
The words **define**, **update**, and **remove** change the profile. They are
recognized when they are the word immediately before `/otto-user-type`, or the
first word of the prompt after the command:

- `define /otto-user-type Adam, admin user of the admin app who manages the league`
- `/otto-user-type update Adam — also uses the partner portal`
- `remove /otto-user-type Perry`

Any other use is a **reference**. Read the profile and use it as the lens for
the rest of the prompt. Do not write.

- `/otto-user-type Adam` — reference Adam
- `/otto-usertype-Adam` — the generated command; same reference (do not define, update, or remove from `/otto-usertype-Adam`). The written form is `/otto-usertype-Adam (admin user)`.
- `/otto-user-type` — list every user type in this project (command, call name, kind, applications)

## Where the profile lives
Source of truth, one file per call name:

```text
otto.local/information/user-types/<CallName>.md
```

That folder is project-local. Never copy a profile, or the generated
`/otto-usertype-<CallName>` command, to the otto root registry or `root/commands/`.

The generated command (`.cursor/commands/otto-usertype-<CallName>.md`, the VS Code Cline
workflow, and the Continue prompt) is regenerated from the profile. Do not
hand-edit it.

## Define
Require all of these. If any are missing, ask. Never invent a call name, a
kind, or permissions.

- **Call name** — one practical given name: a letter, then letters or digits.
  No spaces or hyphens (`MaryAnn`, not `Mary Ann` or `Mary-Ann`). Capitalization
  is kept. The slash command is always `/otto-usertype-<CallName> (<Kind>)`
  (`David` + kind `Developer` → `/otto-usertype-David (Developer)`). Do not put
  the prefix or the parentheses in the call name; the generator adds them.
- **Kind** — a short label, such as `admin user`.
- **Applications** — which apps in this suite they use. Call
  `otto_describe_stack` first. If the project has applications and the prompt
  names none, ask. Pass an empty list only when the user says the type is not
  tied to an app yet.
- **Profile** — what they are here to do, what they can see, and any standing
  context. Do not store passwords, tokens, or private personal data. The call
  name is a label for the role, not an identity record.

Then run this from the framework root (`ottoHome` in `otto.config.json`). One
command. It writes the profile and re-resolves slash commands for Cursor,
VS Code Cline, Continue.dev, and the VS Code Claude Code agent:

```bash
node <ottoHome>/tools/user-type.js --repo <repo> --mode define <<'EOF'
{"callName":"Adam","kind":"admin user","apps":["admin"],"profile":"Manages the league from the admin webApp."}
EOF
```

Replace the JSON with the values from the prompt. If the script prints
`"ok": false`, stop and report `reason`. Do not leave a profile whose
prefixed command collided with an existing command — the script refuses
`otto-usertype-<CallName>` when that command already exists.

After `"ok": true`, confirm these files exist:

- `.cursor/commands/otto-usertype-<CallName>.md`
- `.clinerules/workflows/otto-usertype-<CallName>.md`
- `.claude/skills/otto-usertype-<CallName>/SKILL.md`

Tell the user how to invoke it. Always include the generic type in parentheses
when you write the name:

- Cursor, Continue, and Claude Code: `/otto-usertype-<CallName>`
- Written form: `/otto-usertype-<CallName> (<Kind>)`
- VS Code Cline: `/otto-usertype-<CallName>.md`

A capital call name does not get a Cline skill (skill names are lowercase, so
`otto-usertype-David` is skipped). The workflow file is the VS Code command.
Do not lowercase the call name to force a skill.

## Update
Read the current profile first. Merge only what the prompt changes, and send
the full resulting kind, applications, and profile. The call name stays. To
rename, `remove` the old name and `define` the new one.

```bash
node <ottoHome>/tools/user-type.js --repo <repo> --mode update <<'EOF'
{"callName":"Adam","kind":"admin user","apps":["admin","partner"],"profile":"Manages the league and reviews partner reports."}
EOF
```

If no user type has that call name, stop and say to use `define`.

## Remove
```bash
node <ottoHome>/tools/user-type.js --repo <repo> --mode remove --call-name Adam
```

Confirm the profile file and `.cursor/commands/otto-usertype-<CallName>.md` are gone, and
say that `/otto-usertype-<CallName> (<Kind>)` is no longer a command. If the name does not exist,
say so and do not delete anything else.

## Reference
1. Call `otto_describe_stack` and read `userTypes[]`, or read
   `otto.local/information/user-types/<CallName>.md`.
2. With a call name: answer or do the rest of the prompt as that user type.
   Stay inside the applications and permissions the profile names. Do not
   invent either.
3. With no call name: list call name, kind, and applications. Stop unless the
   prompt asks a question the list answers.
4. Do not run `tools/user-type.js` in `define`, `update`, or `remove` mode.

## MCP tools this command drives
{{TOOLS_LIST}}

## Context loaded for this command
{{DOCS_LIST}}

## Constraints
Always apply `root/docs/OTTO_CONSTRAINTS.md` (never auto-commit, never
auto-migrate, never edit generated files, respect role isolation, split shell
previews into one copy-pasteable command per block). User-type profiles and
their `/otto-usertype-<CallName> (<Kind>)` commands stay in this project. Creating a real account
that matches a profile is `/otto-user-condition`, not this command.
