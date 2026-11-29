# Debugging GraphQL Resolver Link in Cursor

## How to Access Extension Logs

### Method 1: Developer Tools Console
1. In Cursor, go to **Help** → **Toggle Developer Tools** (or press `Cmd+Option+I` on macOS)
2. Click on the **Console** tab
3. Look for messages starting with `[GraphQL Resolver Link]`

### Method 2: Output Panel
1. In Cursor, go to **View** → **Output** (or press `Cmd+Shift+U` on macOS)
2. In the dropdown at the top right of the Output panel, select **Log (Extension Host)**
3. Look for messages from the extension

## Testing the Extension

1. **Restart Cursor** completely (quit and reopen) to ensure the extension loads
2. Open a GraphQL schema file (e.g., `server/src/graphql/LiveDraft/queries.mts`)
3. Click on a field name inside the `#graphql` template literal (e.g., `getDraftByLeagueId`)
4. Press **Cmd+Click** (or right-click → "Go to Definition")
5. Check the console/output for debug messages

## What to Look For

The extension will log:
- When `provideDefinition` is called
- The field name it found
- The field type (queries/mutations/subscriptions)
- Whether it found the resolver
- The path to the resolver file

## Workspace Requirements

**You do NOT need a workspace for the extension to work!**

The extension works by:
1. Searching upward from the current file's directory to find GraphQL files
2. Looking for `resolvers.mts` in the same directory as your schema file
3. Only using workspace folders as a fallback (optional)

So you can:
- Open a single file without a workspace
- Have any workspace root (e.g., `production` or `server`)
- Work with files in subdirectories

As long as you have a file open, the extension will work!

## Common Issues

**Extension not loading:**
- Make sure the symlink exists: `ls -la ~/Library/Application\ Support/Cursor/User/extensions/ | grep graphql`
- Make sure the extension is compiled: `ls out/extension.js` in the extension directory
- Restart Cursor completely

**"Go to Definition" not working:**
- Make sure you're clicking on a field name (not a type name)
- Make sure you're inside a `#graphql` template literal
- Check the console for error messages
- Verify that `resolvers.mts` exists in the same directory as your schema file

**Path issues:**
- The extension searches upward from the current file, so it should work regardless of workspace root
- If you see path-related errors in the console, share them for debugging



