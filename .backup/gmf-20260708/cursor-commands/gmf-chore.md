---
description: Perform codebase maintenance tasks (cleanup, refactoring, dependencies, organization)
---

Handle codebase chores and maintenance tasks that don't add new features or fix bugs.

## Common Chore Types

When the user invokes `/gmf-chore`, ask: "What maintenance task would you like to perform?"

### Examples:
- **Code cleanup** — Remove dead code, unused imports, commented-out blocks
- **Refactoring** — Rename variables/functions, extract helpers, reorganize files
- **Dependencies** — Update packages, audit security, remove unused deps
- **Linting** — Fix ESLint/Prettier errors, enforce consistent formatting
- **Imports** — Organize imports, fix path aliases, update import statements
- **Types** — Add missing types, fix TypeScript errors, improve type safety
- **Documentation** — Update comments, add JSDoc, clean up README
- **Configuration** — Update tsconfig, eslint, prettier, codegen configs

## Approach

1. **Understand scope** — Is this a single file, module, or codebase-wide?
2. **Identify impact** — Will this change affect runtime behavior?
3. **Plan changes** — List files that will be modified
4. **Execute incrementally** — Make changes in logical batches
5. **Verify** — Run type-check/linting after changes

## Safety Notes

- Chores should NOT change application behavior
- If a change might affect functionality, flag it and ask for confirmation
- Prefer small, focused changes over sweeping refactors
- Always run `tsc --noEmit` after TypeScript-related chores
