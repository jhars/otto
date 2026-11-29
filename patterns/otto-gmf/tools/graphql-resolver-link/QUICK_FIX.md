# Quick Fix: Enable the Extension

The extension should load automatically, but if it's not working, try these steps:

## Step 1: Verify Extension is Installed

Check if the symlink exists:
```bash
ls -la ~/Library/Application\ Support/Cursor/User/extensions/ | grep graphql
```

You should see: `graphql-resolver-link -> /Users/newmac/dev/laxapp/LaxFan-Platform/server/graphql-resolver-link`

## Step 2: Reload Cursor Window

1. Press `Cmd+Shift+P` to open Command Palette
2. Type "Developer: Reload Window"
3. Press Enter

OR

1. Quit Cursor completely (`Cmd+Q`)
2. Reopen Cursor

## Step 3: Check if Extension is Active

1. Open Developer Tools: `Cmd+Option+I` (or Help → Toggle Developer Tools)
2. Go to Console tab
3. Look for: `GraphQL Resolver Link extension is now active`

If you see that message, the extension is loaded!

## Step 4: Test It

1. Open `server/src/graphql/LiveDraft/queries.mts`
2. Click on `getDraftByLeagueId` (the field name)
3. Press `Cmd+Click` (or right-click → "Go to Definition")
4. It should jump to the resolver in `resolvers.mts`

## If Still Not Working

Check the console for error messages. The extension will log:
- `[GraphQL Resolver Link] provideDefinition called...` - when you click
- `[GraphQL Resolver Link] Template literal found...` - if it detects GraphQL
- `[GraphQL Resolver Link] Found field name: ...` - if it finds the field
- `[GraphQL Resolver Link] Found resolver at: ...` - if it finds the resolver

Share any error messages you see!
