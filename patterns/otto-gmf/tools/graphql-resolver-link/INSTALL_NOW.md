# Install GraphQL Resolver Link Extension

## Quick Install Steps:

1. **Open Cursor Extensions Panel:**
   - Press `Cmd+Shift+X` (or View → Extensions)

2. **Install from VSIX:**
   - Click the "..." (three dots) menu at the top-right of Extensions panel
   - Select "Install from VSIX..."
   - Navigate to: `/Users/newmac/dev/laxapp/LaxFan-Platform/graphql-resolver-link/`
   - Select: `graphql-resolver-link-0.0.1.vsix`
   - Click "Install"

3. **Reload Cursor:**
   - Cursor should prompt you to reload
   - Or press `Cmd+Shift+P` → "Developer: Reload Window"

4. **Verify it's working:**
   - You should see notification: "GraphQL Resolver Link extension activated!"
   - Open `server/src/graphql/LiveDraft/queries.mts`
   - Look for clickable links above GraphQL fields: `🔗 Go to resolver: getDraftByLeagueId`
   - Click the link to navigate to the resolver!

## VSIX File Location:
`/Users/newmac/dev/laxapp/LaxFan-Platform/graphql-resolver-link/graphql-resolver-link-0.0.1.vsix`
