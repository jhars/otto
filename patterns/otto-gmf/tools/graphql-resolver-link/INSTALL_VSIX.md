# Install Extension from VSIX

## Step 1: Install the VSIX Package

1. Open Cursor
2. Press `Cmd+Shift+X` to open Extensions panel
3. Click the "..." menu (three dots) at the top right
4. Select "Install from VSIX..."
5. Navigate to: `/Users/newmac/dev/laxapp/LaxFan-Platform/graphql-resolver-link/`
6. Select `graphql-resolver-link-0.0.1.vsix`
7. Click "Install"

## Step 2: Reload Cursor

After installation, Cursor should prompt you to reload. If not:
- Press `Cmd+Shift+P`
- Type "Developer: Reload Window"
- Press Enter

## Step 3: Verify Installation

1. You should see a notification: "GraphQL Resolver Link extension activated!"
2. Open `server/src/graphql/LiveDraft/queries.mts`
3. Look for CodeLens links above GraphQL fields (like `🔗 Go to resolver: getDraftByLeagueId`)
4. Click the link to navigate to the resolver

## Troubleshooting

If the extension still doesn't work:
- Check Extensions panel - is "GraphQL Resolver Link" listed?
- Check Output panel → "Log (Extension Host)" for errors
- Check Developer Tools console for `[GraphQL Resolver Link]` messages
