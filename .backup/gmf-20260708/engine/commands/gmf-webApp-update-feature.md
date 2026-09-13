---
description: Update EXISTING feature code within a webApp
---

# /gmf-webApp-update-feature

Update existing feature code within a webApp in `/webApps`.

## When to Use

Use this command when you need to:

- Modify an existing screen's UI
- Update data fetching in existing hooks
- Add new fields to existing queries
- Refactor existing components
- Fix UI/UX issues in existing features

## Workflow

### Step 1: Identify the Feature

Ask the user:

1. **Which webApp?** (e.g., `<webapp-name>`)
2. **Which feature/screen?** (e.g., `ScrapedDataReview`)
3. **What changes?** (UI update, add data, fix issue, etc.)

### Step 2: Trace the Feature Structure

Locate all related files:

```bash
# Find the feature folder
ls -la webApps/<app-name>/src/<FeatureName>/

# Typical structure:
# _views/_screens/<Feature>Screen.tsx    - Main screen
# _views/_styles/<Feature>Styles.ts      - Styles
# _components/                            - Sub-components
# _hooks/                                 - Data hooks
```

### Step 3: Trace Data Flow (if updating data)

When updating what data is displayed:

1. **Component → Hook → Query → Resolver**

   Trace backwards to find where data originates:

   ```
   Screen uses → useFeatureData hook
   Hook uses → GET_FEATURE_DATA query
   Query calls → featureData resolver
   Resolver fetches → Database via Sequelize
   ```

2. **Identify the gap**:
   - Is data missing in the query? → Add fields to query
   - Is data missing in the resolver? → Update server resolver
   - Is data not displayed? → Update component

### Step 4: Make Server Changes (if needed)

If the data isn't available from the server:

1. **Update Resolver** (`<server-root>/src/graphql/...`)
   - Add includes for related data
   - Add new fields to return type

2. **Run Server Codegen**
   ```bash
   cd <server-root> && npm run codegen
   ```

### Step 5: Update Client Query

Add new fields to the GraphQL query:

```typescript
// webApps/<app-name>/src/API/queries.ts
export const GET_FEATURE_DATA = gql`
  query GetFeatureData($id: ID!) {
    featureData(id: $id) {
      id
      name
      newField # ← Add new fields
      relatedData {
        # ← Add nested data
        id
        value
      }
    }
  }
`;
```

### Step 6: Run Client Codegen

```bash
cd webApps/<app-name> && npm run codegen
```

This generates new types that include the added fields.

### Step 7: Update Component

Use the new data in the component:

```typescript
// Before
<Text>{data.name}</Text>

// After
<Text>{data.name}</Text>
<Text>{data.newField}</Text>
<View>
  {data.relatedData?.map(item => (
    <Text key={item.id}>{item.value}</Text>
  ))}
</View>
```

### Step 8: Update Styles (if needed)

Add new styled components for new UI elements:

```typescript
// <Feature>Styles.ts
export const NewSection = styled.View`
  padding: 12px;
  background-color: ${({ theme }) => theme.colors.surface};
`;

export const NewLabel = styled.Text`
  font-size: 14px;
  color: ${({ theme }) => theme.colors.textSecondary};
`;
```

### Step 9: Verify

```bash
cd webApps/<app-name>

# Check TypeScript
npx tsc --noEmit

# Run the app and test the feature
npm run web
```

## Update Patterns

### Adding Data to Existing Query

**Step-by-step:**

1. Add field to GraphQL query in `src/API/queries.ts`
2. Run codegen: `npm run codegen`
3. Update component to display new field
4. Update styles if needed

### Modifying UI Layout

1. Update the screen file in `_views/_screens/`
2. Add/modify styled components in `_views/_styles/`
3. Extract reusable parts to `_components/` if needed

### Refactoring Components

When splitting a large component:

1. Create new file in `_components/`
2. Move JSX and props to new component
3. Import and use in parent
4. Move related styles or create new style file

### Updating Hook Logic

When changing data fetching:

1. Update the hook in `_hooks/`
2. Ensure types match the query
3. Update skip conditions if needed
4. Test loading/error states

## Common Issues

### Type Errors After Query Update

```bash
# Regenerate types
npm run codegen

# Clear TypeScript cache
rm -rf node_modules/.cache
npx tsc --noEmit
```

### Data Not Appearing

1. Check Network tab in browser DevTools
2. Verify query returns expected data
3. Check if hook is skipping (null input?)
4. Verify component is using correct data path

### Style Changes Not Reflecting

```bash
# Clear Metro cache
npm run web -- --clear
```

## Related Commands

- `/gmf-webApp-new-feature` - Create new features
- `/gmf-webApp` - General webApp maintenance
- `/gmf-debug-webApp` - Debug webApp issues
- `/gmf-fullstack` - For server-side changes

## Related Documentation

- [GMF WebApp Architecture](../docs/GMF_WEBAPP_ARCHITECTURE.md)
- [GMF Fullstack Workflow](../docs/GMF_FULLSTACK_WORKFLOW.md)
- [GMF Coding Vocabulary](../docs/GMF_CODING_VOCABULARY.md)
