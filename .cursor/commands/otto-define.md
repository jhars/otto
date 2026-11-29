---
description: Define a term or concept from this human↔agent conversation — usually jargon the agent recently introduced while diagnosing or proposing a software, infrastructure, or network fix. Read-only; no code or repo changes.
---

# otto-define

**Active stack:** unresolved (no active pattern)
**Pattern:** unresolved (resolved from otto.config.json)

Read-only glossary command. The user wants a **concise definition** of a **thing**
(a term, acronym, pattern name, protocol, product feature, or other jargon) that
likely came up while you and the user were working through a software-related
problem — especially something **you (the agent) introduced** in a recent turn as
part of a proposed fix, architecture, or troubleshooting path.

This is not stack inventory (`/otto-context`), not a web lookup, and not a full
tutorial unless the user asks for more in the same prompt.

## Resolve the term
The prompt may supply the term in any of these shapes (pick one term per invocation
unless the user lists several explicitly):

- **After the command:** `/otto-define reverse proxy`
- **Before the command:** `mTLS /otto-define`
- **Quoted, with optional hint:** `/otto-define "preflight" — you mentioned it for CORS`
- **Quoted alone:** `/otto-define "OTTO Design IR"`

If the prompt does not name a term, infer the **most recently introduced**
specialized label from the conversation that the user is likely asking about
(usually the last unexplained noun or acronym in your prior message). If several
candidates tie, ask one clarifying question instead of guessing.

## What to deliver
Keep the answer **short and scannable** (roughly 3–8 sentences, or a tight bullet
list when comparing alternatives). Structure:

1. **One-line definition** — plain language, no hedging.
2. **Why it mattered here** — tie it to the problem or solution thread in *this*
   chat (what role it plays in the fix you were proposing).
3. **How it relates to this project** — only when relevant (stack, repo, env, or
   the specific failure mode under discussion). Skip generic filler.
4. **Contrast** (optional, one line) — nearest confused cousin term, if that
   confusion is common.

Use the quoted hint or trailing description when the user supplies one. Prefer
definitions grounded in **how you used the term in this thread** over textbook
generality.

Do **not** start implementing, editing files, running migrations, or opening new
investigations unless the same prompt also asks for that work.

## MCP tools this command drives
- (no direct MCP tools; this is a context/workflow command)

## Context loaded for this command
- HIGH: root/docs/OTTO_VOCABULARY.md

## Constraints
Apply `root/docs/OTTO_CONSTRAINTS.md`. Read-only — no writes, commits, or
environment changes.
