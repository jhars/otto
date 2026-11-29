import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';

export function activate(context: vscode.ExtensionContext) {
  // Very visible activation message
  console.log('========================================');
  console.log('🚀 GRAPHQL RESOLVER LINK EXTENSION ACTIVATED!');
  console.log('========================================');
  console.log('GraphQL Resolver Link extension is now active');
  console.log('Workspace folders:', vscode.workspace.workspaceFolders?.map(f => f.uri.fsPath));
  
  // Also show a notification to confirm activation
  vscode.window.showInformationMessage('GraphQL Resolver Link extension activated!');

  // Register for TypeScript and JavaScript files, including .mts files
  const documentSelector: vscode.DocumentSelector = [
    { scheme: 'file', language: 'typescript' },
    { scheme: 'file', language: 'javascript' },
    { scheme: 'file', pattern: '**/*.mts' },
    { scheme: 'file', pattern: '**/*.ts' },
    { scheme: 'file', pattern: '**/*.js' },
  ];

  // CodeLens provider disabled - field names are clickable via DefinitionProvider instead
  // Uncomment below to re-enable CodeLens links below field names
  /*
  const codeLensProvider = vscode.languages.registerCodeLensProvider(
    documentSelector,
    new GraphQLCodeLensProvider()
  );
  */

  // Register command to handle CodeLens clicks (kept for potential future use)
  const navigateCommand = vscode.commands.registerCommand(
    'graphql-resolver-link.navigateToResolver',
    async (schemaFile: string, fieldName: string, fieldType: 'queries' | 'mutations' | 'subscriptions') => {
      console.log(`[GraphQL CodeLens] Navigating to resolver: ${fieldName} in ${fieldType} from ${schemaFile}`);
      
      const resolverLocation = await findResolverFunction(schemaFile, fieldName, fieldType);
      
      if (resolverLocation) {
        const document = await vscode.workspace.openTextDocument(resolverLocation.uri);
        await vscode.window.showTextDocument(document);
        const editor = vscode.window.activeTextEditor;
        if (editor) {
          editor.selection = new vscode.Selection(resolverLocation.range.start, resolverLocation.range.start);
          editor.revealRange(resolverLocation.range, vscode.TextEditorRevealType.InCenter);
        }
        console.log(`[GraphQL CodeLens] Successfully navigated to ${resolverLocation.uri.fsPath}:${resolverLocation.range.start.line + 1}`);
      } else {
        vscode.window.showErrorMessage(`Could not find resolver for ${fieldName} in ${fieldType}`);
        console.log(`[GraphQL CodeLens] Could not find resolver for ${fieldName}`);
      }
    }
  );

  // Also keep definition provider as fallback
  const definitionProvider = vscode.languages.registerDefinitionProvider(
    documentSelector,
    new GraphQLDefinitionProvider()
  );

  const referenceProvider = vscode.languages.registerReferenceProvider(
    documentSelector,
    new GraphQLReferenceProvider()
  );

  // CodeLens provider disabled - only Definition and Reference providers active
  context.subscriptions.push(/* codeLensProvider, */ navigateCommand, definitionProvider, referenceProvider);
  
  console.log('GraphQL Resolver Link: Definition and Reference providers registered (CodeLens disabled)');
}

// Helper function to find resolver (extracted for reuse)
async function findResolverFunction(
  schemaFile: string,
  fieldName: string,
  fieldType: 'queries' | 'mutations' | 'subscriptions'
): Promise<vscode.Location | undefined> {
  const dir = path.dirname(schemaFile);
  console.log(`[GraphQL CodeLens] Looking for resolver in directory: ${dir}`);

  const resolverPaths = [
    path.join(dir, 'resolvers.mts'),
    path.join(dir, 'resolvers.ts'),
    path.join(dir, 'resolvers.js'),
  ];

  for (const resolverPath of resolverPaths) {
    console.log(`[GraphQL CodeLens] Checking if exists: ${resolverPath} - ${fs.existsSync(resolverPath)}`);
    if (fs.existsSync(resolverPath)) {
      console.log(`[GraphQL CodeLens] Found resolver file: ${resolverPath}`);
      const location = await findFunctionInFile(resolverPath, fieldName, fieldType);
      if (location) {
        console.log(`[GraphQL CodeLens] Found resolver function at: ${location.uri.fsPath}:${location.range.start.line + 1}`);
        return location;
      } else {
        console.log(`[GraphQL CodeLens] Function ${fieldName} not found in resolver file`);
      }
    }
  }

  console.log(`[GraphQL CodeLens] No resolver file found in directory: ${dir}`);
  return undefined;
}

async function findFunctionInFile(
  filePath: string,
  fieldName: string,
  fieldType: string
): Promise<vscode.Location | undefined> {
  console.log(`[GraphQL CodeLens] Searching for function ${fieldName} in ${fieldType} block in file: ${filePath}`);
  let content: string;
  try {
    content = fs.readFileSync(filePath, 'utf8');
  } catch (error) {
    console.error(`[GraphQL CodeLens] Error reading file ${filePath}:`, error);
    return undefined;
  }
  const lines = content.split('\n');

  let inCorrectBlock = false;
  let braceDepth = 0;
  let blockStartLine = -1;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    const blockStartRegex = new RegExp(`(const\\s+)?${fieldType}\\s*(:\\s*\\w+)?\\s*=`);
    if (blockStartRegex.test(line)) {
      console.log(`[GraphQL CodeLens] Found ${fieldType} block at line ${i + 1}: ${line.trim()}`);
      inCorrectBlock = true;
      braceDepth = 0;
      blockStartLine = i;
    }

    if (inCorrectBlock) {
      const openBraces = (line.match(/{/g) || []).length;
      const closeBraces = (line.match(/}/g) || []).length;
      braceDepth += openBraces - closeBraces;

      const fieldPatterns = [
        new RegExp(`\\b${fieldName}\\s*:\\s*async\\s*\\(`),
        new RegExp(`\\b${fieldName}\\s*:\\s*function\\s*\\(`),
        new RegExp(`\\b${fieldName}\\s*:\\s*\\([^)]*\\)\\s*=>`),
        new RegExp(`\\b${fieldName}\\s*:\\s*\\w+\\s*=>`),
        new RegExp(`const\\s+${fieldName}\\s*=\\s*async`),
        new RegExp(`const\\s+${fieldName}\\s*=\\s*function`),
        new RegExp(`const\\s+${fieldName}\\s*=\\s*\\([^)]*\\)\\s*=>`),
      ];

      for (const pattern of fieldPatterns) {
        if (pattern.test(line)) {
          const fieldIndex = line.indexOf(fieldName);
          if (fieldIndex !== -1) {
            console.log(`[GraphQL CodeLens] Found field ${fieldName} at line ${i + 1}, column ${fieldIndex}: ${line.trim()}`);
            const position = new vscode.Position(i, fieldIndex);
            return new vscode.Location(vscode.Uri.file(filePath), position);
          }
        }
      }

      if (braceDepth === 0 && i > blockStartLine) {
        console.log(`[GraphQL CodeLens] Exited ${fieldType} block at line ${i + 1}`);
        inCorrectBlock = false;
      }
    }
  }

  console.log(`[GraphQL CodeLens] Function ${fieldName} not found in ${fieldType} block`);
  return undefined;
}

export function deactivate() {}

