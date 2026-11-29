# Publishing to VS Code Marketplace

This guide will walk you through publishing the GraphQL Resolver Link extension to the Visual Studio Code Marketplace.

## Prerequisites Checklist

Before publishing, ensure you have completed these steps:

- [x] Extension compiled successfully (`npm run compile`)
- [x] Package created (`graphql-resolver-link-0.0.1.vsix` exists)
- [x] LICENSE file exists
- [x] CHANGELOG.md exists
- [ ] Create icon.png (256x256 PNG) - See ICON-INSTRUCTIONS.md
- [ ] Update package.json with your information
- [ ] Create GitHub repository
- [ ] Create VS Code Marketplace publisher account

## Step 1: Update package.json

Open `package.json` and update these fields with your actual information:

```json
{
  "publisher": "your-publisher-id",  // Your marketplace publisher ID
  "author": {
    "name": "Your Name"
  },
  "repository": {
    "type": "git",
    "url": "https://github.com/YOUR-USERNAME/graphql-resolver-link.git"
  },
  "bugs": {
    "url": "https://github.com/YOUR-USERNAME/graphql-resolver-link/issues"
  },
  "homepage": "https://github.com/YOUR-USERNAME/graphql-resolver-link#readme"
}
```

## Step 2: Create GitHub Repository

1. Go to https://github.com/new
2. Repository name: `graphql-resolver-link`
3. Description: "Navigate from GraphQL schema definitions to resolver implementations"
4. Choose: Public
5. Create repository

6. Initialize the repository locally:
   ```bash
   cd /Users/newmac/dev/laxapp/server/graphql-resolver-link
   git init
   git add .
   git commit -m "Initial commit: GraphQL Resolver Link v0.0.1"
   git branch -M main
   git remote add origin https://github.com/YOUR-USERNAME/graphql-resolver-link.git
   git push -u origin main
   ```

## Step 3: Create Publisher Account

1. Go to https://marketplace.visualstudio.com/manage
2. Sign in with your Microsoft account (create one if needed)
3. Click "Create publisher"
4. Fill in the form:
   - **ID**: Your unique publisher ID (e.g., "yourname" or "yourcompany")
   - **Name**: Display name (e.g., "Your Name")
   - **Email**: Your contact email
5. Save the publisher

6. Note your Publisher ID and update it in `package.json`

## Step 4: Create Personal Access Token (PAT)

1. Go to https://dev.azure.com/
2. Click on your profile → Security → Personal Access Tokens
3. Click "+ New Token"
4. Fill in:
   - **Name**: VS Code Marketplace
   - **Organization**: All accessible organizations
   - **Expiration**: Custom defined (1 year recommended)
   - **Scopes**: Click "Show all scopes" → Check "Marketplace" → "Manage"
5. Click "Create"
6. **IMPORTANT**: Copy the token immediately - you won't see it again!

## Step 5: Publish the Extension

### Option A: Publish via Command Line

1. Login to vsce with your PAT:
   ```bash
   vsce login your-publisher-id
   ```
   When prompted, paste your Personal Access Token

2. Publish the extension:
   ```bash
   vsce publish
   ```

   This will:
   - Compile the extension
   - Package it
   - Upload to the marketplace
   - Make it available to users

### Option B: Manual Upload

1. Package the extension:
   ```bash
   npm run compile
   vsce package
   ```

2. Go to https://marketplace.visualstudio.com/manage/publishers/your-publisher-id
3. Click "New extension" → "Visual Studio Code"
4. Drag and drop `graphql-resolver-link-0.0.1.vsix`
5. Click "Upload"

## Step 6: Verify Publication

1. Go to https://marketplace.visualstudio.com/items?itemName=your-publisher-id.graphql-resolver-link
2. Verify the extension page looks correct
3. Test installation:
   ```bash
   code --install-extension your-publisher-id.graphql-resolver-link
   ```

## Updating the Extension

When you make changes and want to publish a new version:

1. Update the version in `package.json`:
   ```json
   "version": "0.0.2"
   ```

2. Update `CHANGELOG.md` with changes

3. Commit your changes:
   ```bash
   git add .
   git commit -m "Version 0.0.2: Description of changes"
   git tag v0.0.2
   git push origin main --tags
   ```

4. Publish:
   ```bash
   vsce publish
   ```

   Or publish with auto-increment:
   ```bash
   vsce publish patch  # 0.0.1 → 0.0.2
   vsce publish minor  # 0.0.1 → 0.1.0
   vsce publish major  # 0.0.1 → 1.0.0
   ```

## Quick Reference Commands

```bash
# Compile
npm run compile

# Package locally
npm run package
# or
vsce package

# Publish (requires login)
vsce login your-publisher-id
vsce publish

# Install locally for testing
code --install-extension graphql-resolver-link-0.0.1.vsix

# Uninstall
code --uninstall-extension your-publisher-id.graphql-resolver-link
```

## Troubleshooting

### "Missing publisher name"
- Update `publisher` field in `package.json`

### "Missing repository"
- Update `repository` field in `package.json`
- Or use `--allow-missing-repository` flag

### "Icon not found"
- Create `icon.png` (256x256)
- Or remove `"icon": "icon.png"` from `package.json`

### "Cannot authenticate"
- Verify your Personal Access Token
- Make sure it has "Marketplace (Manage)" scope
- Re-login: `vsce login your-publisher-id`

## Current Package Status

✅ Extension packaged: `graphql-resolver-link-0.0.1.vsix` (11.07 KB)
✅ Files included: 9 files
⚠️  Icon missing (optional for initial release)
⏸️  Waiting for: Publisher ID, GitHub repo, icon

## Next Steps

1. Create icon.png (optional but recommended)
2. Create GitHub repository
3. Update package.json with your publisher ID and repo URL
4. Create marketplace publisher account
5. Generate PAT token
6. Run `vsce publish`

Good luck with your extension! 🚀
