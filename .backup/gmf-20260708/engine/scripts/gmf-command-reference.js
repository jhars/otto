#!/usr/bin/env node

/**
 * GMF Command Reference Generator
 *
 * This script discovers all available GMF commands and generates a reference
 * showing command metadata, memory IDs, and auto-loaded documentation.
 *
 * Usage:
 *   node gmf-command-reference.js              # Show all commands
 *   node gmf-command-reference.js --json       # Output as JSON
 *   node gmf-command-reference.js /gmf-fullstack  # Show details for specific command
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PROJECT_ROOT = process.env.PROJECT_ROOT || '.';
const GMF_COMMANDS_JSON = path.join(PROJECT_ROOT, 'resources/gql-mcp-fullstack-code-designer/docs/GMF_COMMANDS.json');
const COMMAND_DOC_MAPPING = path.join(PROJECT_ROOT, '.cursor/COMMAND_DOC_MAPPING.md');

/**
 * Load and parse GMF_COMMANDS.json
 */
function loadCommands() {
  try {
    const content = fs.readFileSync(GMF_COMMANDS_JSON, 'utf8');
    return JSON.parse(content);
  } catch (error) {
    console.error(`Failed to load GMF_COMMANDS.json: ${error.message}`);
    return null;
  }
}

/**
 * Load command documentation mappings from markdown file
 */
function loadDocMappings() {
  try {
    const content = fs.readFileSync(COMMAND_DOC_MAPPING, 'utf8');
    return content;
  } catch (error) {
    console.warn(`Could not load documentation mappings: ${error.message}`);
    return null;
  }
}

/**
 * Extract documentation for a specific command from the mapping markdown
 */
function extractCommandDocs(commandName, markdown) {
  if (!markdown) return null;

  // Escape special regex characters in command name
  const escapedName = commandName.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&');
  try {
    const regex = new RegExp(`### ${escapedName}\n\\*\\*Purpose:\\*\\*[\\s\\S]*?(?=###|$)`, 'm');
    const match = markdown.match(regex);
    return match ? match[0] : null;
  } catch (error) {
    // If regex fails, just return null
    return null;
  }
}

/**
 * Format a single command for display
 */
function formatCommand(cmd, docs = null) {
  let output = '';
  output += `\n  ${cmd.currentName}\n`;
  output += `  ${'─'.repeat(cmd.currentName.length)}\n`;
  output += `  ${cmd.description}\n`;

  if (cmd.memoryId) {
    output += `  Memory ID: ${cmd.memoryId}\n`;
  }

  if (cmd.isUtilityCommand) {
    output += `  ⚙️  Utility Command\n`;
    if (cmd.dataRepository) {
      output += `  Data Repository: ${cmd.dataRepository}\n`;
    }
  }

  if (docs) {
    output += `\n${docs}`;
  }

  return output;
}

/**
 * Format all commands for display
 */
function formatAllCommands(config, docMappings, filter = null) {
  if (!config || !config.commands) {
    return 'No commands found';
  }

  let output = '\n';
  output += `${'='.repeat(80)}\n`;
  output += `GMF Commands Reference (${config.commands.length} commands)\n`;
  output += `${'='.repeat(80)}\n`;

  // Group by category
  const categories = {
    'Planning & Architecture': ['/gmf-plan', '/gmf-context'],
    'Full-Stack Development': ['/gmf-fullstack', '/gmf-fullstack-chore'],
    'Server-Side': ['/gmf-server-new', '/gmf-server-update'],
    'Client-Side': ['/gmf-client-new', '/gmf-client-ui-update', '/gmf-client-chore'],
    'Debugging & Troubleshooting': ['/gmf-debug'],
    'Design Integration': ['/gmf-design'],
    'Database & Migrations': ['/gmf-migrate-approve', '/gmf-preflight-check', '/gmf-seed-data'],
    'System & Tooling': ['/gmf-tooling', '/gmf-inprocess'],
    'Utilities': ['/throttle-example']
  };

  Object.entries(categories).forEach(([category, commandNames]) => {
    const categoryCommands = config.commands.filter(cmd => commandNames.includes(cmd.currentName));

    if (categoryCommands.length > 0) {
      output += `\n${category}\n`;
      output += `${'─'.repeat(category.length)}\n`;

      categoryCommands.forEach(cmd => {
        const isDocs = docMappings ? extractCommandDocs(cmd.currentName, docMappings) : null;
        output += formatCommand(cmd, null);
      });
    }
  });

  output += `\n${'='.repeat(80)}\n`;
  return output;
}

/**
 * Format command as JSON
 */
function formatCommandAsJSON(config) {
  if (!config || !config.commands) {
    return JSON.stringify({ error: 'No commands found' }, null, 2);
  }

  const commands = config.commands.map(cmd => ({
    name: cmd.currentName,
    description: cmd.description,
    memoryId: cmd.memoryId || null,
    isUtilityCommand: cmd.isUtilityCommand || false,
    dataRepository: cmd.dataRepository || null
  }));

  return JSON.stringify(commands, null, 2);
}

/**
 * Show detailed info for a specific command
 */
function showCommandDetails(commandName, config, docMappings) {
  if (!config || !config.commands) {
    return 'No commands found';
  }

  const cmd = config.commands.find(c => c.currentName === commandName);
  if (!cmd) {
    return `Command not found: ${commandName}`;
  }

  let output = '\n';
  output += `${'='.repeat(80)}\n`;
  output += `GMF Command Details: ${commandName}\n`;
  output += `${'='.repeat(80)}\n`;

  output += formatCommand(cmd);

  if (docMappings) {
    const docs = extractCommandDocs(commandName, docMappings);
    if (docs) {
      output += `\nDocumentation Context:\n`;
      output += `${'─'.repeat(22)}\n`;
      output += docs;
    }
  }

  output += `\n${'='.repeat(80)}\n`;
  return output;
}

/**
 * Main entry point
 */
function main() {
  const args = process.argv.slice(2);
  const config = loadCommands();

  if (!config) {
    console.error('Failed to load GMF configuration');
    process.exit(1);
  }

  const docMappings = loadDocMappings();

  if (args.includes('--json')) {
    console.log(formatCommandAsJSON(config));
  } else if (args.length > 0 && args[0].startsWith('/gmf-')) {
    console.log(showCommandDetails(args[0], config, docMappings));
  } else {
    console.log(formatAllCommands(config, docMappings));
  }
}

main();

export {
  loadCommands,
  loadDocMappings,
  extractCommandDocs,
  formatCommand,
  formatAllCommands,
  formatCommandAsJSON,
  showCommandDetails
};
