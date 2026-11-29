# IDE Settings Reference

This document outlines all IDE and editor configurations across the laxapp monorepo, including VS Code settings, TypeScript, Prettier, ESLint, and GraphQL configurations.

---

## Table of Contents

1. [Configuration Hierarchy](#configuration-hierarchy)
2. [VS Code Settings](#vs-code-settings)
3. [TypeScript Configuration](#typescript-configuration)
4. [Prettier Configuration](#prettier-configuration)
5. [ESLint Configuration](#eslint-configuration)
6. [GraphQL Configuration](#graphql-configuration)
7. [EditorConfig](#editorconfig)
8. [Centralized vs. Distributed Configs](#centralized-vs-distributed-configs)

---

## Configuration Hierarchy

The project uses a multi-level configuration structure:

```
production/
├── .vscode/settings.json          # Root workspace settings (applies to all)
├── .editorconfig                   # Universal editor formatting rules
├── server/
│   ├── .vscode/settings.json      # Server-specific VS Code overrides
│   ├── tsconfig.json              # Server TypeScript config
│   ├── .prettierrc                # Server Prettier config
│   ├── eslint.config.js           # Server ESLint config
│   └── graphql.config.js          # GraphQL schema/document config
└── client/
    ├── .vscode/settings.json      # Client-specific VS Code overrides
    ├── tsconfig.json              # Client TypeScript config
    ├── .prettierrc                # Client Prettier config
    └── eslint.config.js           # Client ESLint config
```

**Inheritance:** VS Code settings cascade - root settings apply everywhere, nested `.vscode/settings.json` files override specific values for that project.

---

## VS Code Settings

### Root Level (`production/.vscode/settings.json`)

These settings apply to the entire workspace:

| Setting | Value | Purpose |
|---------|-------|---------|
| **IntelliSense** |||
| `editor.suggest.enabled` | `true` | Master switch for autocomplete |
| `editor.suggestOnTriggerCharacters` | `true` | Show suggestions after `.` |
| `editor.parameterHints.enabled` | `true` | Show function signatures |
| `editor.quickSuggestions.other` | `"on"` | Auto-popup while typing |
| `editor.quickSuggestions.comments` | `false` | No suggestions in comments |
| `editor.quickSuggestions.strings` | `false` | No suggestions in strings |
| `editor.wordBasedSuggestions` | `"off"` | Disable random word matches |
| `editor.acceptSuggestionOnEnter` | `"off"` | Prevent accidental selection |
| `editor.tabCompletion` | `"on"` | Tab completes suggestions |
| `editor.snippetSuggestions` | `"top"` | Snippets appear first |
| **Formatting** |||
| `editor.formatOnSave` | `true` | Auto-format on save |
| `editor.defaultFormatter` | `"esbenp.prettier-vscode"` | Use Prettier |
| **TypeScript** |||
| `typescript.tsserver.log` | `"off"` | Reduce console noise |
| `typescript.suggest.enabled` | `true` | Enable TS suggestions |
| `typescript.suggest.autoImports` | `true` | Auto-import suggestions |
| `typescript.suggest.completeFunctionCalls` | `true` | Complete function calls |
| **JavaScript** |||
| `javascript.validate.enable` | `true` | Enable JS validation |
| `javascript.suggest.enabled` | `true` | Enable JS suggestions |
| `javascript.suggest.autoImports` | `true` | Auto-import suggestions |
| **Git** |||
| `git.enabled` | `true` | Git integration on |
| `git.autoRefresh` | `false` | Reduce refresh noise |
| `git.allowForcePush` | `false` | Prevent accidental force push |
| `git.detectSubmodules` | `false` | Ignore submodules |
| **File Associations** |||
| `files.associations` | `{"*.mts": "typescript"}` | `.mts` files use TypeScript |
| **Exclusions** |||
| `files.watcherExclude` | `node_modules, build, dist, .git` | Don't watch these |
| `search.exclude` | `node_modules, build, dist, .git` | Don't search these |

### Server (`server/.vscode/settings.json`)

Server-specific overrides:

| Setting | Value | Purpose |
|---------|-------|---------|
| **TypeScript Language Server** |||
| `typescript.tsdk` | `"node_modules/typescript/lib"` | Use local TypeScript |
| `typescript.enablePromptUseWorkspaceTsdk` | `true` | Prompt to use workspace TS |
| `typescript.validate.enable` | `true` | Enable validation |
| **JavaScript** |||
| `javascript.updateImportsOnFileMove.enabled` | `"always"` | Auto-update imports |
| `javascript.preferences.importModuleSpecifier` | `"non-relative"` | Use non-relative imports |
| **ESLint** |||
| `editor.codeActionsOnSave.source.fixAll.eslint` | `"explicit"` | Fix ESLint on save |
| `eslint.validate` | `["javascript", "javascriptreact", "typescript", "typescriptreact", "graphql"]` | Languages to lint |
| **GraphQL** |||
| `graphql-config.load.configName` | `"graphql.config"` | Config file name |
| `graphql-config.load.legacy` | `true` | Legacy mode support |
| `graphql.useSchemaFileDefinitions` | `true` | Use schema definitions |
| `[graphql-resolver-link].enabled` | `true` | Enable resolver linking |
| **Debugging** |||
| `debug.javascript.autoAttachFilter` | `"smart"` | Smart auto-attach |
| `debug.node.autoAttach` | `"smart"` | Node auto-attach |
| **Theme** |||
| `workbench.colorTheme` | `"Monokai Dimmed"` | Color theme |

### Client (`client/.vscode/settings.json`)

Client-specific overrides:

| Setting | Value | Purpose |
|---------|-------|---------|
| **File Exclusions** |||
| `files.exclude` | Amplify configs | Hide AWS Amplify files |
| **Code Actions** |||
| `editor.codeActionsOnSave.source.fixAll` | `"explicit"` | Fix all on save |
| `editor.codeActionsOnSave.source.organizeImports` | `"explicit"` | Organize imports |
| `editor.codeActionsOnSave.source.sortMembers` | `"explicit"` | Sort members |
| **TypeScript/JavaScript** |||
| `javascript.updateImportsOnFileMove.enabled` | `"always"` | Auto-update imports |
| `javascript.suggest.autoImports` | `true` | Auto-import suggestions |
| `typescript.suggest.autoImports` | `true` | Auto-import suggestions |
| `typescript.preferences.includePackageJsonAutoImports` | `"on"` | Include package.json imports |

---

## TypeScript Configuration

TypeScript is configured independently for each project via `tsconfig.json`:

### Server (`server/tsconfig.json`)

Key settings:

| Option | Value | Purpose |
|--------|-------|---------|
| `target` | `"ES2020"` | JavaScript output version |
| `module` | `"esnext"` | ES modules |
| `moduleResolution` | `"node"` | Node-style resolution |
| `strict` | `true` | Strict type checking |
| `noImplicitAny` | `false` | Allow implicit any |
| `esModuleInterop` | `true` | CommonJS interop |
| `allowImportingTsExtensions` | `true` | Allow `.ts` imports |
| `rewriteRelativeImportExtensions` | `true` | Rewrite extensions |
| `resolveJsonModule` | `true` | Import JSON files |
| `outDir` | `"./build"` | Output directory |
| `sourceMap` | `true` | Generate source maps |
| `include` | `["src/**/*.mts", "src/**/*.ts", "database/models/**/*.ts"]` | Files to compile |

### Client (`client/tsconfig.json`)

Extends Expo's TypeScript configuration for React Native.

---

## Prettier Configuration

Both client and server share nearly identical Prettier settings via `.prettierrc`:

### Shared Settings

| Option | Value | Purpose |
|--------|-------|---------|
| `semi` | `true` | Use semicolons |
| `singleQuote` | `true` | Use single quotes |
| `trailingComma` | `"all"` | Trailing commas everywhere |
| `printWidth` | `125` | Line width |
| `tabWidth` | `2` | 2-space indentation |
| `arrowParens` | `"always"` | Parens around arrow params |
| `bracketSpacing` | `true` | Spaces in object literals |
| `endOfLine` | `"lf"` | Unix line endings |

### Server-Specific Overrides

```json
{
  "overrides": [
    { "files": ["*.ts", "*.tsx"], "options": { "parser": "typescript" } },
    { "files": ["*.graphql"], "options": { "parser": "graphql" } },
    { "files": ["*.json", "*.yml", "*.yaml"], "options": { "tabWidth": 2 } },
    { "files": ["*.sql"], "options": { "tabWidth": 2, "useTabs": false } }
  ]
}
```

### Client Overrides

```json
{
  "overrides": [
    { "files": ["*.ts", "*.tsx"], "options": { "parser": "typescript" } },
    { "files": ["*.json", "*.yml", "*.yaml"], "options": { "tabWidth": 2 } }
  ]
}
```

---

## ESLint Configuration

Both projects use flat config format (`eslint.config.js`):

### Server (`server/eslint.config.js`)

```javascript
module.exports = defineConfig([
  expoConfig,
  eslintPluginPrettierRecommended,
  { ignores: ['build/*'] },
  js.configs.recommended,
  {
    files: ['*.mts', '**.mjs', '*.ts', '**.js'],
    plugins: { '@graphql-eslint': graphqlPlugin },
    rules: { '@graphql-eslint/known-type-names': 'error' }
  }
]);
```

### Client (`client/eslint.config.js`)

```javascript
module.exports = defineConfig([
  expoConfig,
  eslintPluginPrettierRecommended,
  {
    ignores: ['dist/*'],
    plugins: { 'local-rules': localRules },
    rules: {
      'quotes': 'off',
      '@typescript-eslint/quotes': 'off',
      'max-len': ['error', { code: 125 }],
      'local-rules/missing-react-native-imports': 'error'
    }
  }
]);
```

---

## GraphQL Configuration

### Server (`server/graphql.config.js`)

```javascript
module.exports = {
  schema: './src/graphql/typeDefs.mts',
  documents: './src/graphql/**/*.{ts,mts,js}',
  extensions: {
    languageService: {
      cacheLocation: './.vscode-graphql-cache',
      enableFindDefinition: true,
    },
  },
  include: ['./src/graphql/**/*.{ts,graphql,gql,mts}'],
  exclude: ['**/node_modules/**', '**/build/**', '**/.git/**'],
};
```

This config enables:
- Schema-aware autocomplete in GraphQL files
- Go-to-definition for types and resolvers
- Caching for better performance

---

## EditorConfig

Root-level `.editorconfig` applies universal formatting:

```ini
root = true

[*]
indent_style = space
indent_size = 2
end_of_line = lf
charset = utf-8
trim_trailing_whitespace = true
insert_final_newline = true

[*.md]
trim_trailing_whitespace = false

[Makefile]
indent_style = tab
```

---

## Centralized vs. Distributed Configs

### Current Architecture

| Config | Location | Can Be Centralized? |
|--------|----------|---------------------|
| VS Code settings | Root + each project | Partially - root handles shared, projects handle specific |
| TypeScript | Each project | **No** - project-specific paths, includes, excludes |
| Prettier | Each project | **Yes** - can share via root config |
| ESLint | Each project | **No** - different plugins/rules per project |
| GraphQL | Server only | N/A |
| EditorConfig | Root only | Already centralized |

### Recommendation: Centralizing Prettier

You **can** create a shared Prettier config at the root level:

**Option 1:** Single root `.prettierrc`
```
production/.prettierrc  # Delete individual ones
```

**Option 2:** Shared config package
```javascript
// In each project's .prettierrc
"@laxapp/prettier-config"
```

**Option 3:** Extend from root (current approach works)
- Keep root `.prettierrc` with base settings
- Projects inherit unless they need overrides

### Recommendation: TypeScript

TypeScript configs **should remain separate** because:
- Different `include`/`exclude` patterns
- Different path mappings (`@/*` vs React Native aliases)
- Different target environments (Node vs React Native)

### GraphQL Resolver Link Extension

The `graphql-resolver-link` extension settings in VS Code:
```json
"[graphql-resolver-link]": { "enabled": true }
```

This extension reads from `graphql.config.js` for schema location. It does **not** manage Prettier or TypeScript configs - those remain independent.

---

## Quick Reference: Where to Change What

| Want to change... | Edit this file |
|-------------------|----------------|
| Autocomplete behavior | `production/.vscode/settings.json` |
| Format on save | `production/.vscode/settings.json` |
| TypeScript version | `server/.vscode/settings.json` (tsdk) |
| Code formatting rules | `server/.prettierrc` or `client/.prettierrc` |
| Linting rules | `server/eslint.config.js` or `client/eslint.config.js` |
| TypeScript compiler | `server/tsconfig.json` or `client/tsconfig.json` |
| GraphQL schema location | `server/graphql.config.js` |
| Indentation (all files) | `production/.editorconfig` |
| Git integration | `production/.vscode/settings.json` |
| File watchers/search | `production/.vscode/settings.json` |

---

## Troubleshooting

### Autocomplete Not Working
1. Check TypeScript status bar (bottom right) - should show version
2. If missing, add to project's `.vscode/settings.json`:
   ```json
   "typescript.tsdk": "node_modules/typescript/lib"
   ```
3. Reload window: `Cmd+Shift+P` → "Developer: Reload Window"
4. Restart TS Server: `Cmd+Shift+P` → "TypeScript: Restart TS Server"

### Formatting Not Working
1. Check `editor.formatOnSave` is `true`
2. Check `editor.defaultFormatter` is set
3. Ensure Prettier extension is installed and enabled
4. Check for syntax errors preventing formatting

### GraphQL IntelliSense Not Working
1. Verify `graphql.config.js` exists and has correct schema path
2. Check GraphQL extension is installed
3. Restart VS Code