class GraphQLCodeLensProvider implements vscode.CodeLensProvider {
  private _onDidChangeCodeLenses: vscode.EventEmitter<void> = new vscode.EventEmitter<void>();
  public readonly onDidChangeCodeLenses: vscode.Event<void> = this._onDidChangeCodeLenses.event;

  public provideCodeLenses(
    document: vscode.TextDocument,
    _token: vscode.CancellationToken
  ): vscode.CodeLens[] | Thenable<vscode.CodeLens[]> {
    console.log(`[GraphQL CodeLens] provideCodeLenses called for ${document.fileName}`);
    const codeLenses: vscode.CodeLens[] = [];
    const fileText = document.getText();

    // Check if this is a schema file (queries, mutations, subscriptions)
    const isSchemaFile = this.isSchemaFile(document.fileName);
    if (!isSchemaFile) {
      return codeLenses;
    }

    // Find all #graphql template literal regions
    const graphqlTemplateRegex = /`#graphql([\s\S]*?)`/g;
    let templateMatch;

    while ((templateMatch = graphqlTemplateRegex.exec(fileText)) !== null) {
      const templateStart = templateMatch.index;
      const templateContent = templateMatch[1];
      const lines = templateContent.split('\n');

      // Determine field type from filename
      const fieldType = this.determineFieldType(document.fileName);
      if (!fieldType) {
        continue;
      }

      // Find all field definitions in the template
      // Calculate starting line of the template
      const templateStartLine = document.positionAt(templateStart).line;
      
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        // Match field name at start of line (with optional whitespace)
        const fieldNameMatch = /^\s*(\w+)\s*(?:\(|:)/.exec(line);
        
        if (fieldNameMatch) {
          const fieldName = fieldNameMatch[1];
          // Calculate the actual line number in the document (template starts after the opening backtick)
          // i+1 because the first line is the opening backtick with #graphql
          const documentLine = templateStartLine + i + 1;
          
          // Create a CodeLens above the field
          const range = new vscode.Range(documentLine, 0, documentLine, 0);
          const codeLens = new vscode.CodeLens(range, {
            title: `🔗 Go to resolver: ${fieldName}`,
            command: 'graphql-resolver-link.navigateToResolver',
            arguments: [document.fileName, fieldName, fieldType]
          });
          
          codeLenses.push(codeLens);
          console.log(`[GraphQL CodeLens] Added CodeLens for ${fieldName} at line ${documentLine + 1}`);
        }
      }
    }

    console.log(`[GraphQL CodeLens] Returning ${codeLenses.length} code lenses`);
    return codeLenses;
  }

  private isSchemaFile(fileName: string): boolean {
    const normalized = fileName.toLowerCase();
    return (
      normalized.includes('queries.mts') ||
      normalized.includes('queries.ts') ||
      normalized.includes('queries.js') ||
      normalized.includes('mutations.mts') ||
      normalized.includes('mutations.ts') ||
      normalized.includes('mutations.js') ||
      normalized.includes('subscriptions.mts') ||
      normalized.includes('subscriptions.ts') ||
      normalized.includes('subscriptions.js')
    );
  }

  private determineFieldType(fileName: string): 'queries' | 'mutations' | 'subscriptions' | null {
    const normalized = fileName.toLowerCase();
    if (normalized.includes('queries.mts') || normalized.includes('queries.ts') || normalized.includes('queries.js')) {
      return 'queries';
    } else if (normalized.includes('mutations.mts') || normalized.includes('mutations.ts') || normalized.includes('mutations.js')) {
      return 'mutations';
    } else if (normalized.includes('subscriptions.mts') || normalized.includes('subscriptions.ts') || normalized.includes('subscriptions.js')) {
      return 'subscriptions';
    }
    return null;
  }
}

class GraphQLDefinitionProvider implements vscode.DefinitionProvider {
  async provideDefinition(
    document: vscode.TextDocument,
    position: vscode.Position,
    _token: vscode.CancellationToken
  ): Promise<vscode.Definition | undefined> {
    const line = document.lineAt(position);
    const lineText = line.text;
    const fileText = document.getText();
    const offset = document.offsetAt(position);
    
    console.log(`[GraphQL Resolver Link] provideDefinition called for ${document.fileName} at line ${position.line + 1}, char ${position.character}`);
    console.log(`[GraphQL Resolver Link] Line text: "${lineText}"`);
    console.log(`[GraphQL Resolver Link] File language: ${document.languageId}`);

    // Check for db.ModelName pattern (database model navigation)
    const dbModelLocation = await this.findDatabaseModel(document, position, lineText);
    if (dbModelLocation) {
      return dbModelLocation;
    }

    // Check if we're in a resolver file (reverse navigation)
    if (this.isResolverFile(document.fileName)) {
      return this.findSchemaFromResolver(document, position);
    }

    // Forward navigation: schema to resolver
    // Find if cursor is within a #graphql template literal
    const graphqlMatch = this.findGraphQLTemplate(fileText, offset);
    if (!graphqlMatch) {
      console.log(`[GraphQL Resolver Link] Not inside a #graphql template literal. Offset: ${offset}, File length: ${fileText.length}`);
      console.log(`[GraphQL Resolver Link] File text preview: ${fileText.substring(0, 200)}`);
      return undefined;
    }
    console.log(`[GraphQL Resolver Link] Found GraphQL template literal match`);

    // Check if cursor is on a type definition (e.g., "type FullLeagueNotice")
    // If so, show all usages of that type
    const typeDefinition = this.extractTypeDefinition(lineText, position.character);
    if (typeDefinition) {
      // We're on a type definition itself - show all usages
      const typeUsages = await this.findTypeReferences(typeDefinition, document.fileName);
      if (typeUsages && typeUsages.length > 0) {
        return typeUsages;
      }
      return undefined;
    }

    // Check if cursor is on a custom type (GraphQL type reference)
    const customType = this.extractCustomType(lineText, position.character);
    if (customType) {
      const typeLocation = await this.findTypeDefinition(customType, document.fileName);
      if (typeLocation) {
        return typeLocation;
      }
    }

    // Extract the field name at cursor position
    const fieldName = this.extractFieldName(lineText, position.character);
    if (!fieldName) {
      console.log(`[GraphQL Resolver Link] No field name found at cursor position`);
      return undefined;
    }

    console.log(`[GraphQL Resolver Link] Found field name: ${fieldName}`);

    // Determine the type (Query, Mutation, Subscription)
    const fieldType = this.determineFieldType(document.fileName);
    if (!fieldType) {
      console.log(`[GraphQL Resolver Link] Could not determine field type from filename: ${document.fileName}`);
      return undefined;
    }

    console.log(`[GraphQL Resolver Link] Field type: ${fieldType}`);

    // Find the resolver file
    const resolverLocation = await this.findResolverFunction(
      document.fileName,
      fieldName,
      fieldType
    );

    if (resolverLocation) {
      console.log(`[GraphQL Resolver Link] Found resolver at: ${resolverLocation.uri.fsPath}:${resolverLocation.range.start.line + 1}`);
    } else {
      console.log(`[GraphQL Resolver Link] Could not find resolver for ${fieldName} in ${fieldType}`);
    }

    return resolverLocation;
  }

  private isResolverFile(fileName: string): boolean {
    const normalized = fileName.toLowerCase();
    return normalized.includes('resolvers.mts') ||
           normalized.includes('resolvers.ts') ||
           normalized.includes('resolvers.js');
  }

