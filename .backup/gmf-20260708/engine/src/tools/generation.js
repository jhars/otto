import path from 'path';
import { pascalCase } from 'change-case';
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
  appendClientMutations,
} from '../generators/entryUpdater.js';
import { safeWriteFile } from '../utils/fileWriter.js';
import { getServerPath, getClientPath, ensureDirectoryExists } from '../utils/config.js';

/**
 * Create code generation tool definitions
 * @returns {Array} Array of tool definitions
 */
export function createGenerationTools() {
  return [
    {
      name: 'gql_generate_all',
      description: 'Generate all files for the current feature: migration, model, GraphQL types/queries/mutations/resolvers on server, queries/mutations on client, and optionally component if Figma data is available. This is the main code generation command.',
      inputSchema: {
        type: 'object',
        properties: {
          includeComponent: {
            type: 'boolean',
            description: 'Whether to generate React Native component (only if Figma data exists)',
            default: true,
          },
        },
      },
    },
    {
      name: 'gql_generate_partial',
      description: 'Generate specific parts only. Use this for selective generation or when you only need certain files regenerated.',
      inputSchema: {
        type: 'object',
        properties: {
          parts: {
            type: 'array',
            items: {
              type: 'string',
              enum: ['migration', 'model', 'server_graphql', 'client_operations', 'component'],
            },
            description: 'Array of parts to generate',
          },
        },
        required: ['parts'],
      },
    },
  ];
}

/**
 * Generate all server files
 * @param {Object} context - Generation context
 * @returns {Object} Generation result
 */
async function generateServerFiles(context) {
  const { config, session, sessionManager } = context;
  const entityName = session.feature.entityName;
  const fields = session.schema.fields;
  const moduleName = pascalCase(entityName);
  const moduleFolder = moduleName;
  const results = [];

  try {
    // 1. Generate migration
    const migration = generateMigration(entityName, fields);
    const migrationPath = path.join(
      getServerPath(config, config.server.migrations),
      migration.fileName
    );
    sessionManager.addGeneratedFile(migrationPath, 'migration', 'pending');
    safeWriteFile(migrationPath, migration.content);
    sessionManager.updateFileStatus(migrationPath, 'written');
    results.push({ type: 'migration', path: migrationPath, status: 'success' });

    // 2. Generate model
    const model = generateModel(entityName, fields);
    const modelPath = path.join(
      getServerPath(config, config.server.models),
      model.fileName
    );
    sessionManager.addGeneratedFile(modelPath, 'model', 'pending');
    safeWriteFile(modelPath, model.content);
    sessionManager.updateFileStatus(modelPath, 'written');
    results.push({ type: 'model', path: modelPath, status: 'success' });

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
    const typesPath = path.join(moduleDir, 'types.mts');
    sessionManager.addGeneratedFile(typesPath, 'types', 'pending');
    safeWriteFile(typesPath, typesContent);
    sessionManager.updateFileStatus(typesPath, 'written');
    results.push({ type: 'types', path: typesPath, status: 'success' });

    // queries.mts
    const queries = generateServerQueries(entityName);
    const queriesPath = path.join(moduleDir, 'queries.mts');
    sessionManager.addGeneratedFile(queriesPath, 'queries', 'pending');
    safeWriteFile(queriesPath, queries);
    sessionManager.updateFileStatus(queriesPath, 'written');
    results.push({ type: 'queries', path: queriesPath, status: 'success' });

    // mutations.mts
    const mutations = generateServerMutations(entityName, fields);
    const mutationsPath = path.join(moduleDir, 'mutations.mts');
    sessionManager.addGeneratedFile(mutationsPath, 'mutations', 'pending');
    safeWriteFile(mutationsPath, mutations);
    sessionManager.updateFileStatus(mutationsPath, 'written');
    results.push({ type: 'mutations', path: mutationsPath, status: 'success' });

    // resolvers.mts
    const resolvers = generateServerResolvers(entityName, model.modelName);
    const resolversPath = path.join(moduleDir, 'resolvers.mts');
    sessionManager.addGeneratedFile(resolversPath, 'resolvers', 'pending');
    safeWriteFile(resolversPath, resolvers);
    sessionManager.updateFileStatus(resolversPath, 'written');
    results.push({ type: 'resolvers', path: resolversPath, status: 'success' });

    // index.mts
    const indexFile = generateServerIndex();
    const indexPath = path.join(moduleDir, 'index.mts');
    sessionManager.addGeneratedFile(indexPath, 'index', 'pending');
    safeWriteFile(indexPath, indexFile);
    sessionManager.updateFileStatus(indexPath, 'written');
    results.push({ type: 'index', path: indexPath, status: 'success' });

    // 4. Update server entry points
    const typeDefsPath = getServerPath(config, config.server.typeDefs);
    updateTypeDefs(typeDefsPath, entityName, moduleFolder);
    results.push({ type: 'typeDefs update', path: typeDefsPath, status: 'success' });

    const resolversEntryPath = getServerPath(config, config.server.resolvers);
    updateResolvers(resolversEntryPath, entityName, moduleFolder);
    results.push({ type: 'resolvers update', path: resolversEntryPath, status: 'success' });

    return { success: true, results };
  } catch (error) {
    return { success: false, error: error.message, results };
  }
}

