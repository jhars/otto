# Client Style Organization Conventions

**Created:** January 7, 2026  
**Scope:** `client/src/` style file organization

---

## Overview

This document defines conventions for organizing StyleSheet code in the client codebase. The goal is to centralize styles at the domain-folder level while maintaining clear relationships between style files and their component counterparts.

---

## Core Principle: Domain-Level Style Centralization

Each major domain folder should have a centralized style file that exports styles for all components within that domain. Components import styles from this central file rather than defining them inline or in co-located files.

### Benefits

- **Consistency**: Shared color tokens and spacing values are defined once
- **Maintainability**: Style changes propagate automatically to all consumers
- **Discoverability**: All styles for a domain are in one place
- **Reduced Duplication**: Common patterns aren't repeated across files

---

## Convention by Folder Type

### `_navigation/` Folder

The navigation folder uses `navStyles.tsx` as its central style file.

| File Type | Location | Style Source |
|-----------|----------|--------------|
| Navigator components | `_navigation/navNavigators/*.tsx` | Import from `../navStyles.tsx` |
| View components | `_navigation/navViews/*.tsx` | Import from `../navStyles.tsx` |
| Central styles | `_navigation/navStyles.tsx` | Defines all navigation styles |

**Example Structure:**
```
_navigation/
├── navStyles.tsx                    # Central style definitions
├── navNavigators/
│   ├── DraftPortalTabNavigator.tsx  # Imports from ../navStyles.tsx
│   └── TeamPortalTabNavigator.tsx   # Imports from ../navStyles.tsx
└── navViews/
    ├── navHeader.tsx                # Imports from ../navStyles.tsx
    ├── MainMenuIcon.tsx             # Imports from ../navStyles.tsx
    └── TargetLeagueSelectionBar.tsx # Imports from ../navStyles.tsx
```

**Style Naming Convention:**
```typescript
// navStyles.tsx
export const NavigationStyles = StyleSheet.create({...});  // Core layout
export const NavHeaderStyles = StyleSheet.create({...});   // Component-specific
export const DraftPortalTabStyles = {...};                 // Navigator config
```

### Universal/Shared Styles (`_shared/`)

The `_shared/` folder contains universal, reusable components and their styles. These styles should ONLY be used by components within `_shared/` or by truly cross-cutting concerns.

| File Type | Location | Style Source |
|-----------|----------|--------------|
| Universal components | `_shared/_views/_components/*.tsx` | Import from `../_styles/` |
| Shared screens | `_shared/_views/_screens/*.tsx` | Import from `../_styles/` |
| Universal styles | `_shared/_views/_styles/*.ts` | Defines reusable styles |

**Universal Style Files:**
```
_shared/
├── _views/
│   ├── _components/
│   │   ├── Button.tsx              # Imports from ../_styles/ButtonStyles
│   │   └── Modal.tsx               # Imports from ../_styles/ModalStyles
│   ├── _screens/
│   └── _styles/
│       ├── index.ts                # Re-exports all shared styles
│       ├── ButtonStyles.ts         # Universal button styles
│       ├── ContainerStyles.ts      # Layout container styles
│       ├── GlobalStyles.ts         # App-wide base styles
│       ├── HeaderStyles.ts         # Universal header styles
│       ├── InputStyles.ts          # Form input styles
│       ├── ModalStyles.ts          # Modal/dialog styles
│       └── RowStyles.ts            # List row styles
```

**When to Use Universal Styles:**
- Styles for components that appear across multiple feature domains
- Base typography, spacing, and color tokens
- Layout primitives (containers, rows, grids)

### Domain Feature Folders (`Draft/`, `TeamPortal/`, etc.)

Domain folders use `_styles/` subfolders with domain-specific style files.

| File Type | Location | Style Source |
|-----------|----------|--------------|
| Screen components | `<Domain>/_views/_screens/*.tsx` | Import from `../_styles/<Domain>Styles.ts` |
| Component files | `<Domain>/_views/_components/*.tsx` | Import from `../_styles/<Domain>Styles.ts` |
| Central styles | `<Domain>/_views/_styles/*.ts` | Defines domain styles |

