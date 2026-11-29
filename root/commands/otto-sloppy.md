---
description: {{DESCRIPTION}}
---

# otto-sloppy

**Active stack:** {{STACK_SUMMARY}}
**Pattern:** {{PATTERN}} (resolved from otto.config.json)

`/otto-sloppy` is a **reference command**. It names **Sloppy code**: the
commit-bar counterpart of Elegant code. A true opposite of elegance is hard
to define. Sloppy means this code must not be included in a commit, especially
a commit to `master`, `main`, or `staging`, and most especially must not reach
the remote of those branches.

The prompt after `/otto-sloppy` is that example.

The same capture runs at the end of `/otto`. Finish whatever that prompt asked
for, then record the example. Recording does not replace the requested work.
The record is how Otto improves: each example updates the knowledge base, the
coding rule, and the docs that define Sloppy code.

## What Sloppy code is
Judge the example with the vocabulary term in `root/docs/OTTO_VOCABULARY.md`.

Sloppy code includes:

- hardcoded credentials, keys, tokens, or other secrets in source
- logging or printing sensitive keys, tokens, or data
- multi-level nested `if` statements (three or more levels)
- other code smells the user marks as unfit to commit

"Sloppy", "do not commit this", and a code smell offered on that commit bar
are this term. A code smell offered only as a quality counterexample is
Elegant code (`/otto-elegant`), recorded as non-elegant. Code that is only
the material to change, with no judgment that it must stay out of a commit,
is not an example.

`toolkit: true`, so this reference is installed in the toolkit window and in
application projects. The canonical log is `root/knowledge/sloppy-code.md`
in the Otto root. That file is the `/otto-KB` page for this term. The coding
rule is `root/rules/otto-no-sloppy-commit.mdc`, installed as
`.cursor/rules/otto-no-sloppy-commit.mdc`.

## What the prompt means
The rest of the prompt is feedback for the Otto framework: an example of
sloppy code. It may be a snippet, a diff, a file path plus the relevant
lines, or a description of a specific case. When both the sloppy code and
the replacement are present, they are one record. Store the sloppy side.

When the prompt is only `/otto-sloppy`, report the definition, the absolute
path of the log, how many examples are in it, and the absolute path of the
coding rule. Do not invent an example.

When `/otto` (or another command that points here) already completed a task,
do not repeat that task. Record the example and say where it was written.

## How to run
1. Resolve the **Otto root**. Walk up from the workspace for a directory that
   contains `root/engine` and `root/docs/OTTO_COMMAND_REGISTRY.json`. If that
   walk fails, use `otto.config.json` → `ottoHome` when that path contains
   those markers, else `OTTO_HOME` when it contains them. If none match, say
   the Otto root checkout is not on this machine and stop. Do not clone.
2. Call `otto_describe_stack` when the tool is available, and use it for the
   stack the example came from. If the tool is unavailable, read
   `otto.config.json` `detected.roles` and note that. The stack may be
   `agnostic` when the example is not about one tech.
3. If the prompt has no example, report and stop, as above.
4. Read `root/knowledge/sloppy-code.md`. If the same code and the same
   verdict are already there, do not append. Compare after redaction. Report
   the existing record id.
5. Append one record under `## Examples`. Use the `Next record id` line
   (`S-001`, then `S-002`, …). If that line is missing, use one more than the
   highest id in the file. Then advance the line. The record has:
   - **Verdict:** `sloppy`
   - **Recorded:** the date
   - **Stack:** from step 2
   - **Source:** the project name when this workspace is an application project
   - **Kind:** `credential`, `secret-log`, `nested-if`, `code-smell`, or `other`
   - **Why:** one or two sentences on why this must stay out of a commit, especially `master`, `main`, or `staging`, and most especially their remotes
   - **Lesson:** one sentence a later agent can apply
   - the code, or the user's description when they gave no code
   Replace any credential, token, key, or other secret value with `<redacted>`
   before writing. The log must not become a copy of the secret.
6. Search the Otto root for `Sloppy code`. Update each place that defines the
   term, using the write rules in `sloppy-code.md`. Known sites include
   `root/docs/OTTO_VOCABULARY.md`,
   `root/rules/otto-no-sloppy-commit.mdc`,
   `root/docs/OTTO_CONSTRAINTS.md`,
   `root/docs/OTTO_WORKFLOWS.md`, `root/commands/otto.md`, and
   `root/knowledge/catalog.json` (`practices.directives`, and only when the
   lesson is specific to that cataloged stack).
7. Add the lesson to `root/rules/otto-no-sloppy-commit.mdc` when that lesson
   is not already there. State the prohibition. Do not paste a secret or the
   raw sample.
8. Refresh the coding rule into the current project. Do not hand-edit the
   installed `.cursor/rules/` copy. From the Otto root:

```bash
node tools/install-agent-git-guard.js <repo>
```

   When this run also changed `root/commands/` or the registry, re-resolve
   that project as well:

```bash
node tools/resolve-commands.js --config <repo>/otto.config.json --out <repo>/.cursor/commands
```

9. Do not edit `.backup/`, generated `root/knowledge/stacks/*.md` or
   `INDEX.md`, or installed copies under `.cursor/`, `.cline/`,
   `.continue/`, or `.claude/skills/`. Those installs pick up command text
   from `root/commands/` on the next resolve. Do not write the example into
   `<repo>/.otto/knowledge/` or `otto.local/`.
10. Do not commit. Report the record id, the verdict, and each file updated.

## MCP tools this command drives
{{TOOLS_LIST}}

## Context loaded for this command
{{DOCS_LIST}}

## Constraints
Apply `root/docs/OTTO_CONSTRAINTS.md`, including #20. Never auto-commit. Never
promote a project-local note into this log by copying `<repo>/.otto/knowledge/`.
Honor any "not yet mapped" roles reported by `otto_describe_stack`.
