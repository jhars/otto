#!/usr/bin/env node

/**
 * GMF Hook Context Injector - Enhanced
 *
 * Intercepts /gmf-* command submissions and auto-injects relevant documentation context
 * with support for memory injection and special command handling.
 *
 * This script implements a 5-step auto-discovery process:
 * 1. Parse GMF_COMMANDS.json to discover all available subcommands
 * 2. Accept subcommand input (/gmf-[command])
 * 3. Auto-load context (documentation files) from GMF_CONTEXT_INDEX.md
 * 4. Route to memory (inject memoryId if available) for enhanced context
 * 5. Handle special types (isUtilityCommand entries with custom data repositories)
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PROJECT_ROOT = process.env.PROJECT_ROOT || '.';
const GMF_COMMANDS_JSON = path.join(PROJECT_ROOT, process.env.GMF_COMMANDS_JSON || 'resources/gql-mcp-fullstack-code-designer/docs/GMF_COMMANDS.json');
const GMF_CONTEXT_INDEX = path.join(PROJECT_ROOT, process.env.GMF_CONTEXT_INDEX || 'resources/gql-mcp-fullstack-code-designer/docs/GMF_CONTEXT_INDEX.md');

/**
 * Parse the command name from input
 */
function extractCommandName(input) {
  const match = input.match(/^\/gmf-[\w-]+/);
  return match ? match[0] : null;
}

/**
 * Load and parse GMF_COMMANDS.json
 */
function loadCommandsConfig() {
  try {
    const content = fs.readFileSync(GMF_COMMANDS_JSON, 'utf8');
    return JSON.parse(content);
  } catch (error) {
    console.error(`Failed to load GMF_COMMANDS.json: ${error.message}`);
    return null;
  }
}

/**
 * Load and parse GMF_CONTEXT_INDEX.md
 */
function loadContextIndex() {
  try {
    return fs.readFileSync(GMF_CONTEXT_INDEX, 'utf8');
  } catch (error) {
    console.error(`Failed to load GMF_CONTEXT_INDEX.md: ${error.message}`);
    return null;
  }
}

/**
 * STEP 1: Parse GMF_COMMANDS.json to discover all subcommands
 * Returns command metadata for auto-discovery
 */
function discoverCommands() {
  const config = loadCommandsConfig();
  if (!config || !config.commands) {
    return [];
  }

  return config.commands.map(cmd => ({
    name: cmd.currentName,
    displayName: cmd.currentName.replace('/gmf-', ''),
    description: cmd.description,
    memoryId: cmd.memoryId,
    isUtilityCommand: cmd.isUtilityCommand || false,
    dataRepository: cmd.dataRepository || null
  }));
}

/**
 * STEP 2: Accept and validate subcommand input
 * Extracts and validates command name from user input
 */
function validateCommand(commandName, availableCommands) {
  const command = availableCommands.find(cmd => cmd.name === commandName);
  if (!command) {
    return {
      valid: false,
      error: `Unknown command: ${commandName}. Available commands: ${availableCommands.map(c => c.name).join(', ')}`
    };
  }
  return {
    valid: true,
    command: command
  };
}

/**
 * STEP 4: Route to memory - Prepare memory injection
 * Returns memory context information if memoryId is available
 */
function prepareMemoryContext(command) {
  if (!command.memoryId) {
    return null;
  }

  return {
    memoryId: command.memoryId,
    note: `This command has associated Claude memory (ID: ${command.memoryId}) which provides specialized context.`
  };
}

/**
 * STEP 5: Handle special types - Process utility commands
 * Returns special handling instructions for non-standard commands
 */
function handleSpecialCommandType(command) {
  if (!command.isUtilityCommand) {
    return null;
  }

  return {
    isUtilityCommand: true,
    dataRepository: command.dataRepository,
    note: `This is a utility command that stores data in: ${command.dataRepository}`
  };
}

/**
 * Extract documentation mappings from the context index markdown
 */
