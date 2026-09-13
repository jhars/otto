---
description: Create NEW feature code within an existing webApp (React components, pages, hooks)
---

# /gmf-webApp-new-feature

Create new feature code within an existing webApp in `/webApps`.

## When to Use

Use this command when you need to:

- Add a new screen/page to an existing webApp
- Create new React components
- Add new GraphQL queries/mutations
- Build new hooks for data fetching
- Implement new UI sections

## Workflow

### Step 1: Gather Requirements

Ask the user:

1. **Which webApp?** (e.g., `<webapp-name>`)
2. **Feature name** (PascalCase, e.g., `PlayerStats`, `GameDetail`)
3. **Feature type**:
   - Screen (full page with navigation)
   - Component (reusable UI element)
   - Hook (data fetching/logic)
   - All of the above

### Step 2: Create Feature Structure

For a complete feature (Screen + Components + Hooks):

```
webApps/<app-name>/src/<FeatureName>/
├── _views/
│   ├── _screens/
│   │   └── <FeatureName>Screen.tsx    # Main screen
│   └── _styles/
│       └── <FeatureName>Styles.ts     # Styled components
├── _components/
│   └── <ComponentName>.tsx             # Feature components
└── _hooks/
    └── use<FeatureName>.ts             # Data hooks
```

### Step 3: Implement GraphQL Layer

1. **Add Query to API folder**
   - File: `webApps/<app-name>/src/API/queries.ts`

   ```typescript
   export const GET_FEATURE_DATA = gql`
     query GetFeatureData($id: ID!) {
       featureData(id: $id) {
         id
         name
         # ... fields
       }
     }
   `;
   ```

2. **Run Codegen**

   ```bash
   cd webApps/<app-name> && npm run codegen
   ```

3. **Create Hook**
   - File: `webApps/<app-name>/src/<Feature>/_hooks/use<Feature>.ts`

   ```typescript
   import { useQuery } from "@apollo/client";
   import { GET_FEATURE_DATA } from "../../API/queries";
   import {
     GetFeatureDataQuery,
     GetFeatureDataQueryVariables,
   } from "../../_generated/graphql";

   export function useFeatureData(id: string | null | undefined) {
     const { loading, error, data, refetch } = useQuery<
       GetFeatureDataQuery,
       GetFeatureDataQueryVariables
     >(GET_FEATURE_DATA, {
       variables: { id: id! },
       skip: !id,
     });

     return {
       loading,
       error,
       data: data?.featureData ?? null,
       refetch,
     };
   }
   ```

### Step 4: Create Screen Component

```typescript
// <Feature>Screen.tsx
import React from 'react';
import { View, Text } from 'react-native';
import { useFeatureData } from '../_hooks/useFeatureData';
import * as S from '../_styles/<Feature>Styles';

export function FeatureScreen() {
  const { loading, error, data } = useFeatureData(someId);

  if (loading) return <S.LoadingContainer><Text>Loading...</Text></S.LoadingContainer>;
  if (error) return <S.ErrorContainer><Text>Error: {error.message}</Text></S.ErrorContainer>;
  if (!data) return null;

  return (
    <S.Container>
      <S.Header>
        <S.Title>{data.name}</S.Title>
      </S.Header>
      <S.Content>
        {/* Feature content */}
      </S.Content>
    </S.Container>
  );
}
```

### Step 5: Create Styles

```typescript
// <Feature>Styles.ts
import styled from "styled-components/native";

export const Container = styled.View`
  flex: 1;
  background-color: ${({ theme }) => theme.colors.background};
`;

export const Header = styled.View`
  padding: 16px;
  border-bottom-width: 1px;
  border-bottom-color: ${({ theme }) => theme.colors.border};
`;

export const Title = styled.Text`
  font-size: 24px;
  font-weight: bold;
  color: ${({ theme }) => theme.colors.text};
`;

export const Content = styled.View`
  flex: 1;
  padding: 16px;
`;

export const LoadingContainer = styled.View`
  flex: 1;
  justify-content: center;
  align-items: center;
`;

export const ErrorContainer = styled.View`
  flex: 1;
  justify-content: center;
  align-items: center;
  padding: 20px;
`;
```

### Step 6: Add Navigation (if Screen)

Update the navigation configuration:

- File: `webApps/<app-name>/src/_navigation/DrawerNavigator.tsx`

```typescript
import { FeatureScreen } from '../<Feature>/_views/_screens/FeatureScreen';

// Add to drawer items
<Drawer.Screen
  name="FeatureName"
  component={FeatureScreen}
  options={{
    drawerLabel: 'Feature Label',
    title: 'Feature Title',
  }}
/>
```

### Step 7: Verify

```bash
cd webApps/<app-name>

# Check TypeScript
npx tsc --noEmit

# Start the app
npm run web
```

## Key Patterns

### Hook Pattern (Elegant Null-Safety)

```typescript
export function useFeature(id: string | null | undefined) {
  const { loading, error, data } = useQuery(QUERY, {
    variables: { id: id! },
    skip: !id, // Auto-skip when null/undefined
  });
  return { loading, error, data: data?.feature ?? null };
}
```

### Screen Organization

- One screen per feature area
- Components go in `_components/`
- Hooks go in `_hooks/`
- Styles go in `_styles/`

### Type Safety

Always use generated types from codegen:

```typescript
import { GetFeatureQuery } from "../../_generated/graphql";
type FeatureData = NonNullable<GetFeatureQuery["feature"]>;
```

## Related Commands

- `/gmf-webApp-update-feature` - Update existing features
- `/gmf-webApp` - General webApp maintenance
- `/gmf-debug-webApp` - Debug webApp issues
- `/gmf-fullstack` - For server-side changes

## Related Documentation

- [GMF WebApp Architecture](../docs/GMF_WEBAPP_ARCHITECTURE.md)
- [GMF Fullstack Workflow](../docs/GMF_FULLSTACK_WORKFLOW.md)
- [GMF Coding Vocabulary](../docs/GMF_CODING_VOCABULARY.md)
