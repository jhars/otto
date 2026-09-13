# Otto Constraints (always apply)

These guardrails are stack-agnostic and apply to every pattern and command. Adapters
and commands may add stack-specific rules, but may never relax these.

1. **Never auto-commit** — not to the current pattern, not to any pattern. Always get explicit user approval before staging/committing/pushing.
2. **Main pattern is sacred** — never commit to `main`/`master` and never configure automation to do so without explicit, unambiguous approval.
3. **Never auto-run migrations / destructive data ops** — present the plan, wait for `otto-migrate-approve`, then run via the approved path.
4. **Never edit generated files** — fix the source (schema/IR), then re-run generation/codegen.
5. **Plan before executing** — for changes touching more than one file, present the file plan (the engine returns a dry-run plan by default) and get approval.
6. **Match existing patterns first** — read 1–2 sibling files in the same role slot before introducing new patterns.
7. **Respect role isolation** — code goes into the correct role slot (see OTTO_FOLDER_TAXONOMY.md); web apps do not reach into another app's server domain.
8. **Single source of truth** — types/contracts flow from the schema/IR through generation; do not hand-maintain derived artifacts.
9. **Honor "not yet mapped"** — if the active pattern reports a role/capability as unmapped, do not fake it in another stack; tell the user it is not supported yet.
10. **AWS is the only devops target** at root; pattern adapters may add stack-specific deploy detail but stay within AWS.
11. **Split shell previews into separate, copy-pasteable commands** — whenever you present terminal commands for the user to run, put each command in its own fenced code block (one command per block) so each can be copied and pasted individually. Never chain multiple commands with `&&`/`;` or combine several commands into a single block. Preserve any required order by listing the blocks top-to-bottom, numbering them when order matters and noting anything the user must adjust. This governs commands shown to the user for copy/paste; it does not restrict how you internally batch your own tool calls.
12. **Never promote local tools or local KB to the otto root** — content authored via `/otto-local-tool` (`<repo>/.otto/commands/`) or `/otto-local-kb` (`<repo>/.otto/knowledge/`) stays in the current project. Generated application pointer commands (`/<folder-name>` for each app in `server/` / `client/` / `webApps/`) are also project-local. `/otto-sync` may reinstall local and app-pointer commands into that repo's `.cursor/commands/`; it must never copy them into the otto root registry, `root/commands/`, or another project.

The MCP engine enforces #4/#5 structurally by returning a dry-run file plan; the agent
must uphold the rest.
