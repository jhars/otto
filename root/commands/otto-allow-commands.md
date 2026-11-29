---
description: {{DESCRIPTION}}
---

# otto-allow-commands

**Active stack:** {{STACK_SUMMARY}}
**Pattern:** {{PATTERN}} (resolved from otto.config.json)

Temporarily lift Otto's shell block for **named command classes** in this
project. The text after the command is the scope:

```text
/otto-allow-commands allow all commands to aws cli tools including amplify
```

That example grants `aws-cli` and `amplify-cli` only. It does not grant
Terraform, CDK, or git push. A chat message that says "deploy" or "push"
does not create a grant. This command does.

## What this command does
1. Map the scope onto the closed class list below. Drop a class the user did not name.
2. Write `<repo>/.otto/command-allow.json` by running `tools/command-allow.js`.
3. Tell the user which classes are live, when the grant expires, and that
   `/otto-end-allow-commands` removes it.

The shell hook then allows a blocked command only when **every** blocked
action in it belongs to a granted class. A mix such as `aws s3 cp … && git push`
stays denied unless both classes are granted. Read-only AWS, `terraform plan`,
and local git stay allowed with no grant.

This command **only writes the grant**. Do not run a newly allowed command in
the same turn unless the user's message also asks for that specific command.

## Classes
Match the scope in lowercase. A phrase maps to one class. "All commands to"
a named tool means every invocation of that tool, including mutations. It does
not mean every blocked class.

| Phrases in the scope | Class |
| --- | --- |
| aws cli, aws cli tools, aws command line, aws commands | `aws-cli` |
| amplify, amplify cli, ampx | `amplify-cli` |
| cdk | `cdk` |
| sam | `sam` |
| serverless, sls | `serverless` |
| eksctl | `eksctl` |
| pulumi | `pulumi` |
| terraform, tofu, opentofu, terragrunt | `terraform` |
| git push, git publish, remote publish, github, gitlab, bitbucket | `git-publish` |

`aws-cli` is the `aws` binary, including `aws amplify …`. `amplify-cli` is the
`amplify` and `ampx` binaries (including `npx`). Naming amplify grants
`amplify-cli`. Naming both AWS CLI and Amplify grants both classes.

If the scope is empty, or it says "all" / "everything" / "any command" without
naming a tool, stop and ask which classes to grant. List the classes. Do not
write a file.

Duration: default **4 hours**. "for N hours" or "for N minutes" overrides that.
Minimum 15 minutes (`0.25` hours). Maximum **12 hours**. If they ask for longer,
use 12 and say so. A new grant **replaces** the previous one; it does not merge.

## How to run
1. Resolve the project root: the directory of `otto.config.json` for this
   workspace. If there is no `otto.config.json`, stop. This command does not
   apply outside an Otto project.
2. Resolve the framework root: `otto.config.json` → `ottoHome`, else
   `OTTO_HOME`, else the directory that contains `tools/command-allow.js`.
3. Map the scope to classes. If a word looks like a tool and is not in the
   table, stop and ask. Do not invent a class.
4. If `.gitignore` in the project root does not mention
   `.otto/command-allow.json`, add that single line.
5. Run the tool. Repeat `--class` once per class. One command:

```bash
node <ottoHome>/tools/command-allow.js grant --repo <project-root> --class aws-cli --class amplify-cli --scope "<scope text>" --hours 4
```

6. Read the JSON on stdout. Report the classes, the expiry time, and the
   scope text. Tell the user `/otto-end-allow-commands` deletes the grant,
   and that an expired grant blocks those commands again.
7. Do not edit `.cursor/hooks.json`, the hook script, or the grant file by
   hand. Do not set `failClosed` to false. Do not wrap a denied command to
   slip past the hook.

## While a grant is active
On later turns, the agent may run a shell command whose blocked actions are
all in the grant. Say the command in the reply when you run it. Commands
outside the grant stay blocked: print them for the user (one command per
code block, `OTTO_CONSTRAINTS.md` #11) and do not run them. Do not widen the
grant from a later "also deploy" message. That needs another
`/otto-allow-commands` with the full class list.

## MCP tools this command drives
{{TOOLS_LIST}}

## Context loaded for this command
{{DOCS_LIST}}

## Constraints
Apply `root/docs/OTTO_CONSTRAINTS.md`. #16, #17, and #18 stay in force for
every class not listed in the grant. #19 is this command. Never auto-commit.
The grant file stays untracked.
