# GMF File Reorganization Guide

**Purpose:** Enable codebases to evolve organically, optimally, efficiently, and scalably through structured file/folder reorganization while maintaining import path integrity.

**Last Updated:** January 4, 2026

---

## Why File Reorganization Matters

As codebases grow, the initial folder structure often becomes suboptimal:
- Features that started small become large and need their own directories
- Shared code patterns emerge that weren't anticipated
- Navigation/routing structures need centralization
- Test organization needs to follow source structure

The GMF framework supports **safe, incremental reorganization** that:
1. Maintains all import path references
2. Preserves git history (file moves, not delete+create)
3. Enables rollback if issues arise
4. Documents the migration for team understanding

---

## Scope of Reorganization

File/folder reorganization in the GMF framework is **scoped to `src/` directories only**:

- **Client:** `<client-root>/src/` (React Native application code)
- **Server:** `<server-root>/src/` (GraphQL resolvers, types, helpers)

Everything outside `src/` (node_modules, config files, assets, build artifacts) is NOT part of reorganization efforts.

---

## Core Reorganization Patterns

### Pattern 1: Feature-First Organization

**Before (flat/mixed structure):**
```
src/
├── components/
│   ├── DraftScreen.tsx
│   ├── RosterScreen.tsx
│   ├── HomeScreen.tsx
├── hooks/
│   ├── useDraft.ts
│   ├── useRoster.ts
├── contexts/
│   ├── DraftContext.tsx
```

**After (feature-first structure):**
```
src/
├── Draft/
│   ├── _views/
│   │   ├── _screens/DraftScreen.tsx
│   │   ├── _components/
│   │   ├── _styles/
│   ├── _hooks/useDraft.ts
│   ├── _contexts/DraftContext.tsx
├── _shared/
│   ├── _contexts/  (truly cross-feature contexts)
│   ├── _hooks/     (truly cross-feature hooks)
│   ├── _helpers/   (truly cross-feature utilities)
│   ├── _views/
│       ├── _styles/  (ButtonStyles, GlobalStyles, etc.)
```

**Key Principle:** Code lives closest to where it's used. Only truly shared code lives in `_shared/`.

---

### Pattern 2: Navigation Centralization

All navigators should live in a central `_navigation/` folder (underscore prefix indicates infrastructure):

```
src/
├── _navigation/
│   ├── navIndex.tsx        # Root coordinator
│   ├── navTypes.tsx        # All navigation types
│   ├── navRoot.ts          # Navigation ref
│   ├── navStyles.tsx       # Navigation-specific styles
│   ├── navNavigators/
│   │   ├── DraftPortalTabNavigator.tsx
│   │   ├── TeamPortalTabNavigator.tsx
│   │   ├── PlayersNavigator.tsx
│   ├── navViews/
│       ├── navHeader.tsx
│       ├── MainMenuIcon.tsx
```

**Why Centralize Navigation?**
- Navigation is infrastructure, not a feature
- Types are used across ALL features
- Navigators often depend on each other
- Changes affect entire app routing

---

### Pattern 3: Underscore Prefix Convention

Use underscore prefixes for "infrastructure" folders that aren't features:
- `_shared/` - Cross-feature shared code
- `_views/` - Visual components within a feature
- `_hooks/` - Feature-specific hooks
- `_contexts/` - Feature-specific contexts
- `_helpers/` - Feature-specific utilities
- `_styles/` - StyleSheet definitions

This makes feature folders visually distinct from infrastructure folders.

---

## The Reorganization Process

### Phase 1: Planning
1. Document current structure
2. Design target structure
3. Identify all files that will move
4. Map old paths → new paths

### Phase 2: File Movement
1. Create new folder structure
2. Move files to new locations (preserving git history)
3. **DO NOT update imports yet** (creates working state to verify structure)

### Phase 3: Import Path Resolution
This is the critical phase. Options:

**Option A: Systematic Find-and-Replace**
```bash
# Example: Update all @/src-OLD/ → @/src/_shared/_contexts/
# This requires careful path mapping
```

**Option B: Alias Bridging (Temporary)**
- Create path aliases in tsconfig that map old → new
- Allows app to run immediately
- Clean up imports incrementally

**Option C: AI-Assisted Migration**
- GMF agent analyzes import patterns
- Generates batch update commands
- Validates no broken imports remain

### Phase 4: Validation
1. TypeScript compilation passes
2. All tests pass
3. App runs without import errors
4. No `@/old-path/` references remain

### Phase 5: Cleanup
1. Remove old folders (if using parallel migration)
2. Update documentation
3. Remove any temporary path aliases

---

## Import Path Strategies

### Strategy 1: Absolute Paths with Alias
```typescript
// tsconfig.json
{
  "compilerOptions": {
    "paths": {
      "@/*": ["./*"]
    }
  }
}

// Usage
import { DraftContext } from '@/src/Draft/_contexts/DraftContext';
```

**Pros:** Clear, refactor-friendly
**Cons:** Longer paths, alias dependency

### Strategy 2: Relative Paths
```typescript
import { DraftContext } from '../../_contexts/DraftContext';
```

**Pros:** No alias configuration needed
**Cons:** Fragile when files move, deep nesting gets ugly

### Strategy 3: Barrel Exports (index.ts)
```typescript
// src/Draft/index.ts
export { DraftContext } from './_contexts/DraftContext';
export { useDraft } from './_hooks/useDraft';

// Usage
import { DraftContext, useDraft } from '@/src/Draft';
```

