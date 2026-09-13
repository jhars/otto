import inquirer from 'inquirer';
import chalk from 'chalk';
import { featureWizard } from './featureWizard.js';
import { figmaWizard } from './figmaWizard.js';
import { generateComponent } from '../generators/component.js';
import { safeWriteFile } from '../utils/fileWriter.js';
import { getClientPath } from '../utils/config.js';
import { promptWithHistory } from '../utils/promptWithHistory.js';
import path from 'path';

/**
 * Main menu - entry point for the tool
 * @param {Object} config - Configuration object
 */
export async function mainMenu(config) {
  console.log(chalk.bold.cyan('\n╔═══════════════════════════════════════╗'));
  console.log(chalk.bold.cyan('║   GQL AI Generator                    ║'));
  console.log(chalk.bold.cyan('╚═══════════════════════════════════════╝\n'));

  console.log(chalk.gray(`Project: ${config.projectName}`));
  console.log(chalk.gray(`Tip: Use ↑/↓ arrow keys to browse previous prompts\n`));

  // Step 1: Get feature description with history support
  const description = await promptWithHistory(
    '? What do you want to build? (2-5 sentences describing the feature)',
    (input) => {
      if (!input || input.trim().length < 10) {
        return 'Please provide a more detailed description (at least 10 characters)';
      }
      return true;
    }
  );

  // Analyze description (simple keyword detection)
  const analysis = analyzeDescription(description);
  
  if (analysis.entityName) {
    console.log(chalk.gray(`\n💡 Detected:`));
    console.log(chalk.gray(`   Entity: "${analysis.entityName}"`));
    if (analysis.operations.length > 0) {
      console.log(chalk.gray(`   Operations: ${analysis.operations.join(', ')}`));
    }
  }

  // Step 2: Choose action
  const { action } = await inquirer.prompt([
    {
      type: 'list',
      name: 'action',
      message: '\nWhat would you like to do?',
      choices: [
        {
          name: 'A) Build a new feature (full pipeline: DB → Server → Client)',
          value: 'new_feature'
        },
        {
          name: 'B) Add to an existing feature (extend existing module)',
          value: 'extend_feature'
        },
        {
          name: 'C) Add column to existing table + update queries/mutations',
          value: 'add_column'
        },
        {
          name: 'D) Generate React Native component from Figma',
          value: 'figma_only'
        }
      ]
    }
  ]);

  // Execute action
  switch (action) {
    case 'new_feature':
      await handleNewFeature(config, analysis);
      break;
    case 'extend_feature':
      await handleExtendFeature(config);
      break;
    case 'add_column':
      await handleAddColumn(config);
      break;
    case 'figma_only':
      await handleFigmaOnly(config);
      break;
  }
}

/**
 * Analyze description to extract entity name and operations
 * @param {string} description - User description
 * @returns {Object} Analysis result
 */
function analyzeDescription(description) {
  const result = {
    entityName: null,
    operations: []
  };

  // Simple keyword detection for operations
  const operationKeywords = {
    create: ['create', 'add', 'new'],
    read: ['read', 'get', 'fetch', 'list', 'view'],
    update: ['update', 'edit', 'modify', 'change'],
    delete: ['delete', 'remove']
  };

  const lower = description.toLowerCase();
  
  for (const [op, keywords] of Object.entries(operationKeywords)) {
    if (keywords.some(kw => lower.includes(kw))) {
      result.operations.push(op);
    }
  }

  // Try to extract entity name (look for capitalized words or quoted terms)
  const quoted = description.match(/"([^"]+)"|'([^']+)'/);
  if (quoted) {
    result.entityName = quoted[1] || quoted[2];
  } else {
    // Look for capitalized words or words in parentheses (excluding first word if it's a sentence start)
    const parenMatch = description.match(/\(([A-Z][a-zA-Z]+)\)/);
    if (parenMatch) {
      result.entityName = parenMatch[1];
    } else {
      const words = description.split(' ');
      const capitalized = words.filter((w, i) => 
        w && w.length > 2 && w[0] && i > 0 && w[0] === w[0].toUpperCase()
      );
      if (capitalized.length > 0) {
        result.entityName = capitalized[0];
      }
    }
  }

  return result;
}

/**
 * Handle new feature creation
 * @param {Object} config - Configuration
 * @param {Object} analysis - Description analysis
 */
async function handleNewFeature(config, analysis) {
  let entityName = analysis.entityName;

  // If no entity detected, ask for it
  if (!entityName) {
    const { name } = await inquirer.prompt([
      {
        type: 'input',
        name: 'name',
        message: 'Entity/Feature name:',
        validate: (input) => {
          if (!input) return 'Name is required';
          if (!/^[a-zA-Z][a-zA-Z0-9]*$/.test(input)) {
            return 'Name must start with a letter and contain only letters and numbers';
          }
          return true;
        }
      }
    ]);
    entityName = name;
  } else {
    // Confirm detected entity
    const { confirm } = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'confirm',
        message: `Use "${entityName}" as the entity name?`,
        default: true
      }
    ]);

    if (!confirm) {
      const { name } = await inquirer.prompt([
        {
          type: 'input',
          name: 'name',
          message: 'Entity/Feature name:',
          validate: (input) => input ? true : 'Name is required'
        }
      ]);
      entityName = name;
    }
  }

  await featureWizard(config, entityName);
}

/**
 * Handle extending existing feature
 * @param {Object} config - Configuration
 */
async function handleExtendFeature(config) {
  console.log(chalk.yellow('\n⚠️  This feature is not yet implemented'));
  console.log(chalk.gray('   Manually add fields to your existing module for now'));
}

/**
 * Handle adding column to existing table
 * @param {Object} config - Configuration
 */
async function handleAddColumn(config) {
  console.log(chalk.yellow('\n⚠️  This feature is not yet implemented'));
  console.log(chalk.gray('   Create a migration manually using Sequelize CLI'));
}

/**
 * Handle Figma-only component generation
 * @param {Object} config - Configuration
 */
async function handleFigmaOnly(config) {
  const { componentName } = await inquirer.prompt([
    {
      type: 'input',
      name: 'componentName',
      message: 'Component name:',
      validate: (input) => {
        if (!input) return 'Component name is required';
        if (!/^[A-Z][a-zA-Z0-9]*$/.test(input)) {
          return 'Component name must start with uppercase letter and use PascalCase';
        }
        return true;
      }
    }
  ]);

  const figmaData = await figmaWizard(config);
  
  if (figmaData) {
    const component = generateComponent(componentName, figmaData);
    const componentPath = path.join(
      getClientPath(config, config.client.components),
      component.fileName
    );
    safeWriteFile(componentPath, component.content);
    
    console.log(chalk.green(`\n✨ Component created: ${component.fileName}`));
  }
}

