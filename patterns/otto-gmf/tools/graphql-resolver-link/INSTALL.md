# Quick Installation Guide

## Recommended: Install via Symlink (Fastest)

This method creates a symbolic link so VSCode/Cursor can use the extension directly from this folder. Any changes you make will be reflected after reloading the editor.

### For VS Code (macOS/Linux):
```bash
# From the graphql-resolver-link directory
ln -sf "$(pwd)" ~/.vscode/extensions/graphql-resolver-link
```

### For VS Code (Windows PowerShell as Administrator):
```powershell
# From the graphql-resolver-link directory
New-Item -ItemType SymbolicLink -Path "$env:USERPROFILE\.vscode\extensions\graphql-resolver-link" -Target (Get-Location)
```

### For Cursor (macOS):
```bash
# From the graphql-resolver-link directory
mkdir -p ~/Library/Application\ Support/Cursor/User/extensions
ln -sf "$(pwd)" ~/Library/Application\ Support/Cursor/User/extensions/graphql-resolver-link
```

### For Cursor (Windows):
```powershell
# From the graphql-resolver-link directory
$cursorExtPath = "$env:APPDATA\Cursor\User\extensions"
New-Item -ItemType Directory -Force -Path $cursorExtPath
New-Item -ItemType SymbolicLink -Path "$cursorExtPath\graphql-resolver-link" -Target (Get-Location)
```

### For Cursor (Linux):
```bash
# From the graphql-resolver-link directory
mkdir -p ~/.config/Cursor/User/extensions
ln -sf "$(pwd)" ~/.config/Cursor/User/extensions/graphql-resolver-link
```

After creating the symlink, **restart VS Code/Cursor** and the extension will be active!

---

## Alternative: Package and Install

If you prefer a packaged installation:

1. Install the packaging tool (one-time):
   ```bash
   npm install -g @vscode/vsce
   ```

2. Package the extension:
   ```bash
   vsce package
   ```

3. Install in VSCode:
   - Open VSCode
   - Go to Extensions (Cmd+Shift+X or Ctrl+Shift+X)
   - Click the "..." menu at top-right
   - Select "Install from VSIX..."
   - Choose `graphql-resolver-link-0.0.1.vsix`

---

## Verify Installation

1. Restart VS Code/Cursor after installation
2. Open any GraphQL schema file (e.g., `src/graphql/Users/queries.mts`)
3. Cmd+Click (or Ctrl+Click) on a field name like `user` or `messages`
4. You should jump to the resolver implementation!

**For Cursor users:** Make sure the extension is compiled before restarting:
```bash
cd graphql-resolver-link
npm run compile
```

---

## Uninstalling

### If installed via symlink:
```bash
rm ~/.vscode/extensions/graphql-resolver-link
```

### If installed via VSIX:
- Go to Extensions panel in VSCode
- Find "GraphQL Resolver Link"
- Click the gear icon → Uninstall

---

## Troubleshooting

**Extension not showing up:**
- Make sure you restarted VS Code/Cursor after installation
- Check that the symlink exists:
  - VS Code: `ls -la ~/.vscode/extensions/ | grep graphql`
  - Cursor (macOS): `ls -la ~/Library/Application\ Support/Cursor/User/extensions/ | grep graphql`
  - Cursor (Windows): Check `%APPDATA%\Cursor\User\extensions\`
  - Cursor (Linux): `ls -la ~/.config/Cursor/User/extensions/ | grep graphql`
- Verify the extension compiled: `ls out/extension.js`
- For Cursor: Make sure you've compiled the extension: `npm run compile`

**Not working when clicking field names:**
- Ensure you're clicking within a `#graphql` template literal
- Make sure a `resolvers.mts` file exists in the same directory
- Check the editor's Output panel (View → Output → Log (Extension Host)) for errors
- For Cursor: Check the Developer Tools (Help → Toggle Developer Tools) for console errors

**Need to recompile after changes:**
```bash
npm run compile
# Then reload the editor window: Cmd+R (macOS) or Ctrl+R (Windows/Linux)
```