/**
 * Generate client files
 * @param {Object} context - Generation context
 * @returns {Object} Generation result
 */
async function generateClientFiles(context) {
  const { config, session, sessionManager } = context;
  const entityName = session.feature.entityName;
  const fields = session.schema.fields;
  const results = [];

  try {
    // Generate client queries
    const clientQueries = generateClientQueries(entityName, fields);
    const queriesPath = path.join(
      getClientPath(config, config.client.apiFolder),
      'queries.ts'
    );
    sessionManager.addGeneratedFile(queriesPath, 'client_queries', 'pending');
    appendClientQueries(queriesPath, clientQueries);
    sessionManager.updateFileStatus(queriesPath, 'written');
    results.push({ type: 'client_queries', path: queriesPath, status: 'success' });

    // Generate client mutations
    const clientMutations = generateClientMutations(entityName, fields);
    const mutationsPath = path.join(
      getClientPath(config, config.client.apiFolder),
      'mutations.ts'
    );
    sessionManager.addGeneratedFile(mutationsPath, 'client_mutations', 'pending');
    appendClientMutations(mutationsPath, clientMutations);
    sessionManager.updateFileStatus(mutationsPath, 'written');
    results.push({ type: 'client_mutations', path: mutationsPath, status: 'success' });

    return { success: true, results };
  } catch (error) {
    return { success: false, error: error.message, results };
  }
}

/**
 * Generate component
 * @param {Object} context - Generation context
 * @returns {Object} Generation result
 */
async function generateComponentFile(context) {
  const { config, session, sessionManager } = context;
  const entityName = session.feature.entityName;
  const figmaData = session.figma.extractedData;

  if (!figmaData) {
    return {
      success: false,
      error: 'No Figma data available. Use gql_extract_figma first.',
    };
  }

  try {
    const component = generateComponent(entityName, figmaData);
    const componentPath = path.join(
      getClientPath(config, config.client.components),
      component.fileName
    );
    sessionManager.addGeneratedFile(componentPath, 'component', 'pending');
    safeWriteFile(componentPath, component.content);
    sessionManager.updateFileStatus(componentPath, 'written');

    return {
      success: true,
      results: [{ type: 'component', path: componentPath, status: 'success' }],
    };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

/**
 * Handle generation tool calls
 * @param {string} name - Tool name
 * @param {Object} args - Tool arguments
 * @param {Object} context - Server context
 * @returns {Promise<Object>} Tool result
 */
export async function handleGenerationTool(name, args, context) {
  const { sessionManager } = context;
  const session = sessionManager.getSession();

  // Validate prerequisites
  if (!session.schema.confirmed) {
    return {
      success: false,
      error: 'Schema not confirmed. Call gql_confirm_schema first.',
    };
  }

  const generationContext = {
    config: context.config,
    session,
    sessionManager,
  };

  switch (name) {
    case 'gql_generate_all': {
      const allResults = [];

      // Generate server files
      const serverResult = await generateServerFiles(generationContext);
      allResults.push(...(serverResult.results || []));

      // Generate client files
      const clientResult = await generateClientFiles(generationContext);
      allResults.push(...(clientResult.results || []));

      // Generate component if Figma data exists and requested
      if (args.includeComponent !== false && session.figma.extractedData) {
        const componentResult = await generateComponentFile(generationContext);
        if (componentResult.success) {
          allResults.push(...componentResult.results);
        }
      }

      // Update session
      sessionManager.updateSession({
        currentStep: 'codegen',
        status: 'completed',
      });

      const successCount = allResults.filter(r => r.status === 'success').length;
      const errorCount = allResults.filter(r => r.status === 'error').length;

      return {
        success: serverResult.success && clientResult.success,
        generatedFiles: allResults,
        summary: {
          total: allResults.length,
          success: successCount,
          errors: errorCount,
        },
        message: `Generated ${successCount} files successfully`,
        nextStep: 'Run gql_run_codegen to generate TypeScript types',
      };
    }

    case 'gql_generate_partial': {
      const parts = args.parts || [];
      const allResults = [];

      for (const part of parts) {
        switch (part) {
          case 'migration':
          case 'model':
          case 'server_graphql': {
            const result = await generateServerFiles(generationContext);
            allResults.push(...(result.results || []));
            break;
          }
          case 'client_operations': {
            const result = await generateClientFiles(generationContext);
            allResults.push(...(result.results || []));
            break;
          }
          case 'component': {
            const result = await generateComponentFile(generationContext);
            if (result.success) {
              allResults.push(...result.results);
            }
            break;
          }
        }
      }

      return {
        success: true,
        generatedFiles: allResults,
        summary: {
          total: allResults.length,
          requestedParts: parts,
        },
        message: `Generated ${allResults.length} files for parts: ${parts.join(', ')}`,
      };
    }

    default:
      throw new Error(`Unknown generation tool: ${name}`);
  }
}

