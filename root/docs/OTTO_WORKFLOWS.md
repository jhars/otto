# Otto Workflows (agnostic)

These workflows are stack-neutral. Each drives the agnostic MCP engine; the active
adapter turns the resulting IR into concrete code.

## Feature workflow (create)
1. **Describe** — `otto_start_feature({ description, entityName?, role? })`. The engine
   initializes the IR and runs the adapter's `onFeatureStart` (e.g. git checks).
2. **Model** — add fields/relationships with `otto_add_field` / `otto_add_relationship`
   using abstract IR types (the adapter maps them to concrete stack types).
3. **Preview & confirm** — `otto_preview_schema`, then `otto_confirm_schema({ confirm: true })`.
4. **Plan** — `otto_generate({ dryRun: true })` returns a file plan into role slots.
   Present it; do not write without approval.
5. **Generate** — on approval, write the planned files.
6. **Codegen** — `otto_run_codegen` returns the adapter's codegen steps (if any).
7. **Wire** — connect the new code to existing UI/consumers following sibling patterns.

## Feature workflow (update / 4-step)
1. **Trace** the data flow from the consumer back to the source across role slots.
2. **Identify the gap** (missing field, missing wiring, missing handler).
3. **Change the minimal layer(s)**, reusing existing helpers (DRY).
4. **Re-run codegen** if the contract changed; wire consumers.

## Debugging workflow (hypothesis-driven)
1. Generate 3–5 specific hypotheses about the cause.
2. Add targeted, removable instrumentation (region-marked); correlate with a trace id across roles.
3. Analyze evidence to CONFIRM/REJECT each hypothesis.
4. Fix only at ~100% confidence; then remove instrumentation.

## Preflight
`otto_preflight({ scope })` asks the adapter for environment checks (ports, processes,
data service). Run before starting or when the environment is suspect.

## Plan persistence
Use `otto-save-plan` / `otto-build-plan` to persist and resume build plans across
sessions (stored under `resources/active-build-plans`).
