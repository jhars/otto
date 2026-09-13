---
description: Perform webApp maintenance tasks (cleanup, refactoring, dependencies, organization)
---

Handle webApp chores and maintenance tasks in `/webApps` that don't add new features or fix bugs. Same scope as `/gmf-client-chore` or `/gmf-chore`, but scoped to web applications under `webApps/`.

## Common Chore Types

When the user invokes `/gmf-webApp-chore`, ask: "What webApp maintenance task would you like to perform?"

### Examples:
- **Code cleanup** — Remove dead code, unused imports, commented-out blocks in React components
- **Refactoring** — Rename variables/functions, extract helpers, reorganize component files within a webApp
- **Dependencies** — Update npm packages, audit security, remove unused deps in a specific webApp
- **Linting** — Fix ESLint/Prettier errors, enforce consistent formatting in webApp code
- **Imports** — Organize imports, fix path aliases, update import statements
- **Types** — Add missing TypeScript types, fix type errors, improve type safety in webApp code
- **Documentation** — Update comments, add JSDoc, clean up webApp README
- **Configuration** — Update `tsconfig.json`, `eslint.config.js`, `codegen.ts`, `package.json` in a webApp
- **GraphQL types** — Fix generated type issues, update codegen config, regenerate types for a webApp
- **Component organization** — Reorganize component files, update barrel exports, fix file structure

## Approach

1. **Understand scope** — Is this a single file, component, or app-wide within one webApp?
2. **Identify impact** — Will this change affect runtime behavior or other components?
3. **Plan changes** — List files that will be modified under `webApps/<app-name>/`
4. **Execute incrementally** — Make changes in logical batches
5. **Verify** — Run type-check/linting after changes

## WebApp-Specific Considerations

- **React + Apollo** — Maintain Apollo Client and GraphQL query patterns used in webApps
- **GraphQL codegen** — If queries/schema change, run `cd webApps/<app-name> && npm run codegen`
- **Path aliases** — Use project-configured aliases (e.g. in `tsconfig.json`)
- **Generated files** — Don't manually edit generated GraphQL types (run codegen instead)
- **Shared types** — Consider impact on shared types from server/codegen when changing interfaces

## Safety Notes

- Chores should NOT change application behavior
- If a change might affect functionality, flag it and ask for confirmation
- Prefer small, focused changes over sweeping refactors
- Always run `tsc --noEmit` after TypeScript-related chores
- Test in browser if making structural changes

## Key Files to Reference

- `webApps/<app-name>/src/` - WebApp source code
- `webApps/<app-name>/src/generated/` - Generated GraphQL types (don't edit manually)
- `webApps/<app-name>/package.json` - Dependencies and scripts
- `webApps/<app-name>/codegen.ts` - GraphQL codegen configuration
- `webApps/<app-name>/tsconfig.json` - TypeScript configuration
- `webApps/<app-name>/README.md` - App-specific documentation

## Post-Chore Steps

If GraphQL types were modified:
```bash
cd webApps/<app-name> && npm run codegen
```

If dependencies were updated:
```bash
cd webApps/<app-name> && npm install
```

If TypeScript config changed:
```bash
cd webApps/<app-name> && npx tsc --noEmit
```

## Related Commands

- **New feature** → `/gmf-webApp-new-feature`
- **Update existing feature** → `/gmf-webApp-update-feature`
- **General webApp work** → `/gmf-webApp`
- **Debug issues** → `/gmf-debug-webApp`
- **Client chores** (mobile app) → `/gmf-client-chore`
- **General chores** → `/gmf-chore`
