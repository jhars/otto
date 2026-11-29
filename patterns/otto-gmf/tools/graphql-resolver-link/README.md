# GraphQL Resolver Link

Jump effortlessly between GraphQL schema definitions and their resolver implementations! This extension provides seamless bidirectional "Go to Definition" navigation for Apollo GraphQL projects using the `#graphql` template literal syntax.

## ✨ Features

- **🔄 Bidirectional Navigation**: Navigate in both directions with a single click
  - Schema → Resolver: Click on a field in your schema to jump to its resolver implementation
  - Resolver → Schema: Click on a resolver function to jump back to its schema definition
- **⚡ Works Out of the Box**: Zero configuration required
- **📝 TypeScript & JavaScript Support**: Works with `.ts`, `.mts`, and `.js` files
- **🎯 Smart File Discovery**: Automatically finds related schema and resolver files in your project structure
- **🚀 Apollo-Compatible**: Built specifically for the Apollo `#graphql` template literal pattern

## 📦 Installation

### VS Code Marketplace (Coming Soon)

Install directly from the VS Code Marketplace:

1. Open VS Code or Cursor
2. Press `Cmd+Shift+X` (macOS) or `Ctrl+Shift+X` (Windows/Linux) to open Extensions
3. Search for "GraphQL Resolver Link"
4. Click "Install"

Or install from the command line:
```bash
code --install-extension YOUR-PUBLISHER-ID.graphql-resolver-link
```

### Development Installation (VS Code & Cursor Compatible)

See [INSTALL.md](./INSTALL.md) for detailed installation instructions for both VS Code and Cursor.

### Development Installation

#### Option 1: Install from VSIX

1. Download the latest `.vsix` file from the [releases page](https://github.com/YOUR-USERNAME/graphql-resolver-link/releases)
2. Open VSCode and go to Extensions (Cmd+Shift+X)
3. Click the "..." menu → "Install from VSIX..."
4. Select the downloaded `.vsix` file

#### Option 2: Development Mode

1. Navigate to the extension directory:
   ```bash
   cd graphql-resolver-link
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Compile the extension:
   ```bash
   npm run compile
   ```

4. Open the extension in VSCode:
   ```bash
   code .
   ```

5. Press `F5` to launch a new VSCode window with the extension loaded

### Option 3: Symlink for Development

1. Compile the extension:
   ```bash
   npm run compile
   ```

2. Create a symlink in your VSCode extensions folder:
   ```bash
   # macOS/Linux
   ln -s /Users/newmac/dev/laxapp/server/graphql-resolver-link ~/.vscode/extensions/graphql-resolver-link

   # Windows
   mklink /D "%USERPROFILE%\.vscode\extensions\graphql-resolver-link" "C:\path\to\graphql-resolver-link"
   ```

3. Restart VSCode

## Usage

### Navigate from Schema to Resolver (Forward)

1. Open a GraphQL schema file (e.g., `queries.mts`, `mutations.mts`, or `subscriptions.mts`)

2. Place your cursor on a field name inside a `#graphql` template literal:
   ```typescript
   export const queries = `#graphql
     user(awsId: ID, email: String): User,  // <- Click "user" here
     messages(email: String!): [Message],   // <- or "messages" here
   `;
   ```

3. Use any of these methods to navigate to the resolver:
   - **Cmd+Click** (macOS) or **Ctrl+Click** (Windows/Linux) on the field name
   - Right-click and select "Go to Definition"
   - Press **F12** while cursor is on the field name

4. The extension will open the corresponding `resolvers.mts` file and jump to the resolver function:
   ```typescript
   const queries = {
     user: async (_root: any, args: any, { db }: any, _info: any) => {
       // Resolver implementation
     },
     messages: async (_root: any, args: { email: any }, { db }: any, _info: any) => {
       // Resolver implementation
     },
   };
   ```

### Navigate from Resolver to Schema (Reverse)

1. Open a resolver file (e.g., `resolvers.mts`)

2. Place your cursor on a resolver function name:
   ```typescript
   const queries = {
     user: async (_root: any, args: any, { db }: any, _info: any) => {
       // <- Click "user" here to jump to schema
     },
     messages: async (_root: any, args: { email: any }, { db }: any, _info: any) => {
       // <- or "messages" here
     },
   };
   ```

3. Use the same navigation methods (Cmd+Click, F12, etc.)

4. The extension will open the corresponding schema file and jump to the field definition

## Supported Patterns

The extension recognizes these GraphQL schema patterns:
- `fieldName(args): ReturnType`
- `fieldName(args): [ReturnType]`
- `fieldName(args): ReturnType!`

And these resolver patterns:
- `fieldName: async (...) => { ... }`
- `fieldName: function(...) { ... }`
- `fieldName: (...) => { ... }`
- `const fieldName = async (...) => { ... }`

## File Structure Requirements

The extension expects this directory structure:
```
src/graphql/
├── ModuleName/
│   ├── index.mts
│   ├── types.mts
│   ├── queries.mts         <- Schema definitions
│   ├── mutations.mts       <- Schema definitions
│   ├── subscriptions.mts   <- Schema definitions
│   └── resolvers.mts       <- Resolver implementations
```

## Development

To modify and rebuild the extension:

1. Make changes to `src/extension.ts`

2. Recompile:
   ```bash
   npm run compile
   ```

3. Reload the VSCode window (Cmd+R in the Extension Development Host)

To watch for changes during development:
```bash
npm run watch
```

## Troubleshooting

**Extension not working:**
- Ensure you've compiled the extension: `npm run compile`
- Check that the `out/extension.js` file exists
- Restart VSCode after installation
- Check VSCode's Developer Tools (Help > Toggle Developer Tools) for errors

**"Go to Definition" doesn't work:**
- Verify your cursor is on a field name inside a `#graphql` template literal
- Ensure a `resolvers.mts` (or `.ts`/`.js`) file exists in the same directory
- Check that the field name matches exactly in both schema and resolver files

**Extension not found after installation:**
- Check the installed extensions folder:
  - macOS: `~/.vscode/extensions/`
  - Windows: `%USERPROFILE%\.vscode\extensions\`
  - Linux: `~/.vscode/extensions/`
- Ensure the folder name doesn't have version conflicts

## License

MIT
