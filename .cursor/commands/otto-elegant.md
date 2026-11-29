---
description: Reference Elegant code. The prompt is an example the user marks elegant or non-elegant. Record it in the Otto root knowledge base and in every doc, workflow, and command that defines the term. /otto finishes its own prompt, then records any such example the same way.
---

# otto-elegant

**Active stack:** unresolved (no active pattern)
**Pattern:** unresolved (resolved from otto.config.json)

`/otto-elegant` is a **reference command**. It names **Elegant code**: an
example the user marks as elegant or non-elegant. The prompt after
`/otto-elegant` is that example.

The same capture runs at the end of `/otto`. Finish whatever that prompt asked
for, then record the example. Recording does not replace the requested work.

## What Elegant code is
Judge the example with the vocabulary terms already in
`root/docs/OTTO_VOCABULARY.md`:

- **Elegant solution** — clear, simple, type-safe, maintainable; uses the stack's features. Clarity over cleverness.
- **Unelegant suggestion** — works, and adds complexity, skips type-safety, or creates debt.
- **Architectural elegance** — that standard at system level: consistent patterns, clean role boundaries, maintainable structure.

"Unelegant", "non-elegant", and "not elegant" are the non-elegant side. A
"code smell" offered as a quality counterexample is the non-elegant side. A
"code smell" the user says must not be committed is Sloppy code
(`/otto-sloppy`). A request to make something more elegant, with the current
code shown, records that shown code as non-elegant. Code that is only the
material to change, with no judgment, is not an example.

`toolkit: true`, so this reference is installed in the toolkit window and in
application projects. The canonical log is `root/knowledge/elegant-code.md`
in the Otto root. That file is the `/otto-KB` page for this term.

## What the prompt means
The rest of the prompt is feedback for the Otto framework: an example of
elegant or non-elegant code. It may be a snippet, a diff, a file path plus
the relevant lines, or a description of why the code is or is not elegant.
When both sides are present, they are one record.

When the prompt is only `/otto-elegant`, report the definition, the absolute
path of the log, and how many examples are in it. Do not invent an example.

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
4. Read `root/knowledge/elegant-code.md`. If the same code and the same
   verdict are already there, do not append. Report the existing record id.
5. Append one record under `## Examples`. Use the `Next record id` line
   (`E-001`, then `E-002`, …). If that line is missing, use one more than the
   highest id in the file. Then advance the line. The record has:
   - **Verdict:** `elegant` or `non-elegant`
   - **Recorded:** the date
   - **Stack:** from step 2
   - **Source:** the project name when this workspace is an application project
   - **Why:** one or two sentences tying the example to Elegant solution, Unelegant suggestion, or Architectural elegance
   - **Lesson:** one sentence a later agent can apply
   - the code, or the user's description when they gave no code
6. Search the Otto root for `Elegant code`, `Elegant solution`,
   `Unelegant suggestion`, and `Architectural elegance`. Update each place
   that defines the term, using the write rules in `elegant-code.md`. Known
   sites include `root/docs/OTTO_VOCABULARY.md`,
   `root/docs/OTTO_WORKFLOWS.md`, `root/commands/otto.md`, and
   `root/knowledge/catalog.json` (`practices.directives`, and only when the
   lesson is specific to that cataloged stack).
7. Do not edit `.backup/`, generated `root/knowledge/stacks/*.md` or
   `INDEX.md`, or installed copies under `.cursor/`, `.cline/`,
   `.continue/`, or `.claude/skills/`. Those installs pick up command text
   from `root/commands/` on the next resolve. Do not write the example into
   `<repo>/.otto/knowledge/` or `otto.local/`.
8. Do not commit. Report the record id, the verdict, and each file updated.

## MCP tools this command drives
- `otto_describe_stack`

## Context loaded for this command
- CRITICAL: root/docs/OTTO_VOCABULARY.md
- CRITICAL: root/docs/OTTO_CONTEXT_INDEX.md
- HIGH: root/docs/OTTO_CONSTRAINTS.md
- HIGH: root/docs/OTTO_WORKFLOWS.md

## Constraints
Apply `root/docs/OTTO_CONSTRAINTS.md`. Never auto-commit. Never promote a
project-local note into this log by copying `<repo>/.otto/knowledge/`. Honor
any "not yet mapped" roles reported by `otto_describe_stack`.
