import inquirer from 'inquirer';
import chalk from 'chalk';
import ora from 'ora';
import { FigmaClient } from '../figma/api.js';
import { parseNode } from '../figma/parser.js';

/**
 * Figma integration wizard
 * @param {Object} config - Configuration object
 * @returns {Promise<Object>} Figma data
 */
export async function figmaWizard(config) {
  console.log(chalk.cyan('\n🎨 Figma Integration\n'));

  // Check if Figma token is configured
  if (!config.figma.apiToken) {
    console.log(chalk.yellow('⚠️  Figma API token not configured'));
    console.log(chalk.gray('   Set FIGMA_API_TOKEN in your .env file'));
    console.log(chalk.gray('   Get your token at: https://www.figma.com/developers/api#access-tokens'));
    
    const { skip } = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'skip',
        message: 'Skip Figma integration for now?',
        default: true
      }
    ]);

    if (skip) {
      return null;
    }
  }

  // Choose integration level
  const { integrationLevel } = await inquirer.prompt([
    {
      type: 'list',
      name: 'integrationLevel',
      message: 'Figma integration level:',
      choices: [
        {
          name: 'Full auto-generation (colors, typography, layout → complete component)',
          value: 'full'
        },
        {
          name: 'Structure-focused (hierarchy only, manual styles)',
          value: 'structure'
        },
        {
          name: 'Guided scaffold (skeleton with placeholders)',
          value: 'scaffold'
        }
      ]
    }
  ]);

  // Get Figma URL
  const { figmaUrl } = await inquirer.prompt([
    {
      type: 'input',
      name: 'figmaUrl',
      message: 'Enter Figma file URL or share link:',
      validate: (input) => {
        if (!input) return 'Figma URL is required';
        if (!input.includes('figma.com')) return 'Invalid Figma URL';
        return true;
      }
    }
  ]);

  // Fetch from Figma
  const spinner = ora('Fetching component from Figma...').start();

  try {
    const client = new FigmaClient(config.figma.apiToken);
    const { fileKey, nodeId } = client.parseUrl(figmaUrl);

    let nodeData;
    if (nodeId) {
      nodeData = await client.getNode(fileKey, nodeId);
    } else {
      const file = await client.getFile(fileKey);
      // Use first page if no specific node
      nodeData = { document: file.document.children[0] };
    }

    const parsedNode = parseNode(nodeData);
    
    spinner.succeed(chalk.green('✓ Fetched component from Figma'));
    
    // Display component structure
    displayComponentTree(parsedNode);

    return {
      integrationLevel,
      parsedNode,
      fileKey,
      nodeId
    };

  } catch (error) {
    spinner.fail(chalk.red('Failed to fetch from Figma'));
    console.error(chalk.red(error.message));
    return null;
  }
}

/**
 * Display component tree structure
 * @param {Object} node - Parsed node
 * @param {number} depth - Current depth
 */
function displayComponentTree(node, depth = 0) {
  const indent = '  '.repeat(depth);
  const prefix = depth === 0 ? '\n📦 ' : '├── ';
  
  console.log(chalk.cyan(`${indent}${prefix}${node.name} (${node.type})`));
  
  if (node.children && node.children.length > 0) {
    node.children.forEach((child, index) => {
      displayComponentTree(child, depth + 1);
    });
  }
}







