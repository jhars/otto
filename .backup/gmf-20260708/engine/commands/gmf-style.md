---
description: Update styles and layout of client screens/components (no functional changes)
---

# /gmf-style - Style & Layout Updates Only

This command is for **purely aesthetic and stylistic updates** to client screens and components. No functional changes are permitted.

## What This Command IS For

- Updating colors, fonts, spacing, margins, padding
- Adjusting layout (flexbox, alignment, positioning)
- Modifying component visual appearance
- Updating design tokens usage
- Fixing visual inconsistencies
- Applying dark mode / light mode styling
- Adjusting responsive behavior
- Animation and transition styling

## What This Command IS NOT For

- Adding new data fetching (queries, mutations, subscriptions)
- Modifying business logic or state management
- Adding new props that change component behavior
- Updating GraphQL schemas or resolvers
- Creating new hooks or contexts
- Adding navigation or routing changes
- Any server-side changes

## Boundary Check

Before making any change, verify it is purely stylistic:

| Allowed | NOT Allowed |
|---------|-------------|
| `style={{ color: 'white' }}` | `onPress={() => ...}` |
| `StyleSheet.create({...})` | `useState`, `useEffect` |
| Updating `*Styles.ts` files | Updating `*Context.tsx` files |
| Design token changes | Query/mutation changes |
| Layout restructuring (View nesting) | Adding new data props |

## Warning Protocol

If a requested change involves:
- GraphQL queries/mutations
- Context or state updates
- New props beyond styling
- Server-side changes
- Navigation logic

**STOP and warn the user:**

> ⚠️ **Style Boundary Warning**
> 
> The requested change involves [functional update type]. This goes beyond style/layout updates.
> 
> Options:
> 1. Continue with style-only portion of the request
> 2. Switch to `/gmf-client-ui-update` for functional + style changes
> 3. Switch to `/gmf-fullstack-chore` if server changes are needed

## Key Directories

- `<client-root>/src/_shared/_views/_styles/` - Shared style files
- `<client-root>/src/*/_views/_styles/` - Feature-specific styles
- `<client-root>/src/_shared/_views/_styles/DesignTokens.ts` - Design tokens
- `<client-root>/src/_shared/_views/_styles/GlobalStyles.ts` - Global/league colors

## Workflow

1. **Identify** the component(s) or screen(s) to style
2. **Read** the current styling to understand structure
3. **Verify** the changes are purely stylistic (no functional updates)
4. **Apply** style changes using existing design tokens where possible
5. **Check** for consistency with the GMF Style Architecture (dark mode first)

## Style Architecture Reference

- **Background**: Unified dark charcoal (`#1C1B1F`) for all leagues
- **Accent Colors**: League-specific (PLL: Gold, NLL: Orange, NCAA: Blue)
- **Neutral**: Midnight Blue (`#191970`) for universal accents
- **Text**: `onBackground` for primary text, `onAccent` for text on colored elements

---

What style or layout update would you like to make?
