# Elegant code

Hand-authored page in the universal knowledge base (`/otto-KB`). This file is not generated from `catalog.json`. `/otto-elegant` appends examples here. `/otto` does the same after it finishes the prompt, when that prompt offers an example of elegant or non-elegant code.

Next record id: E-003

## What the term means

**Elegant code** is a worked example. Judge it with the terms in `root/docs/OTTO_VOCABULARY.md`:

- **Elegant solution** — clear, simple, type-safe, maintainable; uses the stack's features. Favor clarity over cleverness.
- **Unelegant suggestion** — works, and adds complexity, skips type-safety, or creates debt. The user may say unelegant, non-elegant, or code smell.
- **Architectural elegance** — the same standard at system level: consistent patterns, clean role boundaries, maintainable structure.

Code that must not be committed, especially onto `master`, `main`, or `staging`, and most especially onto the remote of those branches, is Sloppy code. Record that with `/otto-sloppy` into `root/knowledge/sloppy-code.md`. A quality counterexample stays in this file.

## Where else this term is defined

On each new record, search the Otto root for "Elegant code", "Elegant solution", "Unelegant suggestion", and "Architectural elegance". Update each place that defines the term. Skip `.backup/`, generated `stacks/*.md` and `INDEX.md`, and installed copies under `.cursor/`, `.cline/`, `.continue/`, and `.claude/skills/`.

Known definition sites:

| Place | What to add |
| --- | --- |
| This file | The full record, under Examples. Then advance `Next record id`. |
| `root/docs/OTTO_VOCABULARY.md` | Amend a definition sentence only when the example changes what the term means. Do not paste the sample into the glossary. |
| `root/docs/OTTO_WORKFLOWS.md` | Nothing per example. The standing rule is "Elegant code feedback". |
| `root/commands/otto.md` and any other command under `root/commands/` or `patterns/*/commands/` that tells the agent how to treat elegant code | The standing capture step, if it is missing. Do not paste the sample into the command. |
| `root/knowledge/catalog.json` `practices.directives` for one cataloged stack | One directive sentence when the lesson belongs to that stack only. Leave generated `stacks/*.md` alone. |

Project-local stores are not definition sites. Do not write the example to `<repo>/.otto/knowledge/` or `otto.local/`.

Elegant code is an Otto convention. Do not write the example into `patterns/otto-gmf/`. Those pattern docs load only when the active pattern is `otto-gmf`.

## Examples

### E-001

- **Verdict:** non-elegant
- **Recorded:** 2026-11-09
- **Stack:** Synthesized — client tauri, server strapi, webApps nextjs. `otto_describe_stack` was unavailable; roles are from `otto.config.json` `detected.roles`. The sample is the Next.js admin webApp.
- **Source:** otto-xp-dashboard
- **Why:** `import` names the action of loading a file. Beside `chart`, a person cannot tell that `import` means the partner metric file. **Elegant solution** here is the stored word a human can read: `metric`. The old name is an **Unelegant suggestion** because it works and hides what the row is.
- **Lesson:** A type value people see should name the thing, and that same word should be what is saved.

```ts
// non-elegant: action name, next to a kind that already names the thing
s.kind === "chart" ? "…" : s.kind === "import" ? "…" : "…"

// elegant: the stored kind is what the file is
export type SubmissionKind = "metric" | "headers" | "chart";
```

### E-002

- **Verdict:** non-elegant
- **Recorded:** 2026-11-28
- **Stack:** Synthesized — client tauri, server strapi, webApps nextjs. `otto_describe_stack` was unavailable; roles are from `otto.config.json` `detected.roles`. The sample is the Tauri client.
- **Source:** otto-xp-dashboard
- **Why:** The startup lines work as a confirmation, and they write secret variable names plus the bucket and region to the console and to `app.log`. That is an **Unelegant suggestion**: the log becomes a copy of sensitive configuration. An **Elegant solution** is a confirmation that configuration loaded, with none of those names or values.
- **Lesson:** A startup confirmation may say that configuration loaded. It must not print or log secret names, bucket names, or regions. The same log is Sloppy code: it must not be committed, especially to `master`, `main`, or `staging`.

```rust
// non-elegant: names the secrets and writes bucket and region
app_log::write_line(
    "Required secrets present (AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, GET_TOKEN).",
);
println!("✅ S3 Bucket: {}", s3_bucket);
println!("✅ AWS Region: {}", aws_region);
app_log::write_line(&format!("S3 bucket: {s3_bucket}"));
app_log::write_line(&format!("AWS region: {aws_region}"));

// elegant: confirmation only
println!("✅ Configuration loaded");
app_log::write_line("Configuration loaded.");
```