  private async findDatabaseModel(
    document: vscode.TextDocument,
    position: vscode.Position,
    lineText: string
  ): Promise<vscode.Location | undefined> {
    // Check if cursor is on a db.ModelName pattern
    // Pattern: db.ModelName where ModelName starts with uppercase
    const dbPattern = /\bdb\.([A-Z][a-zA-Z0-9]*)/g;
    let match;

    while ((match = dbPattern.exec(lineText)) !== null) {
      const modelName = match[1];
      const modelStart = match.index + 3; // +3 to skip "db."
      const modelEnd = modelStart + modelName.length;

      // Check if cursor is on the model name (not on "db.")
      if (position.character >= modelStart && position.character <= modelEnd) {
        // Found a match! Now find the model file
        // Search upward from current file to find database directory
        let searchDir = path.dirname(document.fileName);
        const maxDepth = 10;
        let depth = 0;
        let modelPath: string | undefined;

        // Convert ModelName to lowercase filename (e.g., League -> league.js)
        const modelFileName = modelName.toLowerCase() + '.js';

        // Search upward for database/models directory
        while (depth < maxDepth && !modelPath) {
          const dbModelsPath = path.join(searchDir, 'database', 'models', modelFileName);
          if (fs.existsSync(dbModelsPath)) {
            modelPath = dbModelsPath;
            break;
          }

          const parentDir = path.dirname(searchDir);
          if (parentDir === searchDir) {
            break;
          }
          searchDir = parentDir;
          depth++;
        }

        // Fallback: search workspace folders
        if (!modelPath) {
          const workspaceFolders = vscode.workspace.workspaceFolders;
          if (workspaceFolders) {
            for (const folder of workspaceFolders) {
              const workspaceRoot = folder.uri.fsPath;
              const candidatePath = path.join(workspaceRoot, 'database', 'models', modelFileName);
              if (fs.existsSync(candidatePath)) {
                modelPath = candidatePath;
                break;
              }
            }
          }
        }

        if (!modelPath) {
          return undefined;
        }

        // Check if the file exists
        if (fs.existsSync(modelPath)) {
          // Find the class definition in the file
          let content: string;
          try {
            content = fs.readFileSync(modelPath, 'utf8');
          } catch (error) {
            console.error(`[GraphQL Resolver Link] Error reading model file ${modelPath}:`, error);
            return undefined;
          }
          const lines = content.split('\n');

          // Look for "class ModelName" definition
          for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            const classPattern = new RegExp(`class\\s+${modelName}\\b`);

            if (classPattern.test(line)) {
              const classIndex = line.indexOf(modelName);
              const pos = new vscode.Position(i, classIndex);
              return new vscode.Location(vscode.Uri.file(modelPath), pos);
            }
          }

          // If class definition not found, just return the file start
          return new vscode.Location(vscode.Uri.file(modelPath), new vscode.Position(0, 0));
        }
      }
    }

