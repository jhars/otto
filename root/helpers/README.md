<!-- otto-managed: helper -->

# Otto helpers

An **Otto helper** is a small, deterministic, single-purpose script that performs
one mechanical, multi-step computation and prints the exact result to stdout. An
agent calls it once instead of reasoning through the steps itself.

Helpers exist to make Otto's multi-step conventions **reliable on smaller models**.
A large frontier model can read a convention like "slugify the subject, scan the
folder for `*_<digits>.md`, take the max, add one, zero-pad to 13" and execute it
correctly. A smaller local model (Qwen, Mistral Small, Gemma, and similar run
through Continue.dev or Cline) is far more likely to skip a step, mis-pad, or reuse
an id. Giving it **one command to run that returns the finished answer** removes the
chance to get the multi-step part wrong — the model only has to run the command and
use the line it prints.

So: when a universal instruction asks the agent to perform a deterministic,
multi-step computation that a weaker model could botch, add a helper for it and
have the instruction call the helper (keeping any plain-language fallback for
agents that cannot run a shell command).

## Contract

Every helper:

- **Is deterministic and pure** — output depends only on its inputs (arguments +
  what it reads from disk). Same inputs, same output.
- **Has no side effects** — it reads; it must not create, move, or write files, and
  must not commit, push, or touch the network. It prints its result to stdout and
  nothing else there.
- **Does one thing** — a single, nameable computation. Don't fold several steps
  that belong to different instructions into one helper.
- **Prints the exact thing the instruction needs** — the final answer, ready to
  use (e.g. a complete filename), not intermediate state the model must still
  assemble. Diagnostics go to stderr; a bad invocation exits non-zero.
- **Runs anywhere** — written as `.cjs` so it runs regardless of the host repo's
  `package.json` `"type"`, with no dependencies beyond Node's standard library
  (Node >= 18, already required by the engine). No install step.
- **Carries the marker** `otto-managed: helper` (a comment is fine) so the resolver
  can refresh it and leave a developer-edited copy alone.

## Where helpers live and how they are referenced

- **Source of truth:** `root/helpers/` in the Otto framework (this folder).
- **Installed into each project:** `tools/resolve-commands.js` copies every helper
  into `<repo>/.otto/helpers/` on each resolve/sync, alongside Otto's other per-repo
  state under `.otto/`.
- **How instructions call them:** by the stable repo-relative path, so it works the
  same for every agent harness (Cursor, Claude Code, Cline, Continue.dev, Copilot)
  without knowing where `OTTO_HOME` is:

  ```bash
  node .otto/helpers/<name>.cjs <args>
  ```

## Helpers

- **`next-plan-id.cjs`** — the next Otto plan filename for a folder. Implements the
  `<subject>_<13-digit-id>.md` convention from `root/docs/OTTO_WORKFLOWS.md`
  (Plan persistence). `--dir <folder> --subject "<title>"` prints the full filename;
  `--dir <folder> --id-only` prints just the next 13-digit id.

## Adding a helper

1. Write `root/helpers/<name>.cjs` to the contract above. Start with the
   `otto-managed: helper` marker and a usage block.
2. Add a row to **Helpers** here.
3. Point the instruction at it (e.g. in `root/docs/OTTO_WORKFLOWS.md` or the
   relevant `root/commands/<cmd>.md`), as the preferred path, with a plain-language
   fallback for agents that cannot run a shell command.
4. Re-resolve so `<repo>/.otto/helpers/` picks it up:
   `node tools/resolve-commands.js --config <repo>/otto.config.json --out <repo>/.cursor/commands`.