**Pros:** Clean imports, encapsulation
**Cons:** Circular dependency risk, must maintain barrel files

### GMF Recommendation
Use **absolute paths with alias** (`@/src/...`) for:
- Cross-feature imports
- Imports from `_shared/`
- Navigation imports

Use **relative paths** for:
- Within-feature imports (same feature folder)
- Sibling file references

---

## Common Reorganization Scenarios

### Scenario: Moving Shared Styles
```
# Before
src/views/_shared/_styles/ButtonStyles.ts

# After  
src/_shared/_views/_styles/ButtonStyles.ts

# Import change
- import { ButtonStyles } from '@/src/views/_shared/_styles';
+ import { ButtonStyles } from '@/src/_shared/_views/_styles';
```

### Scenario: Promoting Feature-Local to Shared
When a hook/context becomes used by multiple features:
```
# Before (feature-local)
src/Draft/_hooks/useOptimalPageSize.ts

# After (promoted to shared)
src/_shared/_hooks/useOptimalPageSize.ts
```

### Scenario: Splitting Monolithic Feature
When a feature grows too large:
```
# Before
src/TeamPortal/
├── RosterScreen.tsx
├── PlayersScreen.tsx
├── LeaguePortal.tsx

# After
src/TeamPortal/
├── Roster/
│   ├── _views/_screens/RosterScreen.tsx
├── Players/
│   ├── _views/_screens/PlayersScreen.tsx
├── LeaguePortal/
│   ├── _views/_screens/LeaguePortal.tsx
```

---

## Import Path Audit Commands

### Find all imports from old paths
```bash
# Find @/src-OLD/ imports (should be 0 after migration)
grep -r "@/src-OLD/" src/ --include="*.ts" --include="*.tsx" -l

# Find @/src2/ imports (should be 0 after renaming)
grep -r "@/src2/" src/ --include="*.ts" --include="*.tsx" -l

# Count broken imports
grep -r "@/src-OLD/" src/ --include="*.ts" --include="*.tsx" -c | awk -F: '{sum += $2} END {print sum}'
```

### Validate no broken relative paths
```bash
# TypeScript will catch these during compilation
npx tsc --noEmit
```

---

## Checklist: Before Starting Reorganization

- [ ] Document current folder structure
- [ ] Design target folder structure
- [ ] Create migration plan with path mappings
- [ ] Ensure clean git state (commit or stash changes)
- [ ] Run tests to establish baseline
- [ ] Communicate with team if applicable

## Checklist: After Reorganization

- [ ] All `@/old-path/` references updated
- [ ] TypeScript compiles without errors
- [ ] All tests pass
- [ ] App runs correctly
- [ ] Documentation updated
- [ ] Old folders removed (if applicable)
- [ ] Git history preserved for moved files
- [ ] **Architecture diagrams regenerated** (see below)

---

## Related GMF Commands

| Command | When to Use |
|---------|-------------|
| `/gmf-plan` | Plan a reorganization before executing |
| `/gmf-client-chore` | Execute client-side file reorganization |
| `/gmf-tooling` | Update GMF docs about reorganization patterns |

---

## Post-Reorganization: Regenerate Architecture Diagrams

After completing a reorganization, update the visual architecture diagrams to reflect the new structure.

### Diagram Types

| Diagram | Description | File |
|---------|-------------|------|
| Treemap | Nested rectangles showing file sizes | `*-treemap.svg` |
| Sunburst | Radial/concentric circle hierarchy | `*-diagram.svg` |
| Tree | Dendrogram/hierarchical tree | `*-tree.svg` |
| Bubble Pack | Circle packing with labels | `*-bubble.svg` |

### Client-Only Diagram Regeneration

When reorganizing **only the client** (`<client-root>/src/`), regenerate only client diagrams:

```bash
# Regenerate client diagrams
node resources/scripts/generate-diagrams.mjs

# Or for custom circle-packing diagrams
node resources/scripts/generate-custom-diagrams.mjs
```

**Client diagrams to update:**
- `client-diagram.svg` - Sunburst view
- `client-tree.svg` - Tree hierarchy
- `client-treemap.svg` - Treemap view

**Do NOT regenerate server diagrams** if server structure hasn't changed.

### Diagram Location

All diagrams are stored in:
```
resources/VisualAppArchitectureDiagrams/
├── Keepers/      # Current/approved diagrams
└── ToUpdate/     # Working drafts before promotion
```

### Diagram Generation Rules

The generation scripts follow these established patterns:
1. **Consistent colors** - Feature folders use the same accent color
2. **Exclusions** - `__tests__`, `node_modules`, config files are excluded
3. **Depth limits** - Reasonable depth to keep diagrams readable
4. **Labels** - Strips file extensions for cleaner display

---

## Evolution Notes

This document captures learnings from active reorganization work. Key insights:

1. **Physical moves without import updates** create a broken state - plan for both together
2. **240+ broken imports** is a signal that reorganization was incomplete
3. **Parallel old/new folders** (src-OLD, src) allow rollback but require import discipline
4. **Underscore prefix convention** makes feature vs infrastructure visually clear
5. **Navigation is infrastructure** - always centralize, never feature-localize
6. **Diagrams must be regenerated** after reorganization to keep visual documentation accurate