    return undefined;
  }

  private async findSchemaFromResolver(
    document: vscode.TextDocument,
    position: vscode.Position
  ): Promise<vscode.Location | undefined> {
    // Extract the function name at cursor
    const wordRange = document.getWordRangeAtPosition(position);
    if (!wordRange) {
      return undefined;
    }

    const fieldName = document.getText(wordRange);
    if (!fieldName) {
      return undefined;
    }

    // Determine which block we're in (queries, mutations, subscriptions)
    const fieldType = this.findResolverBlockType(document.getText(), document.offsetAt(position));
    if (!fieldType) {
      return undefined;
    }

    // Look for schema file in same directory
    const dir = path.dirname(document.fileName);
    const schemaFiles = [
      path.join(dir, `${fieldType}.mts`),
      path.join(dir, `${fieldType}.ts`),
      path.join(dir, `${fieldType}.js`)
    ];

    for (const schemaPath of schemaFiles) {
      if (fs.existsSync(schemaPath)) {
        const location = await this.findFieldInSchema(schemaPath, fieldName);
        if (location) {
          return location;
        }
      }
    }

    return undefined;
  }

  private findResolverBlockType(
    content: string,
    offset: number
  ): 'queries' | 'mutations' | 'subscriptions' | null {
    // Find which block the cursor is in
    const lines = content.substring(0, offset).split('\n');
    let currentBlock: 'queries' | 'mutations' | 'subscriptions' | null = null;
    let braceDepth = 0;
    let lastBlockStartLine = -1;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      // Check if we're starting a new block - more flexible matching
      // Handles: 'const queries =', 'queries =', 'const queries: any ='
      if (/(const\s+)?queries\s*(:\s*\w+)?\s*=/.test(line)) {
        currentBlock = 'queries';
        braceDepth = 0;
        lastBlockStartLine = i;
      } else if (/(const\s+)?mutations\s*(:\s*\w+)?\s*=/.test(line)) {
        currentBlock = 'mutations';
        braceDepth = 0;
        lastBlockStartLine = i;
      } else if (/(const\s+)?subscriptions\s*(:\s*\w+)?\s*=/.test(line)) {
        currentBlock = 'subscriptions';
        braceDepth = 0;
        lastBlockStartLine = i;
      }

      // Track brace depth
      const openBraces = (line.match(/{/g) || []).length;
      const closeBraces = (line.match(/}/g) || []).length;
      braceDepth += openBraces - closeBraces;

      // If we've closed all braces and we're past the block start, we're out of the block
      if (braceDepth <= 0 && currentBlock && i > lastBlockStartLine) {
        currentBlock = null;
      }
    }

    return currentBlock;
  }

  private async findFieldInSchema(
    schemaPath: string,
    fieldName: string
  ): Promise<vscode.Location | undefined> {
    const content = fs.readFileSync(schemaPath, 'utf8');
    const lines = content.split('\n');

    // Look for the field definition: fieldName(...): Type or fieldName: Type
    // This handles both single-line and multi-line field definitions
    // Pattern: fieldName followed by ( or :
    const fieldPattern = new RegExp(`\\b${fieldName}\\s*(?:\\(|:)`);

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      if (fieldPattern.test(line)) {
        const position = new vscode.Position(i, line.indexOf(fieldName));
        return new vscode.Location(vscode.Uri.file(schemaPath), position);
      }
    }

    return undefined;
  }

  private findGraphQLTemplate(text: string, offset: number): boolean {
    // Find all #graphql template literal regions
    const regex = /`#graphql[\s\S]*?`/g;
    let match;

    while ((match = regex.exec(text)) !== null) {
      const start = match.index;
      const end = start + match[0].length;

      console.log(`[GraphQL Resolver Link] Template literal found: start=${start}, end=${end}, offset=${offset}, match preview=${match[0].substring(0, 50)}...`);
      
      if (offset >= start && offset <= end) {
        console.log(`[GraphQL Resolver Link] Cursor is inside template literal`);
        return true;
      }
    }

    console.log(`[GraphQL Resolver Link] No template literal match found for offset ${offset}. Text preview: ${text.substring(Math.max(0, offset - 50), Math.min(text.length, offset + 50))}`);
    return false;
  }

  private extractTypeDefinition(lineText: string, charPosition: number): string | null {
    // Check if we're on a type definition line
    // Patterns: "type TypeName", "interface TypeName", "enum TypeName", "union TypeName = ...", "input TypeName", "scalar TypeName"
    const typeDefPatterns = [
      /^\s*(type)\s+([A-Z][A-Za-z0-9_]*)/,
      /^\s*(interface)\s+([A-Z][A-Za-z0-9_]*)/,
      /^\s*(enum)\s+([A-Z][A-Za-z0-9_]*)/,
      /^\s*(union)\s+([A-Z][A-Za-z0-9_]*)/,
      /^\s*(input)\s+([A-Z][A-Za-z0-9_]*)/,
      /^\s*(scalar)\s+([A-Z][A-Za-z0-9_]*)/,
    ];

    for (const pattern of typeDefPatterns) {
      const match = pattern.exec(lineText);
      if (match) {
        const typeName = match[2];
        const typeStart = match.index + match[0].indexOf(typeName);
        const typeEnd = typeStart + typeName.length;

        // Check if cursor is on the type name
        if (charPosition >= typeStart && charPosition <= typeEnd) {
          return typeName;
        }
      }
    }

    return null;
  }

  private extractCustomType(lineText: string, charPosition: number): string | null {
    // Match GraphQL type references in schema syntax
    // Patterns: "field: TypeName", "field: [TypeName]", "field: TypeName!", etc.
    // Also matches parameter types: "param: TypeName!"

    // Find all type references in the line (after : and before !, ], or parenthesis)
    const typePattern = /:\s*(\[?)\s*([A-Z][A-Za-z0-9_]*)/g;

    let match;
    while ((match = typePattern.exec(lineText)) !== null) {
      const bracketPrefix = match[1]; // Captures [ if present
      const typeName = match[2];

      // Calculate the position of the type name in the line
      const typeStart = match.index + match[0].indexOf(typeName);
      const typeEnd = typeStart + typeName.length;

      // Check if cursor is on this type name
      if (charPosition >= typeStart && charPosition <= typeEnd) {
        // Skip primitive GraphQL types
        const primitiveTypes = ['String', 'Int', 'Float', 'Boolean', 'ID'];
        if (primitiveTypes.includes(typeName)) {
          return null;
        }

        return typeName;
      }
    }

    // Also check for return types at the end of function signatures: "): TypeName"
    const returnTypePattern = /\):\s*(\[?)\s*([A-Z][A-Za-z0-9_]*)/g;

    while ((match = returnTypePattern.exec(lineText)) !== null) {
      const typeName = match[2];
      const typeStart = match.index + match[0].indexOf(typeName);
      const typeEnd = typeStart + typeName.length;

      if (charPosition >= typeStart && charPosition <= typeEnd) {
        const primitiveTypes = ['String', 'Int', 'Float', 'Boolean', 'ID'];
        if (primitiveTypes.includes(typeName)) {
          return null;
        }

        return typeName;
      }
    }

    // Also check for union type members: "union Foo = TypeA | TypeB | TypeC"
    const unionPattern = /=\s*([A-Z][A-Za-z0-9_]*)/g;
    while ((match = unionPattern.exec(lineText)) !== null) {
      const typeName = match[1];
      const typeStart = match.index + match[0].indexOf(typeName);
      const typeEnd = typeStart + typeName.length;

      if (charPosition >= typeStart && charPosition <= typeEnd) {
        return typeName;
      }
    }

    // Also check for union pipe-separated types: "| TypeName"
    const unionPipePattern = /\|\s*([A-Z][A-Za-z0-9_]*)/g;
    while ((match = unionPipePattern.exec(lineText)) !== null) {
      const typeName = match[1];
      const typeStart = match.index + match[0].indexOf(typeName);
      const typeEnd = typeStart + typeName.length;

      if (charPosition >= typeStart && charPosition <= typeEnd) {
        return typeName;
      }
    }

    return null;
  }

  private async findTypeDefinition(
    typeName: string,
    currentFilePath: string
  ): Promise<vscode.Location | undefined> {
    // First, try to find types.mts in the same directory as the current file
    const currentDir = path.dirname(currentFilePath);
    const localTypesFile = path.join(currentDir, 'types.mts');

    if (fs.existsSync(localTypesFile)) {
      const location = await this.findTypeInFile(localTypesFile, typeName);
      if (location) {
        return location;
      }
    }

    // Search upward from current file to find graphql directory structure
    let searchDir = currentDir;
    const maxDepth = 10; // Prevent infinite loops
    let depth = 0;

    while (depth < maxDepth) {
      // Check if we're in a graphql directory structure
      const graphqlPath = path.join(searchDir, 'graphql');
      try {
        if (fs.existsSync(graphqlPath) && fs.statSync(graphqlPath).isDirectory()) {
          const location = await this.searchForTypeInGraphQLDirectory(graphqlPath, typeName, currentDir);
          if (location) {
            return location;
          }
        }
      } catch (error) {
        console.error(`[GraphQL Resolver Link] Error checking graphql path ${graphqlPath}:`, error);
      }

      // Check for src/graphql structure
      const srcPath = path.join(searchDir, 'src');
      try {
        if (fs.existsSync(srcPath) && fs.statSync(srcPath).isDirectory()) {
          const graphqlInSrc = path.join(srcPath, 'graphql');
          if (fs.existsSync(graphqlInSrc) && fs.statSync(graphqlInSrc).isDirectory()) {
            const location = await this.searchForTypeInGraphQLDirectory(graphqlInSrc, typeName, currentDir);
            if (location) {
              return location;
            }
          }
        }
      } catch (error) {
        console.error(`[GraphQL Resolver Link] Error checking src/graphql path:`, error);
      }

      // Move up one directory
      const parentDir = path.dirname(searchDir);
      if (parentDir === searchDir) {
        // Reached filesystem root
        break;
      }
      searchDir = parentDir;
      depth++;
    }

    // Fallback: search all workspace folders
    const workspaceFolders = vscode.workspace.workspaceFolders;
    if (workspaceFolders) {
      for (const folder of workspaceFolders) {
        const workspaceRoot = folder.uri.fsPath;
        
        // Search in src/graphql
        const graphqlPath = path.join(workspaceRoot, 'src', 'graphql');
        if (fs.existsSync(graphqlPath)) {
          const location = await this.searchForTypeInGraphQLDirectory(graphqlPath, typeName, currentDir);
          if (location) {
            return location;
          }
        }

        // Search recursively for any graphql directories
        const srcPath = path.join(workspaceRoot, 'src');
        if (fs.existsSync(srcPath)) {
          const location = await this.searchForTypeInDirectory(srcPath, typeName, currentDir);
          if (location) {
            return location;
          }
        }
      }
    }

    return undefined;
  }

  private async searchForTypeInGraphQLDirectory(
    graphqlPath: string,
    typeName: string,
    excludeDir: string
  ): Promise<vscode.Location | undefined> {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(graphqlPath, { withFileTypes: true });
    } catch (error) {
      console.error(`[GraphQL Resolver Link] Error reading directory ${graphqlPath}:`, error);
      return undefined;
    }

    for (const entry of entries) {
      if (!entry.isDirectory()) {
        continue;
      }

      const fullPath = path.join(graphqlPath, entry.name);

      // Skip the directory we already checked
      if (fullPath === excludeDir) {
        continue;
      }

      const typesFile = path.join(fullPath, 'types.mts');
      if (fs.existsSync(typesFile)) {
        const location = await this.findTypeInFile(typesFile, typeName);
        if (location) {
          return location;
        }
      }
    }

    return undefined;
  }

  private async searchForTypeInDirectory(
    dirPath: string,
    typeName: string,
    excludeDir?: string
  ): Promise<vscode.Location | undefined> {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dirPath, { withFileTypes: true });
    } catch (error) {
      console.error(`[GraphQL Resolver Link] Error reading directory ${dirPath}:`, error);
      return undefined;
    }

    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);

      if (entry.isDirectory()) {
        // Skip node_modules and other common directories
        if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'dist' || entry.name === 'out') {
          continue;
        }

        // Skip the directory we already checked
        if (excludeDir && fullPath === excludeDir) {
          continue;
        }

        const location = await this.searchForTypeInDirectory(fullPath, typeName, excludeDir);
        if (location) {
          return location;
        }
      } else if (entry.isFile() && entry.name === 'types.mts') {
        const location = await this.findTypeInFile(fullPath, typeName);
        if (location) {
          return location;
        }
      }
    }

    return undefined;
  }

  private async findTypeInFile(
    filePath: string,
    typeName: string
  ): Promise<vscode.Location | undefined> {
    let content: string;
    try {
      content = fs.readFileSync(filePath, 'utf8');
    } catch (error) {
      console.error(`[GraphQL Resolver Link] Error reading type file ${filePath}:`, error);
      return undefined;
    }
    const lines = content.split('\n');

    // Patterns to match various GraphQL type definitions:
    // - type TypeName
    // - interface TypeName
    // - enum TypeName
    // - union TypeName
    // - input TypeName
    // - scalar TypeName
    const typePatterns = [
      new RegExp(`^\\s*type\\s+${typeName}\\b`),
      new RegExp(`^\\s*interface\\s+${typeName}\\b`),
      new RegExp(`^\\s*enum\\s+${typeName}\\b`),
      new RegExp(`^\\s*union\\s+${typeName}\\b`),
      new RegExp(`^\\s*input\\s+${typeName}\\b`),
      new RegExp(`^\\s*scalar\\s+${typeName}\\b`),
      // Also match TypeScript type/interface definitions
      new RegExp(`^\\s*export\\s+type\\s+${typeName}\\b`),
      new RegExp(`^\\s*export\\s+interface\\s+${typeName}\\b`),
      new RegExp(`^\\s*export\\s+enum\\s+${typeName}\\b`),
    ];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      for (const pattern of typePatterns) {
        if (pattern.test(line)) {
          const typeIndex = line.indexOf(typeName);
          if (typeIndex !== -1) {
            const position = new vscode.Position(i, typeIndex);
            return new vscode.Location(vscode.Uri.file(filePath), position);
          }
        }
      }
    }

    return undefined;
  }

  private extractFieldName(lineText: string, charPosition: number): string | null {
    // Match GraphQL field definition patterns:
    // 1. fieldName(args): Type (single line)
    // 2. fieldName: Type (no args, single line)
    // 3. fieldName( (multi-line with opening paren on same line)

    // First, try to match just the field name at the cursor position
    // Pattern: word characters followed by optional whitespace and either ( or :
    const fieldNamePattern = /(\w+)\s*(?:\(|:)/g;

    let match;
    while ((match = fieldNamePattern.exec(lineText)) !== null) {
      const fieldNameStart = match.index;
      const fieldNameEnd = fieldNameStart + match[1].length;

      if (charPosition >= fieldNameStart && charPosition <= fieldNameEnd) {
        return match[1];
      }
    }

    return null;
  }

  private determineFieldType(fileName: string): 'queries' | 'mutations' | 'subscriptions' | null {
    const normalized = fileName.toLowerCase();

    if (normalized.includes('queries.mts') || normalized.includes('queries.ts') || normalized.includes('queries.js')) {
      return 'queries';
    } else if (normalized.includes('mutations.mts') || normalized.includes('mutations.ts') || normalized.includes('mutations.js')) {
      return 'mutations';
    } else if (normalized.includes('subscriptions.mts') || normalized.includes('subscriptions.ts') || normalized.includes('subscriptions.js')) {
      return 'subscriptions';
    }

    return null;
  }

  private async findResolverFunction(
    schemaFile: string,
    fieldName: string,
    fieldType: 'queries' | 'mutations' | 'subscriptions'
  ): Promise<vscode.Location | undefined> {
    // Get the directory of the schema file
    const dir = path.dirname(schemaFile);
    console.log(`[GraphQL Resolver Link] Looking for resolver in directory: ${dir}`);

    // Look for resolvers.mts or resolvers.ts in the same directory
    const resolverPaths = [
      path.join(dir, 'resolvers.mts'),
      path.join(dir, 'resolvers.ts'),
      path.join(dir, 'resolvers.js'),
    ];

    console.log(`[GraphQL Resolver Link] Checking resolver paths:`, resolverPaths);

    for (const resolverPath of resolverPaths) {
      console.log(`[GraphQL Resolver Link] Checking if exists: ${resolverPath} - ${fs.existsSync(resolverPath)}`);
      if (fs.existsSync(resolverPath)) {
        console.log(`[GraphQL Resolver Link] Found resolver file: ${resolverPath}`);
        const location = await this.findFunctionInFile(
          resolverPath,
          fieldName,
          fieldType
        );

        if (location) {
          console.log(`[GraphQL Resolver Link] Found resolver function at: ${location.uri.fsPath}:${location.range.start.line + 1}`);
          return location;
        } else {
          console.log(`[GraphQL Resolver Link] Function ${fieldName} not found in resolver file`);
        }
      }
    }

    console.log(`[GraphQL Resolver Link] No resolver file found in directory: ${dir}`);
    return undefined;
  }

  private async findFunctionInFile(
    filePath: string,
    fieldName: string,
    fieldType: string
  ): Promise<vscode.Location | undefined> {
    console.log(`[GraphQL Resolver Link] Searching for function ${fieldName} in ${fieldType} block in file: ${filePath}`);
    let content: string;
    try {
      content = fs.readFileSync(filePath, 'utf8');
    } catch (error) {
      console.error(`[GraphQL Resolver Link] Error reading resolver file ${filePath}:`, error);
      return undefined;
    }
    const lines = content.split('\n');

    // Look for patterns like:
    // 1. const queries = { fieldName: ... }
    // 2. queries = { fieldName: ... }
    // 3. fieldName: async (...) => { ... }
    // 4. fieldName: function(...) { ... }
    // 5. fieldName: (...) => { ... }
    // 6. const fieldName = async (...) => { ... }

    let inCorrectBlock = false;
    let braceDepth = 0;
    let blockStartLine = -1;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      // Check if we're entering the correct block (queries, mutations, subscriptions)
      // More flexible matching: handles 'const queries =', 'queries =', 'const queries: any ='
      const blockStartRegex = new RegExp(`(const\\s+)?${fieldType}\\s*(:\\s*\\w+)?\\s*=`);
      if (blockStartRegex.test(line)) {
        console.log(`[GraphQL Resolver Link] Found ${fieldType} block at line ${i + 1}: ${line.trim()}`);
        inCorrectBlock = true;
        braceDepth = 0;
        blockStartLine = i;
      }

      if (inCorrectBlock) {
        // Track brace depth
        const openBraces = (line.match(/{/g) || []).length;
        const closeBraces = (line.match(/}/g) || []).length;
        braceDepth += openBraces - closeBraces;

        // Look for the field name - more flexible patterns
        const fieldPatterns = [
          new RegExp(`\\b${fieldName}\\s*:\\s*async\\s*\\(`),  // fieldName: async (
          new RegExp(`\\b${fieldName}\\s*:\\s*function\\s*\\(`), // fieldName: function(
          new RegExp(`\\b${fieldName}\\s*:\\s*\\([^)]*\\)\\s*=>`), // fieldName: (...) =>
          new RegExp(`\\b${fieldName}\\s*:\\s*\\w+\\s*=>`), // fieldName: arg =>
          new RegExp(`const\\s+${fieldName}\\s*=\\s*async`), // const fieldName = async
          new RegExp(`const\\s+${fieldName}\\s*=\\s*function`), // const fieldName = function
          new RegExp(`const\\s+${fieldName}\\s*=\\s*\\([^)]*\\)\\s*=>`) // const fieldName = (...) =>
        ];

        for (const pattern of fieldPatterns) {
          if (pattern.test(line)) {
            const fieldIndex = line.indexOf(fieldName);
            if (fieldIndex !== -1) {
              console.log(`[GraphQL Resolver Link] Found field ${fieldName} at line ${i + 1}, column ${fieldIndex}: ${line.trim()}`);
              const position = new vscode.Position(i, fieldIndex);
              return new vscode.Location(vscode.Uri.file(filePath), position);
            }
          }
        }

        // Exit the block when we've closed all braces and we're past the block start
        if (braceDepth === 0 && i > blockStartLine) {
          console.log(`[GraphQL Resolver Link] Exited ${fieldType} block at line ${i + 1}`);
          inCorrectBlock = false;
        }
      }
    }

    console.log(`[GraphQL Resolver Link] Function ${fieldName} not found in ${fieldType} block`);
    return undefined;
  }

  private async findTypeReferences(
    typeName: string,
    currentFilePath: string
  ): Promise<vscode.Location[]> {
    const references: vscode.Location[] = [];
    
    // Search upward from current file to find graphql directory structure
    let searchDir = path.dirname(currentFilePath);
    const maxDepth = 10;
    let depth = 0;

    while (depth < maxDepth) {
      // Check if we're in a graphql directory structure
      const graphqlPath = path.join(searchDir, 'graphql');
      try {
        if (fs.existsSync(graphqlPath) && fs.statSync(graphqlPath).isDirectory()) {
          await this.searchForTypeReferencesInDirectory(graphqlPath, typeName, references);
        }
      } catch (error) {
        console.error(`[GraphQL Resolver Link] Error checking graphql path ${graphqlPath}:`, error);
      }

      // Check for src/graphql structure
      const srcPath = path.join(searchDir, 'src');
      try {
        if (fs.existsSync(srcPath) && fs.statSync(srcPath).isDirectory()) {
          const graphqlInSrc = path.join(srcPath, 'graphql');
          if (fs.existsSync(graphqlInSrc) && fs.statSync(graphqlInSrc).isDirectory()) {
            await this.searchForTypeReferencesInDirectory(graphqlInSrc, typeName, references);
          }
          // Also search the src directory itself
          await this.searchForTypeReferencesInDirectory(srcPath, typeName, references);
        }
      } catch (error) {
        console.error(`[GraphQL Resolver Link] Error checking src/graphql path:`, error);
      }

      // Move up one directory
      const parentDir = path.dirname(searchDir);
      if (parentDir === searchDir) {
        break;
      }
      searchDir = parentDir;
      depth++;
    }

    // Fallback: search all workspace folders
    const workspaceFolders = vscode.workspace.workspaceFolders;
    if (workspaceFolders) {
      for (const folder of workspaceFolders) {
        const workspaceRoot = folder.uri.fsPath;
        const srcPath = path.join(workspaceRoot, 'src');
        if (fs.existsSync(srcPath)) {
          await this.searchForTypeReferencesInDirectory(srcPath, typeName, references);
        }
      }
    }

    return references;
  }

  private async searchForTypeReferencesInDirectory(
    dirPath: string,
    typeName: string,
    references: vscode.Location[]
  ): Promise<void> {
    const entries = fs.readdirSync(dirPath, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);

      if (entry.isDirectory()) {
        // Skip common directories
        if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'dist' || entry.name === 'out') {
          continue;
        }

        await this.searchForTypeReferencesInDirectory(fullPath, typeName, references);
      } else if (entry.isFile()) {
        // Check relevant file types
        if (entry.name.endsWith('.mts') || entry.name.endsWith('.ts') || entry.name.endsWith('.js')) {
          await this.findTypeReferencesInFile(fullPath, typeName, references);
        }
      }
    }
  }

  private async findTypeReferencesInFile(
    filePath: string,
    typeName: string,
    references: vscode.Location[]
  ): Promise<void> {
    let content: string;
    try {
      content = fs.readFileSync(filePath, 'utf8');
    } catch (error) {
      console.error(`[GraphQL Resolver Link] Error reading file ${filePath}:`, error);
      return;
    }
    const lines = content.split('\n');

    // Look for type references in various contexts
    const patterns = [
      // Field type references: "field: TypeName", "field: [TypeName]", "field: TypeName!"
      new RegExp(`:\\s*\\[?\\s*${typeName}\\b`),
      // Return type references: "): TypeName"
      new RegExp(`\\):\\s*\\[?\\s*${typeName}\\b`),
      // Union members: "union Foo = TypeName |" or "| TypeName"
      new RegExp(`=\\s*${typeName}\\b|\\|\\s*${typeName}\\b`),
      // Type definitions themselves: "type TypeName", "interface TypeName", etc.
      new RegExp(`^\\s*(type|interface|enum|union|input|scalar)\\s+${typeName}\\b`),
    ];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      for (const pattern of patterns) {
        if (pattern.test(line)) {
          const typeIndex = line.indexOf(typeName);
          if (typeIndex !== -1) {
            const position = new vscode.Position(i, typeIndex);
            references.push(new vscode.Location(vscode.Uri.file(filePath), position));
            break; // Only add one reference per line
          }
        }
      }
    }
  }
}

