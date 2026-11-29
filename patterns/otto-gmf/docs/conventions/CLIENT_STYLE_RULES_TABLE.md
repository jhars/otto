# Client Style Rules Table

**Created:** January 6, 2026  
**Scope:** Style file placement and import rules for `client/src/`

---

## Quick Reference: Where to Place Styles

| Component Location | Style File Location | Import Pattern |
|--------------------|---------------------|----------------|
| `_shared/_views/_components/X.tsx` | `_shared/_views/_styles/XStyles.ts` | `import { XStyles } from '../_styles/XStyles';` |
| `_shared/_views/_screens/X.tsx` | `_shared/_views/_styles/XStyles.ts` | `import { XStyles } from '../_styles/XStyles';` |
| `<Feature>/_views/_components/X.tsx` | `<Feature>/_views/_styles/XStyles.ts` | `import { XStyles } from '../_styles/XStyles';` |
| `<Feature>/_views/_screens/X.tsx` | `<Feature>/_views/_styles/XStyles.ts` | `import { XStyles } from '../_styles/XStyles';` |
| `_navigation/navViews/X.tsx` | `_navigation/navStyles.tsx` | `import { XStyles } from '../navStyles';` |
| `_navigation/navNavigators/X.tsx` | `_navigation/navStyles.tsx` | `import { XStyles } from '../navStyles';` |

---

## AI Generation Rules

### Rule 1: Adjacent File Pattern

**When generating a component, place its styles in the adjacent `_styles/` directory.**

```
✅ CORRECT
<Feature>/_views/_components/PlayerCard.tsx
<Feature>/_views/_styles/PlayerCardStyles.ts

❌ WRONG
<Feature>/_views/_components/PlayerCard.tsx
<Feature>/_views/_components/PlayerCardStyles.ts  ← co-located (bad)
```

### Rule 2: Naming Conventions

| Scenario | File Name | Export Name |
|----------|-----------|-------------|
| Single component | `<ComponentName>Styles.ts` | `<ComponentName>Styles` |
| Single screen | `<ScreenName>Styles.ts` | `<ScreenName>Styles` |
| Shared domain styles | `<FeatureName>Styles.ts` | `<FeatureName>Styles` |
| Navigation styles | `navStyles.tsx` | `<ComponentName>Styles` |

### Rule 3: When to Create vs. Add to Existing

| Condition | Action |
|-----------|--------|
| Feature has no style file yet | Create `<FeatureName>Styles.ts` |
| Component has distinct styling domain | Create `<ComponentName>Styles.ts` |
| Styles are tightly coupled to existing domain | Add exports to existing file |
| Color tokens shared across feature | Add to feature's main style file |

### Rule 4: Never Create Inline Styles

```typescript
// ❌ WRONG - inline StyleSheet in component
const MyComponent = () => {
  return <View style={styles.container} />;
};
const styles = StyleSheet.create({ container: { flex: 1 } });

// ✅ CORRECT - import from adjacent _styles/
import { MyComponentStyles } from '../_styles/MyComponentStyles';
const MyComponent = () => {
  return <View style={MyComponentStyles.container} />;
};
```

---

## Animated/Dynamic Style Rules

### Rule 5: Keep Animated Values Inline

Styles computed at runtime MUST stay inline in the component.

```typescript
// Dynamic value - MUST stay inline
const backgroundColor = pulseAnim.interpolate({
  inputRange: [0, 1],
  outputRange: ['transparent', '#00FF7F'],
});

// Merge pattern: static styles from file + dynamic inline
<Animated.View style={[StaticStyles.container, { backgroundColor }]} />
```

### Rule 6: Extractable vs. Non-Extractable

| Style Type | Extractable? | Reason |
|------------|--------------|--------|
| Static dimensions, colors, padding | ✅ Yes | Constant values |
| Static typography | ✅ Yes | Constant values |
| `Animated.Value.interpolate()` result | ❌ No | Computed at runtime |
| State-derived colors/sizes | ❌ No | Changes based on state |
| Dynamic calculations from props | ❌ No | Depends on props |

---

## Valid Import Sources

### Rule 7: Import Source Constraints

| Component Location | Valid Style Sources | Invalid Sources |
|-------------------|---------------------|-----------------|
| `_shared/_views/*` | `../_styles/` only | Any feature folder |
| `<FeatureA>/_views/*` | `../_styles/` OR `@/src/_shared/_views/_styles/` | `<FeatureB>/_styles/` |
| `_navigation/*` | `../navStyles` only | Any other location |

---

## Code Smell Detection

### Smell 1: Global Style Used by One Component

**Symptom:** Style in `_shared/_views/_styles/` imported by only ONE component in a feature folder.

**Fix:** Move the style to that feature's `_styles/` directory.

### Smell 2: Cross-Feature Style Import

**Symptom:** Component in `<FeatureA>/` imports from `<FeatureB>/_styles/`.

**Fix:** 
- If truly universal → Move to `_shared/_views/_styles/`
- If feature-specific → Copy to consuming feature's `_styles/`

### Smell 3: Deep Path Traversal

**Symptom:** Import paths like `../../../OtherFeature/_views/_styles/`.

**Fix:** Use path alias `@/src/` and relocate styles appropriately.

---

## Feature Folder Structure Reference

```
<FeatureName>/
├── _contexts/              # Feature-specific React contexts
├── _helpers/               # Utility functions
├── _hooks/                 # Custom hooks
└── _views/
    ├── _components/        # Reusable components
    │   └── MyComponent.tsx     ← imports from ../_styles/
    ├── _screens/           # Screen components
    │   └── MyScreen.tsx        ← imports from ../_styles/
    └── _styles/            # STYLES GO HERE
        ├── MyComponentStyles.ts
        ├── MyScreenStyles.ts
        └── <FeatureName>Styles.ts  # Shared domain styles
```

---

## Navigation Folder Structure Reference

```
_navigation/
├── navStyles.tsx           # ALL navigation styles centralized here
├── navNavigators/
│   └── *.tsx               ← imports from ../navStyles
└── navViews/
    └── *.tsx               ← imports from ../navStyles
```

---

## Related Documentation

- [CLIENT_STYLE_ORGANIZATION.md](CLIENT_STYLE_ORGANIZATION.md) - Full style organization guide
- [GMF_FILE_REORGANIZATION.md](GMF_FILE_REORGANIZATION.md) - File structure conventions
- [GMF_CODING_VOCABULARY.md](GMF_CODING_VOCABULARY.md) - Code quality terminology
