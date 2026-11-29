# Troubleshooting: Extension Not Working

## Check Console Messages

In the Developer Tools console (`Cmd+Option+I`), filter for "GraphQL" to see only our extension's messages.

You should see:
1. ✅ `GraphQL Resolver Link extension is now active` - Extension loaded
2. ✅ `GraphQL Resolver Link: Definition and reference providers registered` - Providers registered
3. ❓ `[GraphQL Resolver Link] provideDefinition called...` - When you click (THIS IS THE KEY ONE)

## If You Don't See "provideDefinition called"

This means the TypeScript language server is handling the request first. Try:

1. **Use F12 instead of Cmd+Click:**
   - Place cursor on `getDraftByLeagueId`
   - Press `F12` (Go to Definition)
   - Check console

2. **Check if TypeScript is providing a definition:**
   - If TypeScript finds a definition, it might not call our extension
   - Try clicking on a field name that TypeScript definitely won't recognize

3. **Try right-click → "Go to Definition":**
   - Sometimes this triggers different behavior

## If You See "provideDefinition called" but it's not working

Check the subsequent messages:
- `Template literal found` - Should be YES
- `Found field name: getDraftByLeagueId` - Should show the field name
- `Looking for resolver in directory: ...` - Should show the correct path
- `Found resolver file: ...` - Should find resolvers.mts
- `Found queries block` - Should find the queries object
- `Found field getDraftByLeagueId` - Should find the function

## Quick Test

1. Open `server/src/graphql/LiveDraft/queries.mts`
2. Click on `getDraftByLeagueId` (the field name, not `Draft` or `Int`)
3. Press `F12`
4. Filter console for "GraphQL"
5. Share ALL messages you see











