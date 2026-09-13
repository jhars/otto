---
description: Minor full-stack changes that need cross-layer context but aren't data-pipeline work
---

Make a relatively minor full-stack change that requires understanding of multiple layers but doesn't involve building a new data-pipeline.

## When to Use

Use `/gmf-fullstack-chore` when you need to:
- Add a field to an existing query (no new resolver logic)
- Rename a field across server and client
- Fix a type mismatch between layers
- Update an enum or constant used in both server and client
- Add logging or debugging instrumentation across layers
- Clean up deprecated fields across the stack
- Wire existing data to a component that wasn't using it

## When NOT to Use

Use `/gmf-fullstack` instead when:
- **Building a new data-pipeline**: Creating new queries/mutations with resolver logic
- **Adding new relationships**: Requires new includes, model associations
- **Creating new hooks**: Full hook creation with skip logic, callbacks, etc.

Use layer-specific commands when the change is isolated:
- `/gmf-client-chore` — Client-only cleanup
- `/gmf-server-update` — Server-only changes

## What is a "Data-Pipeline"?

See `GMF_CODING_VOCABULARY.md` for the full definition. In brief:

> A **data-pipeline** is the complete path data travels from database → ORM model → GraphQL resolver → GraphQL schema → codegen → client query → client hook → component. Building or significantly modifying a data-pipeline warrants `/gmf-fullstack`.

A **fullstack chore** touches multiple layers but doesn't create or significantly modify the data-pipeline itself — it's more like "adjusting the plumbing" than "laying new pipes."

## Workflow

### Phase 1: Assess Scope

1. **Identify affected layers**:
   - [ ] Database / Migrations?
   - [ ] Server models?
   - [ ] GraphQL schema (types/queries)?
   - [ ] Server resolvers?
   - [ ] Client queries/mutations?
   - [ ] Client hooks?
   - [ ] Client components?

2. **Classify the change**:
   - If 2+ layers but simple changes → proceed with `/gmf-fullstack-chore`
   - If building new data paths → redirect to `/gmf-fullstack`

3. **Present brief plan**: "I'll update X in the server schema, then Y in the client query, then run codegen."

### Phase 2: Execute

1. Make server-side changes (if any)
2. Run server codegen if schema changed: `cd <server-root> && npm run codegen`
3. Make client-side changes (if any)
4. Run client codegen if queries changed: `cd <client-root> && npm run codegen`
5. Verify no TypeScript errors

### Phase 3: Verify

- Confirm types flow correctly across layers
- Run prettier on modified files
- Quick smoke test if appropriate

## Examples

### ✅ Good for /gmf-fullstack-chore

- "Add `jerseyNumber` field to existing Player query and component"
- "Rename `teamName` to `name` across server and client"
- "Add missing enum value to TargetLeague on both sides"
- "Wire up `createdAt` field that's already in the query but not displayed"

### ❌ Use /gmf-fullstack instead

- "Create a new query to fetch draft history with resolver logic"
- "Add player statistics to the roster query" (requires new includes, relationships)
- "Build a mutation to create a new team"

## Key Difference from /gmf-fullstack

| Aspect | /gmf-fullstack-chore | /gmf-fullstack |
|--------|---------------------|----------------|
| **Scope** | Minor cross-layer changes | Full data-pipeline work |
| **Planning** | Brief inline plan | Structured plan mode |
| **Resolver work** | None or trivial | Significant logic |
| **New hooks** | No | Often yes |
| **Codegen** | Usually yes | Always yes |
| **Complexity** | Low | Medium-High |

## Reference

- Full-stack workflow: `resources/docs/GMF_FULLSTACK_WORKFLOW.md`
- Vocabulary terms: `resources/docs/GMF_CODING_VOCABULARY.md`
