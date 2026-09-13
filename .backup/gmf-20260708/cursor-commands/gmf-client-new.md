---
description: Create NEW client-side code (React Native components, screens, hooks, features)
---

Creating NEW client-side code in <client-root>.

## Before Starting

1. Read `resources/docs/GMF_CONTEXT_INDEX.md` to load relevant context
2. Check for Figma designs if this is a visual component

## Questionnaire

Ask the user:

1. **What type of client code?**
   - Component (reusable UI element)
   - Screen (full navigation screen)
   - Hook (custom React hook)
   - Navigation (new navigator or routes)
   - API (new GraphQL query/mutation)

2. **What is the feature/component called?**

3. **Do you have a Figma design URL?** (optional)

4. **What data does it need?** (existing queries, new queries, local state only)

5. **Where does it fit in the navigation?** (if screen)

## Workflow

1. Gather requirements from questionnaire
2. If Figma URL provided, use `gql_set_figma` and `gql_extract_figma` to get design data
3. Review existing similar components for patterns (check `src/views/`)
4. Present a plan including:
   - Files to create
   - Dependencies needed
   - GraphQL queries/mutations if applicable
   - Navigation changes if applicable
5. **Wait for user approval before generating code**

## If Full Feature with GraphQL

Use the `gql_start_feature` MCP tool to begin the full-stack workflow:
- `gql_start_feature({ description: "...", entityName: "..." })`
- Follow the schema building process
- Generate with `gql_generate_all({ includeComponent: true })`

## Key Files to Reference

- `<client-root>/src/views/` - existing screen patterns
- `<client-root>/src/API/` - existing queries/mutations
- `<client-root>/src/hooks/` - existing custom hooks
- `<client-root>/src/navigation/` - navigation structure
