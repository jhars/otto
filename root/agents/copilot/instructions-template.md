---
applyTo: "**"
---
<!-- otto-managed: copilot-instructions -->

# Otto toolkit

This repository is an Otto-based project. Otto's `/otto-*` commands are available in
GitHub Copilot as prompt files under `.copilot/prompts/` (for example
`/otto-save-plan`, `/otto-fullstack`, `/otto-plan`). Each prompt links to its full
procedure in `.cursor/commands/<name>.md` — read and follow that file when the
command runs.

When you persist a plan to a file, follow Otto's plan-file naming convention (see
`root/docs/OTTO_WORKFLOWS.md` -> Plan persistence): name it
`<subject>_<NNNNNNNNNNNNN>.md` — a lowercase-hyphen slug of the subject, one
underscore, then a 13-digit zero-padded id that is one greater than the highest id
already postfixed to a `*_<digits>.md` file in that same folder. Compute the exact
filename deterministically with the Otto helper:

```bash
node .otto/helpers/next-plan-id.cjs --dir <folder> --subject "<title>"
```

Otto never auto-commits, never auto-pushes a remote, and presents a dry-run file
plan before writing generated code. See `root/docs/OTTO_CONSTRAINTS.md`.
