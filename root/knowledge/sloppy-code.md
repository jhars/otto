# Sloppy code

Hand-authored page in the universal knowledge base (`/otto-KB`). This file is not generated from `catalog.json`. `/otto-sloppy` appends examples here. `/otto` does the same after it finishes the prompt, when that prompt offers an example of sloppy code.

Next record id: S-001

## What the term means

**Sloppy code** is the commit-bar counterpart of Elegant code. A true opposite of elegance is hard to define. Sloppy means this code must not be included in a commit, especially a commit to `master`, `main`, or `staging`, and most especially must not reach the remote of those branches.

Standing prohibitions, in force before any numbered example:

- Hardcoded credentials, keys, tokens, or other secrets in source.
- Logging or printing sensitive keys, tokens, or data. A startup confirmation may say that configuration loaded. It must not log secret names, bucket names, or regions. That case is already recorded as elegant-code E-002 and is not copied here.
- An `if` nested three or more levels deep. A shallower nest is sloppy when the user marks that example.
- Any other code smell the user marks as unfit to commit.

A code smell offered only as a quality counterexample is Elegant code (`/otto-elegant`), recorded as non-elegant. These examples stay in the Otto root. They are not project-local knowledge.

## Where else this term is defined

On each new record, search the Otto root for "Sloppy code". Update each place that defines the term. Skip `.backup/`, generated `stacks/*.md` and `INDEX.md`, and installed copies under `.cursor/`, `.cline/`, `.continue/`, and `.claude/skills/`.

Known definition sites:

| Place | What to add |
| --- | --- |
| This file | The full record, under Examples. Then advance `Next record id`. Redact secrets to `<redacted>`. |
| `root/rules/otto-no-sloppy-commit.mdc` | One lesson bullet when that lesson is not already there. State the prohibition. Never paste a secret, token, key, or live value. |
| `root/docs/OTTO_VOCABULARY.md` | Amend a definition sentence only when the example changes what the term means. Do not paste the sample into the glossary. |
| `root/docs/OTTO_CONSTRAINTS.md` #20 | Amend the standing constraint only when the commit bar itself changes. |
| `root/docs/OTTO_WORKFLOWS.md` | Nothing per example. The standing rule is "Sloppy code feedback". |
| `root/commands/otto.md` and any other command under `root/commands/` or `patterns/*/commands/` that tells the agent how to treat sloppy code | The standing capture step, if it is missing. Do not paste the sample into the command. |
| `root/knowledge/catalog.json` `practices.directives` for one cataloged stack | One directive sentence when the lesson belongs to that stack only. Leave generated `stacks/*.md` alone. |

Project-local stores are not definition sites. Do not write the example to `<repo>/.otto/knowledge/` or `otto.local/`.

Sloppy code is an Otto convention. Do not write the example into `patterns/otto-gmf/`. Those pattern docs load only when the active pattern is `otto-gmf`.

After the coding rule changes, refresh the current project from the Otto root with `node tools/install-agent-git-guard.js <repo>`. That copies `root/rules/otto-no-sloppy-commit.mdc` to `.cursor/rules/`. Do not hand-edit the installed copy.

## Examples
