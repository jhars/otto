---
description: Start the otto feature builder for the active stack
---

# otto

**Active stack:** {{STACK_SUMMARY}}
**Pattern:** {{PATTERN}} (resolved from otto.config.json)

Start the guided, stack-agnostic feature workflow. The otto MCP engine builds a
framework-neutral IR; the active pattern adapter emits concrete code for {{PATTERN}}.

## Steps
1. Ask the user to describe the feature.
2. Call `otto_start_feature` with the description (and a target `role` if known: client / server / webApps).
3. Add fields with `otto_add_field` (abstract IR types; the adapter maps them to the stack).
4. `otto_preview_schema` -> `otto_confirm_schema`.
5. `otto_generate` (dry-run plan into role slots) -> present -> write on approval.
6. `otto_run_codegen` if the adapter defines it; then wire consumers.

## Elegant code
After the steps above, look at the prompt again. When the user offers an example of elegant or non-elegant code — including "unelegant", "non-elegant", or "not elegant" — record it by following `/otto-elegant`. A "code smell" offered as a quality counterexample is recorded the same way. Do that in addition to the feature work, not instead of it.

Code that is only the material to change is not an example. A prompt that is only the example still gets recorded. When the prompt has no such example, do nothing extra.

## Sloppy code
After the feature work, look again. When the user marks code as sloppy, or as code that must not be committed — including hardcoded credentials, logging sensitive keys, tokens, or data, multi-level nested `if` statements, and a code smell offered on that commit bar — record it by following `/otto-sloppy`. Do that in addition to the feature work, and in addition to `/otto-elegant` when the same prompt also judges elegance.

Code that is only the material to change, with no judgment that it must stay out of a commit, is not a sloppy example. A prompt that is only the example still gets recorded. When the prompt has no such example, do nothing extra. The record updates `root/knowledge/sloppy-code.md`, `root/rules/otto-no-sloppy-commit.mdc`, and the docs that define Sloppy code.

## MCP tools this command drives
{{TOOLS_LIST}}

## Constraints
Apply `root/docs/OTTO_CONSTRAINTS.md`. Never auto-migrate or auto-commit. Honor
"not yet mapped" roles reported by `otto_describe_stack`.
