---
description: Update EXISTING client UI code (modify components, screens, styles)
---

Updating EXISTING client-side UI code in <client-root>.

## Before Starting

1. Read `resources/docs/GMF_CONTEXT_INDEX.md` to load relevant context
2. Identify the component(s) to update

## Questionnaire

Ask the user:

1. **Which component/screen needs updating?**
   - Get specific file path or component name

2. **What kind of update?**
   - Visual/styling changes
   - Layout changes
   - Add new UI elements
   - Data binding changes
   - Fix bugs

3. **Do you have updated Figma designs?** (optional)

4. **Are there GraphQL changes needed?** (new fields, queries)

## Workflow

1. **Read the existing component code first** - understand current implementation
2. If Figma URL provided, extract updated design data
3. Identify data dependencies:
   - What GraphQL queries does it use?
   - What hooks does it depend on?
   - What props does it receive?
4. Present a change summary:
   - What will change (before/after)
   - Files affected
   - Potential impacts on other components
5. **Focus on minimal, targeted changes** - don't over-engineer
6. If GraphQL types changed, remind to run codegen

## Post-Update Steps

If GraphQL schema was modified:
```bash
cd <client-root> && npm run codegen
```

## Key Files to Reference

- `<client-root>/src/views/` - screen components
- `<client-root>/src/generated/` - generated GraphQL types
- `<client-root>/src/API/` - queries and mutations
- `<client-root>/src/hooks/` - custom hooks

## Best Practices

- Read existing code thoroughly before proposing changes
- Maintain existing patterns and conventions
- Don't refactor surrounding code unless asked
- Keep changes focused on the requested update
