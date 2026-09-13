---
description: Perform client-side maintenance tasks (cleanup, refactoring, dependencies, organization)
---

Handle client-side chores and maintenance tasks in `<client-root>` that don't add new features or fix bugs.

## Common Chore Types

When the user invokes `/gmf-client-chore`, ask: "What client-side maintenance task would you like to perform?"

### Examples:
- **Code cleanup** — Remove dead code, unused imports, commented-out blocks in React Native components
- **Refactoring** — Rename variables/functions, extract helpers, reorganize component files
- **Dependencies** — Update npm packages, audit security, remove unused deps in `<client-root>`
- **Linting** — Fix ESLint/Prettier errors, enforce consistent formatting in client code
- **Imports** — Organize imports, fix path aliases (`@/src/`), update import statements
- **Types** — Add missing TypeScript types, fix type errors, improve type safety in client code
- **Documentation** — Update comments, add JSDoc, clean up client README
- **Configuration** — Update `tsconfig.json`, `eslint.config.js`, `codegen.ts`, `package.json` in client
- **GraphQL types** — Fix generated type issues, update codegen config, regenerate types
- **Component organization** — Reorganize component files, update barrel exports, fix file structure

## Approach

1. **Understand scope** — Is this a single file, component, or client-wide?
2. **Identify impact** — Will this change affect runtime behavior or other components?
3. **Plan changes** — List files that will be modified in `<client-root>/`
4. **Execute incrementally** — Make changes in logical batches
5. **Verify** — Run type-check/linting after changes

## Client-Specific Considerations

- **React Native patterns** — Maintain RN best practices (use `StyleSheet.create`, proper component structure)
- **Expo/React Native compatibility** — Ensure changes don't break Expo compatibility
- **GraphQL codegen** — If types change, run `cd <client-root> && npm run codegen`
- **Path aliases** — Use `@/src/` alias consistently (configured in `tsconfig.json`)
- **Generated files** — Don't manually edit `src/generated/graphql.tsx` (run codegen instead)
- **Platform-specific code** — Consider iOS/Android/Web differences when making changes

## Safety Notes

- Chores should NOT change application behavior
- If a change might affect functionality, flag it and ask for confirmation
- Prefer small, focused changes over sweeping refactors
- Always run `tsc --noEmit` after TypeScript-related chores
- Test on target platform(s) if making structural changes

## Key Files to Reference

- `<client-root>/src/` - All client source code
- `<client-root>/src/generated/` - Generated GraphQL types (don't edit manually)
- `<client-root>/src/views/` - Screen components
- `<client-root>/src/components/` - Reusable components
- `<client-root>/src/API/` - GraphQL queries and mutations
- `<client-root>/src/hooks/` - Custom React hooks
- `<client-root>/package.json` - Dependencies and scripts
- `<client-root>/codegen.ts` - GraphQL codegen configuration
- `<client-root>/tsconfig.json` - TypeScript configuration

## Post-Chore Steps

If GraphQL types were modified:
```bash
cd <client-root> && npm run codegen
```

If dependencies were updated:
```bash
cd <client-root> && npm install
```

If TypeScript config changed:
```bash
cd <client-root> && npx tsc --noEmit
```
