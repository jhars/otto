import inquirer from 'inquirer';
import chalk from 'chalk';
import ora from 'ora';
import path from 'path';
import { buildSchema } from './schemaBuilder.js';
import { figmaWizard } from './figmaWizard.js';
import { generateMigration } from '../generators/migration.js';
import { generateModel } from '../generators/model.js';
import { generateServerTypes, generateEnumTypes } from '../generators/serverTypes.js';
import { generateServerQueries } from '../generators/serverQueries.js';
import { generateServerMutations } from '../generators/serverMutations.js';
import { generateServerResolvers } from '../generators/serverResolvers.js';
import { generateServerIndex } from '../generators/serverIndex.js';
import { generateClientQueries } from '../generators/clientQueries.js';
import { generateClientMutations } from '../generators/clientMutations.js';
import { generateComponent } from '../generators/component.js';
import { 
  updateTypeDefs, 
  updateResolvers, 
  appendClientQueries, 
  appendClientMutations 
} from '../generators/entryUpdater.js';
import { safeWriteFile } from '../utils/fileWriter.js';
import { getServerPath, getClientPath, ensureDirectoryExists } from '../utils/config.js';
import { pascalCase } from 'change-case';

/**
 * Full feature wizard - guides through complete feature creation
 * @param {Object} config - Configuration object
 * @param {string} entityName - Entity name
 * @returns {Promise<void>}
 */
export async function featureWizard(config, entityName) {
  console.log(chalk.cyan(`\n🚀 Building new feature: ${entityName}\n`));

  // Step 1: Build schema
  console.log(chalk.bold('Step 1: Database Schema'));
  const fields = await buildSchema(entityName);

  // Step 2: Ask about Figma integration
  console.log(chalk.bold('\nStep 2: Component Generation'));
  const { includeFigma } = await inquirer.prompt([
    {
      type: 'confirm',
      name: 'includeFigma',
      message: 'Generate React Native component from Figma?',
      default: false
    }
  ]);

  let figmaData = null;
  if (includeFigma) {
    figmaData = await figmaWizard(config);
  }

  // Step 3: Generate all files
  console.log(chalk.bold('\nStep 3: Generating Files'));
  const spinner = ora('Generating code...').start();

  try {
    await generateAllFiles(config, entityName, fields, figmaData);
    spinner.succeed(chalk.green('✓ All files generated successfully!'));
  } catch (error) {
    spinner.fail(chalk.red('Failed to generate files'));
    console.error(chalk.red(error.message));
    throw error;
  }

  // Summary
  console.log(chalk.green('\n✨ Feature created successfully!\n'));
  console.log(chalk.bold('Generated files:'));
  console.log(chalk.gray(`  • Database migration and model`));
  console.log(chalk.gray(`  • Server GraphQL module (types, queries, mutations, resolvers)`));
  console.log(chalk.gray(`  • Client GraphQL queries and mutations`));
  if (figmaData) {
    console.log(chalk.gray(`  • React Native component`));
  }
}

/**
 * Generate all files for a feature
 * @param {Object} config - Configuration object
 * @param {string} entityName - Entity name
 * @param {Array} fields - Field definitions
 * @param {Object} figmaData - Figma data (optional)
 */
async function generateAllFiles(config, entityName, fields, figmaData) {
  const moduleName = pascalCase(entityName);
  const moduleFolder = moduleName;

  // 1. Generate migration
  const migration = generateMigration(entityName, fields);
  const migrationPath = path.join(
    getServerPath(config, config.server.migrations),
    migration.fileName
  );
  safeWriteFile(migrationPath, migration.content);

  // 2. Generate model
  const model = generateModel(entityName, fields);
  const modelPath = path.join(
    getServerPath(config, config.server.models),
    model.fileName
  );
  safeWriteFile(modelPath, model.content);

  // 3. Generate server GraphQL module
  const moduleDir = path.join(
    getServerPath(config, config.server.graphqlModules),
    moduleFolder
  );
  ensureDirectoryExists(moduleDir);

  // types.mts
  const enumTypes = generateEnumTypes(fields);
  const types = generateServerTypes(entityName, fields);
  const typesContent = enumTypes ? `${enumTypes}\n\n${types}` : types;
  safeWriteFile(path.join(moduleDir, 'types.mts'), typesContent);

  // queries.mts
  const queries = generateServerQueries(entityName);
  safeWriteFile(path.join(moduleDir, 'queries.mts'), queries);

  // mutations.mts
  const mutations = generateServerMutations(entityName, fields);
  safeWriteFile(path.join(moduleDir, 'mutations.mts'), mutations);

  // resolvers.mts
  const resolvers = generateServerResolvers(entityName, model.modelName);
  safeWriteFile(path.join(moduleDir, 'resolvers.mts'), resolvers);

  // index.mts
  const indexFile = generateServerIndex();
  safeWriteFile(path.join(moduleDir, 'index.mts'), indexFile);

  // 4. Update server entry points
  const typeDefsPath = getServerPath(config, config.server.typeDefs);
  updateTypeDefs(typeDefsPath, entityName, moduleFolder);

  const resolversPath = getServerPath(config, config.server.resolvers);
  updateResolvers(resolversPath, entityName, moduleFolder);

  // 5. Generate client queries and mutations
  const clientQueries = generateClientQueries(entityName, fields);
  const queriesPath = path.join(
    getClientPath(config, config.client.apiFolder),
    'queries.ts'
  );
  appendClientQueries(queriesPath, clientQueries);

  const clientMutations = generateClientMutations(entityName, fields);
  const mutationsPath = path.join(
    getClientPath(config, config.client.apiFolder),
    'mutations.ts'
  );
  appendClientMutations(mutationsPath, clientMutations);

  // 6. Generate component if Figma data provided
  if (figmaData) {
    const component = generateComponent(entityName, figmaData);
    const componentPath = path.join(
      getClientPath(config, config.client.components),
      component.fileName
    );
    safeWriteFile(componentPath, component.content);
  }
}