class GraphQLReferenceProvider implements vscode.ReferenceProvider {
  async provideReferences(
    document: vscode.TextDocument,
    position: vscode.Position,
    context: vscode.ReferenceContext,
    _token: vscode.CancellationToken
  ): Promise<vscode.Location[]> {
    const references: vscode.Location[] = [];
    const fileText = document.getText();
    const offset = document.offsetAt(position);
    const line = document.lineAt(position);
    const lineText = line.text;

    // Get the word at cursor position
    const wordRange = document.getWordRangeAtPosition(position);
    if (!wordRange) {
      return references;
    }
    const wordAtCursor = document.getText(wordRange);

    // Check if we're in a #graphql template literal
    const inGraphQLTemplate = this.findGraphQLTemplate(fileText, offset);

    // Check if we're on a type definition or type reference
    if (inGraphQLTemplate) {
      const typeDefinition = this.extractTypeDefinition(lineText, position.character);
      if (typeDefinition) {
        // We're on a type definition - find all usages
        const typeRefs = await this.findTypeReferences(typeDefinition);
        references.push(...typeRefs);

        // Include the current location if requested
        if (context.includeDeclaration) {
          references.push(new vscode.Location(document.uri, position));
        }

        return references;
      }

      // Check if we're on a custom type reference (not a definition)
      const customType = this.extractCustomType(lineText, position.character);
      if (customType) {
        // We're on a type reference - find the definition and all usages
        const typeRefs = await this.findTypeReferences(customType);
        references.push(...typeRefs);

        // Include the current location if requested
        if (context.includeDeclaration) {
          references.push(new vscode.Location(document.uri, position));
        }

        return references;
      }
    }

    // Check if we're in a schema file (for field references)
    const isSchemaFile = this.isSchemaFile(document.fileName);
    // Check if we're in a resolver file
    const isResolverFile = this.isResolverFile(document.fileName);

    if (isSchemaFile) {
      // Find references in resolver files
      const fieldType = this.determineFieldType(document.fileName);
      if (fieldType) {
        const resolverRefs = await this.findResolverReferences(
          document.fileName,
          wordAtCursor,
          fieldType
        );
        references.push(...resolverRefs);
      }
    } else if (isResolverFile) {
      // Find references in schema files
      const fieldType = this.findResolverBlockType(fileText, offset);
      if (fieldType) {
        const schemaRefs = await this.findSchemaReferences(
          document.fileName,
          wordAtCursor,
          fieldType
        );
        references.push(...schemaRefs);
      }
    }

    // Include the current location if requested
    if (context.includeDeclaration) {
      references.push(new vscode.Location(document.uri, position));
    }

    return references;
  }