function parseCommandMappings(markdown) {
  const mappings = {};

  // Find all command sections (e.g., "### /gmf-plan")
  const commandSectionRegex = /### (\/gmf-[\w-]+)\n+([\s\S]*?)(?=### \/gmf-|## |$)/g;
  let match;

  while ((match = commandSectionRegex.exec(markdown)) !== null) {
    const commandName = match[1];
    const sectionContent = match[2];

    // Extract priority docs from table
    const docs = {
      CRITICAL: [],
      HIGH: [],
      REFERENCE: []
    };

    // Parse the table of docs
    const tableRegex = /\| (CRITICAL|HIGH|REFERENCE)\s*\|\s*`([^`]+)`\s*\|/g;
    let tableMatch;

    while ((tableMatch = tableRegex.exec(sectionContent)) !== null) {
      const priority = tableMatch[1];
      const docPath = tableMatch[2];
      docs[priority].push(docPath);
    }

    mappings[commandName] = docs;
  }

  return mappings;
}

/**
 * Resolve doc paths to absolute file paths
 */
function resolveDocs(docPaths, priority) {
  return docPaths
    .map(docPath => {
      // Handle relative paths - docs can be in resources/docs/ or resources/gql-mcp-fullstack-code-designer/docs/
      let fullPath = docPath;

      if (!fullPath.startsWith('/')) {
        // First try as-is from PROJECT_ROOT
        let candidate = path.join(PROJECT_ROOT, fullPath);
        if (fs.existsSync(candidate)) {
          fullPath = candidate;
        } else {
          // Try in resources/docs/
          candidate = path.join(PROJECT_ROOT, 'resources/docs', docPath);
          if (fs.existsSync(candidate)) {
            fullPath = candidate;
          } else {
            // Try in gql-mcp-fullstack-code-designer/docs/
            candidate = path.join(PROJECT_ROOT, 'resources/gql-mcp-fullstack-code-designer/docs', docPath);
            if (fs.existsSync(candidate)) {
              fullPath = candidate;
            }
          }
        }
      }

      return {
        docPath: docPath,
        fullPath: fullPath,
        exists: fs.existsSync(fullPath)
      };
    })
    .filter(doc => {
      if (!doc.exists) {
        console.warn(`Warning: Documentation file not found: ${doc.docPath}`);
      }
      return doc.exists;
    });
}

/**
 * Load doc content from files
 */
function loadDocContent(resolvedDocs) {
  return resolvedDocs
    .map(doc => {
      try {
        const content = fs.readFileSync(doc.fullPath, 'utf8');
        return {
          path: doc.docPath,
          content: content
        };
      } catch (error) {
        console.warn(`Failed to read ${doc.docPath}: ${error.message}`);
        return null;
      }
    })
    .filter(Boolean);
}

/**
 * Format injected context for display
 */
function formatContextInjection(commandName, docs, memoryContext) {
  let formatted = '';

  formatted += `\n${'='.repeat(80)}\n`;
  formatted += `GMF Context Injection: ${commandName}\n`;
  formatted += `${'='.repeat(80)}\n\n`;

  formatted += `📚 Loaded Documentation (Priority: CRITICAL → HIGH):\n\n`;

  docs.forEach((doc, index) => {
    formatted += `[${index + 1}] ${doc.path}\n`;
  });

  // Include memory context if available
  if (memoryContext) {
    formatted += `\n💾 Enhanced Context:\n`;
    formatted += `Memory ID: ${memoryContext.memoryId}\n`;
    formatted += `${memoryContext.note}\n`;
  }

  formatted += `\n${'='.repeat(80)}\n`;
  formatted += `Full context has been loaded into your session.\n`;
  formatted += `${'='.repeat(80)}\n\n`;

  return formatted;
}

/**
 * Main hook handler - Implements 5-step auto-discovery process
 */
function handleCommandSubmit(input) {
  const commandName = extractCommandName(input);

  if (!commandName) {
    return null; // Not a /gmf-* command
  }

  // STEP 1: Parse GMF_COMMANDS.json to discover all subcommands
  const availableCommands = discoverCommands();
  if (availableCommands.length === 0) {
    return { error: 'Failed to discover GMF commands from configuration' };
  }

  // STEP 2: Accept and validate subcommand input
  const validation = validateCommand(commandName, availableCommands);
  if (!validation.valid) {
    return { error: validation.error };
  }
  const command = validation.command;

  // STEP 5: Handle special types (check early for utility commands)
  const specialType = handleSpecialCommandType(command);
  if (specialType && specialType.isUtilityCommand) {
    return {
      success: true,
      command: commandName,
      isUtilityCommand: true,
      dataRepository: specialType.dataRepository,
      note: specialType.note,
      formattedOutput: `⚙️  Utility Command: ${commandName}\n${specialType.note}\n`
    };
  }

  // STEP 3: Auto-load context (documentation files)
  const contextIndex = loadContextIndex();
  if (!contextIndex) {
    return { error: 'Failed to load GMF context index' };
  }

  // Parse command mappings
  const mappings = parseCommandMappings(contextIndex);

  if (!mappings[commandName]) {
    return { error: `No context mapping found for ${commandName}` };
  }

  // Get docs for this command (CRITICAL + HIGH priority)
  const criticalDocs = resolveDocs(mappings[commandName].CRITICAL, 'CRITICAL');
  const highDocs = resolveDocs(mappings[commandName].HIGH, 'HIGH');
  const allDocs = [...criticalDocs, ...highDocs];

  if (allDocs.length === 0) {
    return {
      warning: `No documentation files found for ${commandName}`,
      command: commandName
    };
  }

  // Load doc content
  const loadedDocs = loadDocContent(allDocs);

  // STEP 4: Route to memory (prepare memory injection)
  const memoryContext = prepareMemoryContext(command);

  // Format for output
  const formatted = formatContextInjection(commandName, loadedDocs, memoryContext);

  return {
    success: true,
    command: commandName,
    docsLoaded: loadedDocs.length,
    memoryId: memoryContext ? memoryContext.memoryId : null,
    formattedOutput: formatted,
    docs: loadedDocs,
    description: command.description
  };
}

/**
 * CLI Entry Point
 */
const input = process.argv[2] || '';

const result = handleCommandSubmit(input);

if (result) {
  if (result.error) {
    console.error(`❌ Error: ${result.error}`);
    process.exit(1);
  }

  if (result.warning) {
    console.warn(`⚠️  Warning: ${result.warning}`);
  }

  if (result.success) {
    console.log(result.formattedOutput);
    console.log(`Successfully loaded ${result.docsLoaded} documentation file(s)`);
  }
}

export {
  handleCommandSubmit,
  extractCommandName,
  parseCommandMappings,
  loadCommandsConfig,
  loadContextIndex,
  discoverCommands,
  validateCommand,
  prepareMemoryContext,
  handleSpecialCommandType
};
