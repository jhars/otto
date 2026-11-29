import { spawn } from 'child_process';
import path from 'path';

/**
 * Create codegen tool definition
 * @returns {Object} Tool definition
 */
export function createCodegenTool() {
  return {
    name: 'gql_run_codegen',
    description: 'Run @graphql-codegen to generate TypeScript types from the GraphQL schema. This should be run after generating GraphQL files to create type-safe hooks and resolvers.',
    inputSchema: {
      type: 'object',
      properties: {
        targets: {
          type: 'array',
          items: {
            type: 'string',
            enum: ['server', 'client'],
          },
          description: 'Which targets to run codegen for (default: both)',
          default: ['server', 'client'],
        },
      },
    },
  };
}

/**
 * Run codegen for a specific target
 * @param {string} targetName - Target name (for display)
 * @param {string} targetPath - Path to target directory
 * @returns {Promise<Object>} Result
 */
async function runCodegenForTarget(targetName, targetPath) {
  return new Promise((resolve) => {
    const child = spawn('npm', ['run', 'codegen'], {
      cwd: targetPath,
      stdio: 'pipe',
      shell: true,
    });

    let output = '';
    let errorOutput = '';

    child.stdout.on('data', (data) => {
      output += data.toString();
    });

    child.stderr.on('data', (data) => {
      errorOutput += data.toString();
    });

    child.on('close', (code) => {
      if (code === 0) {
        resolve({
          success: true,
          target: targetName,
          message: `${targetName} codegen completed successfully`,
          output,
        });
      } else {
        resolve({
          success: false,
          target: targetName,
          message: `${targetName} codegen failed with code ${code}`,
          error: errorOutput || output,
        });
      }
    });

    child.on('error', (error) => {
      resolve({
        success: false,
        target: targetName,
        message: `Failed to run ${targetName} codegen`,
        error: error.message,
      });
    });
  });
}

/**
 * Handle codegen tool calls
 * @param {string} name - Tool name
 * @param {Object} args - Tool arguments
 * @param {Object} context - Server context
 * @returns {Promise<Object>} Tool result
 */
export async function handleCodegenTool(name, args, context) {
  const { config } = context;
  const targets = args.targets || ['server', 'client'];
  const results = [];

  // Run server codegen
  if (targets.includes('server')) {
    const serverPath = path.resolve(
      path.join(process.cwd(), config.server.root)
    );
    const result = await runCodegenForTarget('Server', serverPath);
    results.push(result);
  }

  // Run client codegen
  if (targets.includes('client')) {
    const clientPath = path.resolve(
      path.join(process.cwd(), config.client.root)
    );
    const result = await runCodegenForTarget('Client', clientPath);
    results.push(result);
  }

  const allSuccess = results.every(r => r.success);
  const successCount = results.filter(r => r.success).length;

  return {
    success: allSuccess,
    results,
    summary: {
      total: results.length,
      success: successCount,
      failed: results.length - successCount,
    },
    message: allSuccess
      ? 'All codegen tasks completed successfully'
      : `${successCount}/${results.length} codegen tasks succeeded`,
    nextStep: allSuccess
      ? 'Code generation complete! You can now use the generated types in your code.'
      : 'Check the error messages and resolve any issues before using generated code.',
  };
}