  private isSchemaFile(fileName: string): boolean {
    const normalized = fileName.toLowerCase();
    return (
      normalized.includes('queries.mts') ||
      normalized.includes('queries.ts') ||
      normalized.includes('queries.js') ||
      normalized.includes('mutations.mts') ||
      normalized.includes('mutations.ts') ||
      normalized.includes('mutations.js') ||
      normalized.includes('subscriptions.mts') ||
      normalized.includes('subscriptions.ts') ||
      normalized.includes('subscriptions.js')
    );
  }

  private isResolverFile(fileName: string): boolean {
    const normalized = fileName.toLowerCase();
    return (
      normalized.includes('resolvers.mts') ||
      normalized.includes('resolvers.ts') ||
      normalized.includes('resolvers.js')
    );
  }

  private determineFieldType(fileName: string): 'queries' | 'mutations' | 'subscriptions' | null {
    const normalized = fileName.toLowerCase();

    if (
      normalized.includes('queries.mts') ||
      normalized.includes('queries.ts') ||
      normalized.includes('queries.js')
    ) {
      return 'queries';
    } else if (
      normalized.includes('mutations.mts') ||
      normalized.includes('mutations.ts') ||
      normalized.includes('mutations.js')
    ) {
      return 'mutations';
    } else if (
      normalized.includes('subscriptions.mts') ||
      normalized.includes('subscriptions.ts') ||
      normalized.includes('subscriptions.js')
    ) {
      return 'subscriptions';
    }

    return null;
  }