**Example Structure:**
```
Draft/
├── _views/
│   ├── _screens/
│   │   ├── DraftScreen.tsx          # Imports from ../_styles/DraftPortalStyles
│   │   └── DraftRosterScreen.tsx    # Imports from ../_styles/DraftPortalStyles
│   ├── _components/
│   │   ├── PlayerCard.tsx           # Imports from ../_styles/DraftPortalStyles
│   │   └── DraftStatusBar.tsx       # Imports from ../_styles/DraftPortalStyles
│   └── _styles/
│       └── DraftPortalStyles.ts     # Central domain styles
├── _hooks/
└── _contexts/
```

---

## AI Generation Rule: Adjacent Style File Placement

**CRITICAL FOR AI CODE GENERATION:**

When the AI generates a new screen or component, it MUST place the associated styles in an **adjacent `_styles/` directory** - never inline, never in a distant location.

For components in Feature Folders (e.g., `Draft/`, `Commissioner/`, `Players/`, `Home/`, `TeamPortal/`), the AI MUST:

### 1. Identify the Feature Folder Structure

Feature folders under `client/src/` follow this pattern:
```
<FeatureName>/
├── _views/
│   ├── _screens/      # Screen components
│   ├── _components/   # Reusable components
│   └── _styles/       # Style definitions (STYLES GO HERE)
├── _hooks/            # Feature-specific hooks
└── _contexts/         # Feature-specific contexts
```

### 2. Place Styles in the Adjacent `_styles/` Directory

| When generating... | Create/update style file at... |
|-------------------|-------------------------------|
| `Draft/_views/_screens/NewScreen.tsx` | `Draft/_views/_styles/NewScreenStyles.ts` or add to `DraftPortalStyles.ts` |
| `Players/_views/_components/PlayerBio.tsx` | `Players/_views/_styles/PlayerBioStyles.ts` or add to existing domain file |
| `Commissioner/_views/_screens/LeagueSettings.tsx` | `Commissioner/_views/_styles/LeagueSettingsStyles.ts` |

### 3. Naming Convention for Style Files

Choose a contextually-appropriate filename:

| Scenario | File Name Pattern | Example |
|----------|-------------------|---------|
| Styles for a single screen | `<ScreenName>Styles.ts` | `DraftRosterStyles.ts` |
| Styles for a single component | `<ComponentName>Styles.ts` | `PlayerCardStyles.ts` |
| Shared styles across feature | `<FeatureName>Styles.ts` | `DraftPortalStyles.ts` |
| Styles for a sub-feature | `<SubFeatureName>Styles.ts` | `DraftPickSelectionStyles.ts` |

### 4. Do NOT Create Inline Styles

❌ **WRONG:**
```typescript
// In Draft/_views/_screens/NewScreen.tsx
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#1C1B1F' },
});
```

✅ **CORRECT:**
```typescript
// In Draft/_views/_styles/NewScreenStyles.ts
export const NewScreenStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#1C1B1F' },
});

// In Draft/_views/_screens/NewScreen.tsx
import { NewScreenStyles } from '../_styles/NewScreenStyles';
```

### 5. When to Add vs. Create New File

| Condition | Action |
|-----------|--------|
| Feature already has a central style file (e.g., `DraftPortalStyles.ts`) | Add new exports to existing file |
| Component is distinctly different from existing styles | Create new dedicated style file |
| Styles will be shared across multiple components | Create or use shared domain file |
| One-off component with unique styling | Create dedicated `<ComponentName>Styles.ts` |

### 6. Import Path Convention

Screens and components in feature folders use relative imports to the `_styles/` sibling directory:

```typescript
// From _screens/ or _components/
import { MyStyles } from '../_styles/MyStyles';
```

---

## Style File Contents

### StyleSheet Styles (ViewStyle/TextStyle)

For React Native components, use `StyleSheet.create()`:

```typescript
export const NavHeaderStyles = StyleSheet.create({
  container: {
    height: 125,
  },
  screenTitle: {
    fontSize: 20,
    color: 'white',
    fontWeight: '700',
  },
});
```

### Navigator Configuration Objects

React Navigation requires plain objects (not StyleSheet styles) for screen options:

```typescript
export const DraftPortalTabStyles = {
  tabBarStyle: {
    backgroundColor: '#1C1B1F',
    height: 60,
  } as ViewStyle,
  tabBarLabelStyle: {
    fontSize: 12,
    fontWeight: '600',
  } as TextStyle,
  tabBarActiveTintColor: '#D0BCFF',
};
```

### Color Tokens

Define shared color constants at the top of style files:

```typescript
export const DRAFT_PORTAL_COLORS = {
  surface: '#1C1B1F',
  primary: '#D0BCFF',
  onSurfaceVariant: '#CAC4D0',
};
```

---

## Animated/Dynamic Styles (Cannot Extract)

Some styles MUST remain inline because they are computed at runtime. These include:

### Animated.Value.interpolate() Styles

When using React Native's `Animated` API, interpolated values produce dynamic styles that cannot be moved to a static StyleSheet:

```typescript
// This produces a DYNAMIC value - must stay inline
const backgroundColor = pulseAnim.interpolate({
  inputRange: [0, 1],
  outputRange: ['transparent', '#00FF7F'],
});

// CORRECT: Static styles extracted, dynamic backgroundColor inline
<Animated.View style={[MainMenuIconStyles.draftIndicatorContainer, { backgroundColor }]}>
```

### Pattern: Merge Static + Dynamic

When a component has both static and dynamic styles, use array syntax to merge them:

```typescript
// In navStyles.tsx - static portion extracted
export const MainMenuIconStyles = StyleSheet.create({
  draftIndicatorContainer: {
    borderRadius: 3,
    paddingHorizontal: 4,
    marginLeft: 8,
  },
});

// In component - merge static + dynamic
<Animated.View style={[MainMenuIconStyles.draftIndicatorContainer, { backgroundColor }]}>
```

### When to Leave Styles Inline

| Style Type | Extractable? | Reason |
|------------|--------------|--------|
| `Animated.Value.interpolate()` result | ❌ No | Computed at runtime |
| State-derived colors/sizes | ❌ No | Changes based on component state |
| Dynamic calculations | ❌ No | Depends on props/state |
| Static dimensions, colors, padding | ✅ Yes | Constant values |
| Static typography | ✅ Yes | Constant values |

---

## Migration Pattern

When moving inline styles to centralized files:

1. **Identify inline styles** in the component
2. **Create named styles** in the central file with descriptive names
3. **Import and apply** the centralized styles
4. **Remove local StyleSheet.create** blocks from component files
5. **Test** that visual appearance is unchanged

---

## Anti-Patterns to Avoid

| Anti-Pattern | Why It's Bad | Better Approach |
|--------------|--------------|-----------------|
| Inline style objects | Not reusable, harder to maintain | Use centralized StyleSheet |
| Co-located `styles.ts` per component | Fragments style definitions | Use domain-level central file |
| Duplicating color values | Inconsistency risk | Use color token constants |
| StyleSheet in navigator configs | Doesn't work with React Navigation | Use plain objects with type casts |

---

## Style Location Rules & Validation

The rules in this section define where styles MUST be placed relative to their consuming components. This ensures the "adjacent file pattern" for imports is maintained.

### The Adjacent File Pattern

Components should import styles from **adjacent or sibling directories only**:

```
<Feature>/
├── _views/
│   ├── _components/
│   │   └── MyComponent.tsx    ← imports from ../_styles/
│   ├── _screens/
│   │   └── MyScreen.tsx       ← imports from ../_styles/
│   └── _styles/
│       └── MyStyles.ts        ← ADJACENT to consumers
```

