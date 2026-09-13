# GMF Style Architecture

> Universal style system patterns for GMF framework applications (React Native + GraphQL + TypeScript)

## Overview

The GMF style architecture follows a **token-based design system** with clear separation between:
- **Universal tokens** - Colors, spacing, typography that apply everywhere
- **Semantic colors** - Action colors (success, warning, destructive) consistent across themes
- **Domain-specific palettes** - Theme variations (e.g., league-specific colors in sports apps)
- **Component styles** - Reusable patterns (cards, lists, chips, avatars)
- **Feature styles** - Screen/component-specific styling

---

## Directory Structure

```
src/
├── _shared/
│   └── _views/
│       └── _styles/
│           ├── index.ts              # Re-exports all shared styles
│           ├── DesignTokens.ts       # Universal tokens (colors, spacing, typography)
│           ├── GlobalStyles.ts       # Domain palettes + semantic colors
│           │
│           │   # Universal Component Styles
│           ├── AvatarStyles.ts
│           ├── ButtonStyles.ts
│           ├── CardStyles.ts
│           ├── ChipStyles.ts
│           ├── ContainerStyles.ts
│           ├── HeaderStyles.ts
│           ├── InputStyles.ts
│           ├── ListStyles.ts
│           ├── ModalStyles.ts
│           └── RowStyles.ts
│
├── _navigation/
│   └── navStyles.tsx                 # Navigation-specific styles
│
└── [FeatureFolder]/
    └── _views/
        └── _styles/
            └── [FeatureName]Styles.ts  # Feature-specific styles
```

---

## Token Hierarchy

### 1. Design Tokens (`DesignTokens.ts`)

The foundation layer - primitive values that never reference other tokens.

```typescript
// Colors (light/dark mode variants)
export const getUniversalColors = (isDarkMode = true) => ({
  background: isDarkMode ? "#1C1B1F" : "#FAFAFA",
  surface: isDarkMode ? "#2B2930" : "#FFFFFF",
  onSurface: isDarkMode ? "#E6E1E5" : "#1A1A1A",
  // ...
});

// Spacing (8px grid)
export const SPACING = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

// Typography
export const FONT_SIZE = { xs: 10, sm: 12, md: 14, lg: 16, xl: 18, xxl: 20 };
export const FONT_WEIGHT = { regular: "400", medium: "500", bold: "700" };

// Border radius
export const RADIUS = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20 };

// Sizing
export const SIZING = { avatarSm: 32, avatarMd: 48, rowHeight: 56 };
```

### 2. Semantic Colors (`GlobalStyles.ts`)

Action colors that have meaning across the app - same everywhere regardless of theme.

```typescript
export const getSemanticColors = (isDarkMode = false) => ({
  destructive: "#C41E3A",      // Delete, reject, stop
  success: "#1B7340",          // Accept, confirm, add
  warning: "#9A5700",          // Cancel, pause, caution
  neutral: "#4A4458",          // Disabled states
  // + onDestructive, onSuccess, etc. for text colors
});
```

### 3. Domain Palettes (`GlobalStyles.ts`)

Theme variations specific to the app's domain (e.g., league colors, brand themes).

```typescript
export const globalColors = (theme: string, isDarkMode = false) => ({
  primary: "#FFD700",          // Theme primary color
  primaryLight: "#FFF4B8",     // Tinted backgrounds
  primaryDark: "#B8A000",      // Headers/emphasis
  contrast: "#191970",         // Unique contrasting accent
  // ...
});
```

---

## Style File Patterns

### Universal Component Styles

Located in `_shared/_views/_styles/` - used across multiple features.

```typescript
// CardStyles.ts
import { getUniversalColors, SPACING, RADIUS } from "./DesignTokens";

const colors = getUniversalColors(true);

export const CardStyles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
  },
});
```

### Feature-Specific Styles

Located in `[Feature]/_views/_styles/` - only used by that feature.

```typescript
// Draft/_views/_styles/DraftPortalStyles.ts
import { getUniversalColors, SPACING } from "@/src/_shared/_views/_styles";

const colors = getUniversalColors(true);

export const DraftPortalStyles = StyleSheet.create({
  playerCard: { ... },
  statusBar: { ... },
});
```

### Theme-Aware Styles (Function Pattern)

When styles need to vary by theme/domain:

```typescript
// HeaderStyles.ts
export const HeaderStyles = (theme: string) => {
  const themeColors = globalColors(theme);
  
  return StyleSheet.create({
    header: {
      backgroundColor: themeColors.headerColor,
      color: themeColors.onPrimary,
    },
  });
};
```

---

## Import Conventions

### From Shared Styles

```typescript
// Via barrel export (preferred)
import { CardStyles, SPACING, getUniversalColors } from "@/src/_shared/_views/_styles";

// Direct import (when needed)
import { SPACING } from "@/src/_shared/_views/_styles/DesignTokens";
```

### From Feature Styles

```typescript
// Always direct import
import { DraftPortalStyles } from "@/src/Draft/_views/_styles/DraftPortalStyles";
```

---

## Code Smell Detection

### Valid Imports (Component Location → Style Source)

| Component Location | Can Import From |
|-------------------|-----------------|
| `_shared/` | `_shared/_views/_styles/` only |
| `FeatureA/` | `_shared/` OR `FeatureA/_views/_styles/` |
| `_navigation/` | `_shared/` OR `_navigation/navStyles.tsx` |

### Code Smells

```typescript
// ❌ BAD: Feature importing from another feature
import { DraftStyles } from "@/src/Draft/_views/_styles/...";
// (in TeamPortal component)

// ❌ BAD: Hardcoded colors instead of tokens
backgroundColor: "#1C1B1F",  // Should use colors.background

// ❌ BAD: Magic number spacing
padding: 12,  // Should use SPACING.md

// ✅ GOOD: Token-based styling
backgroundColor: colors.surface,
padding: SPACING.md,
```

---

## Dark/Light Mode Support

All color tokens support both modes via the `isDarkMode` parameter:

```typescript
// In component
const isDarkMode = useColorScheme() === 'dark';
const colors = getUniversalColors(isDarkMode);
const semantic = getSemanticColors(isDarkMode);
```

---

## Revertability

Spacing changes include original values in comments for easy rollback:

```typescript
padding: SPACING.sm,                // was: 5
margin: SPACING.lg,                 // was: 15
```

To revert spacing only: replace token references with commented values.