  private findResolverBlockType(
    content: string,
    offset: number
  ): 'queries' | 'mutations' | 'subscriptions' | null {
    const lines = content.substring(0, offset).split('\n');
    let currentBlock: 'queries' | 'mutations' | 'subscriptions' | null = null;
    let braceDepth = 0;
    let lastBlockStartLine = -1;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      if (/(const\s+)?queries\s*(:\s*\w+)?\s*=/.test(line)) {
        currentBlock = 'queries';
        braceDepth = 0;
        lastBlockStartLine = i;
      } else if (/(const\s+)?mutations\s*(:\s*\w+)?\s*=/.test(line)) {
        currentBlock = 'mutations';
        braceDepth = 0;
        lastBlockStartLine = i;
      } else if (/(const\s+)?subscriptions\s*(:\s*\w+)?\s*=/.test(line)) {
        currentBlock = 'subscriptions';
        braceDepth = 0;
        lastBlockStartLine = i;
      }

      const openBraces = (line.match(/{/g) || []).length;
      const closeBraces = (line.match(/}/g) || []).length;
      braceDepth += openBraces - closeBraces;

      if (braceDepth <= 0 && currentBlock && i > lastBlockStartLine) {
        currentBlock = null;
      }
    }

    return currentBlock;
  }

  private async findResolverReferences(
    schemaFile: string,
    fieldName: string,
    fieldType: 'queries' | 'mutations' | 'subscriptions'
  ): Promise<vscode.Location[]> {
    const references: vscode.Location[] = [];
    const dir = path.dirname(schemaFile);

    const resolverPaths = [
      path.join(dir, 'resolvers.mts'),
      path.join(dir, 'resolvers.ts'),
      path.join(dir, 'resolvers.js'),
    ];

    for (const resolverPath of resolverPaths) {
      if (fs.existsSync(resolverPath)) {
        const locations = await this.findFieldReferencesInFile(
          resolverPath,
          fieldName,
          fieldType
        );
        references.push(...locations);
      }
    }

    return references;
  }

  private async findSchemaReferences(
    resolverFile: string,
    fieldName: string,
    fieldType: 'queries' | 'mutations' | 'subscriptions'
  ): Promise<vscode.Location[]> {
    const references: vscode.Location[] = [];
    const dir = path.dirname(resolverFile);

    const schemaFiles = [
      path.join(dir, `${fieldType}.mts`),
      path.join(dir, `${fieldType}.ts`),
      path.join(dir, `${fieldType}.js`),
    ];

    for (const schemaPath of schemaFiles) {
      if (fs.existsSync(schemaPath)) {
        const location = await this.findFieldInSchema(schemaPath, fieldName);
        if (location) {
          references.push(location);
        }
      }
    }

    return references;
  }

  private async findFieldReferencesInFile(
    filePath: string,
    fieldName: string,
    fieldType: string
  ): Promise<vscode.Location[]> {
    const locations: vscode.Location[] = [];
    let content: string;
    try {
      content = fs.readFileSync(filePath, 'utf8');
    } catch (error) {
      console.error(`[GraphQL Resolver Link] Error reading resolver file ${filePath}:`, error);
      return locations;
    }
    const lines = content.split('\n');

    let inCorrectBlock = false;
    let braceDepth = 0;
    let blockStartLine = -1;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      const blockStartRegex = new RegExp(`(const\\s+)?${fieldType}\\s*(:\\s*\\w+)?\\s*=`);
      if (blockStartRegex.test(line)) {
        inCorrectBlock = true;
        braceDepth = 0;
        blockStartLine = i;
      }

      if (inCorrectBlock) {
        const openBraces = (line.match(/{/g) || []).length;
        const closeBraces = (line.match(/}/g) || []).length;
        braceDepth += openBraces - closeBraces;

        const fieldPatterns = [
          new RegExp(`\\b${fieldName}\\s*:\\s*async\\s*\\(`),
          new RegExp(`\\b${fieldName}\\s*:\\s*function\\s*\\(`),
          new RegExp(`\\b${fieldName}\\s*:\\s*\\([^)]*\\)\\s*=>`),
          new RegExp(`\\b${fieldName}\\s*:\\s*\\w+\\s*=>`),
          new RegExp(`const\\s+${fieldName}\\s*=\\s*async`),
          new RegExp(`const\\s+${fieldName}\\s*=\\s*function`),
          new RegExp(`const\\s+${fieldName}\\s*=\\s*\\([^)]*\\)\\s*=>`),
        ];

        for (const pattern of fieldPatterns) {
          if (pattern.test(line)) {
            const fieldIndex = line.indexOf(fieldName);
            if (fieldIndex !== -1) {
              const position = new vscode.Position(i, fieldIndex);
              locations.push(new vscode.Location(vscode.Uri.file(filePath), position));
            }
          }
        }

        if (braceDepth === 0 && i > blockStartLine) {
          inCorrectBlock = false;
        }
      }
    }

    return locations;
  }

  private async findFieldInSchema(
    schemaPath: string,
    fieldName: string
  ): Promise<vscode.Location | undefined> {
    const content = fs.readFileSync(schemaPath, 'utf8');
    const lines = content.split('\n');

    // Look for the field definition: fieldName(...): Type or fieldName: Type
    // This handles both single-line and multi-line field definitions
    // Pattern: fieldName followed by ( or :
    const fieldPattern = new RegExp(`\\b${fieldName}\\s*(?:\\(|:)`);

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      if (fieldPattern.test(line)) {
        const position = new vscode.Position(i, line.indexOf(fieldName));
        return new vscode.Location(vscode.Uri.file(schemaPath), position);
      }
    }

    return undefined;
  }

  private findGraphQLTemplate(text: string, offset: number): boolean {
    // Find all #graphql template literal regions
    const regex = /`#graphql[\s\S]*?`/g;
    let match;

    while ((match = regex.exec(text)) !== null) {
      const start = match.index;
      const end = start + match[0].length;

      if (offset >= start && offset <= end) {
        return true;
      }
    }

    return false;
  }

  private extractTypeDefinition(lineText: string, charPosition: number): string | null {
    // Check if we're on a type definition line
    const typeDefPatterns = [
      /^\s*(type)\s+([A-Z][A-Za-z0-9_]*)/,
      /^\s*(interface)\s+([A-Z][A-Za-z0-9_]*)/,
      /^\s*(enum)\s+([A-Z][A-Za-z0-9_]*)/,
      /^\s*(union)\s+([A-Z][A-Za-z0-9_]*)/,
      /^\s*(input)\s+([A-Z][A-Za-z0-9_]*)/,
      /^\s*(scalar)\s+([A-Z][A-Za-z0-9_]*)/,
    ];

    for (const pattern of typeDefPatterns) {
      const match = pattern.exec(lineText);
      if (match) {
        const typeName = match[2];
        const typeStart = match.index + match[0].indexOf(typeName);
        const typeEnd = typeStart + typeName.length;

        if (charPosition >= typeStart && charPosition <= typeEnd) {
          return typeName;
        }
      }
    }

    return null;
  }

  private extractCustomType(lineText: string, charPosition: number): string | null {
    // Match GraphQL type references in schema syntax
    const typePattern = /:\s*(\[?)\s*([A-Z][A-Za-z0-9_]*)/g;

    let match;
    while ((match = typePattern.exec(lineText)) !== null) {
      const typeName = match[2];
      const typeStart = match.index + match[0].indexOf(typeName);
      const typeEnd = typeStart + typeName.length;

      if (charPosition >= typeStart && charPosition <= typeEnd) {
        // Skip primitive GraphQL types
        const primitiveTypes = ['String', 'Int', 'Float', 'Boolean', 'ID'];
        if (primitiveTypes.includes(typeName)) {
          return null;
        }

        return typeName;
      }
    }

    // Also check for return types: "): TypeName"
    const returnTypePattern = /\):\s*(\[?)\s*([A-Z][A-Za-z0-9_]*)/g;

    while ((match = returnTypePattern.exec(lineText)) !== null) {
      const typeName = match[2];
      const typeStart = match.index + match[0].indexOf(typeName);
      const typeEnd = typeStart + typeName.length;

      if (charPosition >= typeStart && charPosition <= typeEnd) {
        const primitiveTypes = ['String', 'Int', 'Float', 'Boolean', 'ID'];
        if (primitiveTypes.includes(typeName)) {
          return null;
        }

        return typeName;
      }
    }

    // Also check for union type members: "union Foo = TypeA | TypeB | TypeC"
    const unionPattern = /=\s*([A-Z][A-Za-z0-9_]*)/g;
    while ((match = unionPattern.exec(lineText)) !== null) {
      const typeName = match[1];
      const typeStart = match.index + match[0].indexOf(typeName);
      const typeEnd = typeStart + typeName.length;

      if (charPosition >= typeStart && charPosition <= typeEnd) {
        return typeName;
      }
    }

    // Also check for union pipe-separated types: "| TypeName"
    const unionPipePattern = /\|\s*([A-Z][A-Za-z0-9_]*)/g;
    while ((match = unionPipePattern.exec(lineText)) !== null) {
      const typeName = match[1];
      const typeStart = match.index + match[0].indexOf(typeName);
      const typeEnd = typeStart + typeName.length;

      if (charPosition >= typeStart && charPosition <= typeEnd) {
        return typeName;
      }
    }

    return null;
  }

  private async findTypeReferences(typeName: string): Promise<vscode.Location[]> {
    const references: vscode.Location[] = [];
    const workspaceFolders = vscode.workspace.workspaceFolders;
    if (!workspaceFolders) {
      return references;
    }

    const workspaceRoot = workspaceFolders[0].uri.fsPath;
    const srcPath = path.join(workspaceRoot, 'src');

    if (fs.existsSync(srcPath)) {
      await this.searchForTypeReferencesInDirectory(srcPath, typeName, references);
    }

    return references;
  }

  private async searchForTypeReferencesInDirectory(
    dirPath: string,
    typeName: string,
    references: vscode.Location[]
  ): Promise<void> {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dirPath, { withFileTypes: true });
    } catch (error) {
      console.error(`[GraphQL Resolver Link] Error reading directory ${dirPath}:`, error);
      return;
    }

    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);

      if (entry.isDirectory()) {
        // Skip common directories
        if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'dist' || entry.name === 'out') {
          continue;
        }

        await this.searchForTypeReferencesInDirectory(fullPath, typeName, references);
      } else if (entry.isFile()) {
        // Check relevant file types
        if (entry.name.endsWith('.mts') || entry.name.endsWith('.ts') || entry.name.endsWith('.js')) {
          await this.findTypeReferencesInFile(fullPath, typeName, references);
        }
      }
    }
  }

  private async findTypeReferencesInFile(
    filePath: string,
    typeName: string,
    references: vscode.Location[]
  ): Promise<void> {
    let content: string;
    try {
      content = fs.readFileSync(filePath, 'utf8');
    } catch (error) {
      console.error(`[GraphQL Resolver Link] Error reading file ${filePath}:`, error);
      return;
    }
    const lines = content.split('\n');

    // Look for type references in various contexts
    const patterns = [
      // Field type references: "field: TypeName", "field: [TypeName]", "field: TypeName!"
      new RegExp(`:\\s*\\[?\\s*${typeName}\\b`),
      // Return type references: "): TypeName"
      new RegExp(`\\):\\s*\\[?\\s*${typeName}\\b`),
      // Union members: "union Foo = TypeName |" or "| TypeName"
      new RegExp(`=\\s*${typeName}\\b|\\|\\s*${typeName}\\b`),
      // Type definitions themselves: "type TypeName", "interface TypeName", etc.
      new RegExp(`^\\s*(type|interface|enum|union|input|scalar)\\s+${typeName}\\b`),
    ];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      for (const pattern of patterns) {
        if (pattern.test(line)) {
          const typeIndex = line.indexOf(typeName);
          if (typeIndex !== -1) {
            const position = new vscode.Position(i, typeIndex);
            references.push(new vscode.Location(vscode.Uri.file(filePath), position));
            break; // Only add one reference per line
          }
        }
      }
    }
  }
}