This pattern ensures:
- **Locality** - Styles live near their consumers
- **Predictability** - Developers know where to find styles
- **Clean imports** - No deep `../../../` traversals

### Validation: Code Smells That Indicate Rule Violations

These patterns indicate styles are in the WRONG location and should be refactored:

### 🔴 Code Smell #1: Global Style Used by Only One Component

**Symptom:** A style in `_shared/_views/_styles/` is only imported by a single component in one feature folder.

```typescript
// ❌ CODE SMELL: GlobalStyles.ts has "draftPickCard" used ONLY by Draft/PlayerCard.tsx
// _shared/_views/_styles/GlobalStyles.ts
export const GlobalStyles = StyleSheet.create({
  draftPickCard: { ... },  // Only used by ONE component in Draft/
});

// Draft/_views/_components/PlayerCard.tsx
import { GlobalStyles } from '@/src/_shared/_views/_styles/GlobalStyles';
```

**Fix:** Move the style to the feature folder where it's actually used:

```typescript
// ✅ CORRECT: Style lives in the feature folder
// Draft/_views/_styles/DraftPortalStyles.ts
export const DraftPortalStyles = StyleSheet.create({
  pickCard: { ... },
});

// Draft/_views/_components/PlayerCard.tsx
import { DraftPortalStyles } from '../_styles/DraftPortalStyles';
```

### 🔴 Code Smell #2: Cross-Feature Style Import

**Symptom:** A component in one feature folder imports styles from a DIFFERENT feature folder.

```typescript
// ❌ CODE SMELL: Players component imports from Draft styles
// Players/_views/_components/PlayerBio.tsx
import { DraftPortalStyles } from '@/src/Draft/_views/_styles/DraftPortalStyles';
```

**Fix Options:**

| If... | Then... |
|-------|---------|
| Style is truly reusable across features | Move to `_shared/_views/_styles/` |
| Style is specific to the importing component | Copy/create in the importing feature's `_styles/` folder |
| Components share a parent feature | Restructure to share a common ancestor |

```typescript
// ✅ OPTION A: Move to shared if truly universal
// _shared/_views/_styles/PlayerStyles.ts
export const PlayerStyles = StyleSheet.create({
  bioCard: { ... },
});

// ✅ OPTION B: Create local copy in the consuming feature
// Players/_views/_styles/PlayerStyles.ts
export const PlayerStyles = StyleSheet.create({
  bioCard: { ... },
});
```

### 🔴 Code Smell #3: Deeply Nested Cross-Folder Imports

**Symptom:** Import paths traverse multiple directories up and down.

```typescript
// ❌ CODE SMELL: Confusing import path
import { styles } from '../../../OtherFeature/_views/_styles/OtherStyles';
```

**Fix:** Use path aliases and ensure styles are in the correct location:

```typescript
// ✅ CORRECT: Clean path alias, style in appropriate location
import { SharedStyles } from '@/src/_shared/_views/_styles/SharedStyles';
// OR
import { FeatureStyles } from '../_styles/FeatureStyles';
```

### Detection Rule for AI

When reviewing or generating code, check that style imports follow this pattern:

| Component Location | Valid Style Import Sources |
|-------------------|---------------------------|
| `_shared/_views/_components/X.tsx` | `../_styles/` only |
| `<Feature>/_views/_screens/X.tsx` | `../_styles/` or `@/src/_shared/_views/_styles/` |
| `<Feature>/_views/_components/X.tsx` | `../_styles/` or `@/src/_shared/_views/_styles/` |
| `_navigation/navViews/X.tsx` | `../navStyles` only |
| `_navigation/navNavigators/X.tsx` | `../navStyles` only |

**Invalid patterns to flag:**
- `@/src/<FeatureA>/_styles/` imported from `<FeatureB>/`
- `@/src/_shared/_styles/SomeStyle` used by only one component
- Any `../../../` style imports

---

## Related Documentation

- `GMF_FILE_REORGANIZATION.md` - File structure conventions
- `GMF_CODING_VOCABULARY.md` - Code quality terminology


