import inquirer from 'inquirer';
import chalk from 'chalk';
import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Prompt to run codegen on server and client
 * @param {Object} config - Configuration object
 */
export async function promptRunCodegen(config) {
  console.log(chalk.bold('\n📦 Code Generation\n'));
  console.log(chalk.gray('To use the new types and hooks, you need to run GraphQL codegen.'));

  const { runCodegen } = await inquirer.prompt([
    {
      type: 'confirm',
      name: 'runCodegen',
      message: 'Run codegen now?',
      default: true
    }
  ]);

  if (!runCodegen) {
    console.log(chalk.yellow('\n⚠️  Remember to run codegen manually:'));
    console.log(chalk.gray(`   Server: cd ${config.server.root} && npm run codegen`));
    console.log(chalk.gray(`   Client: cd ${config.client.root} && npm run codegen\n`));
    return;
  }

  // Ask which to run
  const { targets } = await inquirer.prompt([
    {
      type: 'checkbox',
      name: 'targets',
      message: 'Run codegen for:',
      choices: [
        { name: 'Server (generates TypeScript types for resolvers)', value: 'server', checked: true },
        { name: 'Client (generates React hooks and types)', value: 'client', checked: true }
      ],
      validate: (answer) => {
        if (answer.length === 0) {
          return 'You must choose at least one target';
        }
        return true;
      }
    }
  ]);

  // Run server codegen
  if (targets.includes('server')) {
    await runCodegenForTarget('Server', config.server.root);
  }

  // Run client codegen
  if (targets.includes('client')) {
    await runCodegenForTarget('Client', config.client.root);
  }

  console.log(chalk.green('\n✅ Codegen complete!\n'));
}

/**
 * Run codegen for a specific target
 * @param {string} targetName - Target name (for display)
 * @param {string} targetPath - Path to target directory
 */
async function runCodegenForTarget(targetName, targetPath) {
  console.log(chalk.cyan(`\n🔄 Running ${targetName} codegen...\n`));

  // Resolve absolute path
  const absolutePath = path.resolve(
    path.join(__dirname, '../../', targetPath)
  );

  return new Promise((resolve, reject) => {
    const child = spawn('npm', ['run', 'codegen'], {
      cwd: absolutePath,
      stdio: 'inherit',
      shell: true
    });

    child.on('close', (code) => {
      if (code === 0) {
        console.log(chalk.green(`✓ ${targetName} codegen completed successfully`));
        resolve();
      } else {
        console.log(chalk.red(`✗ ${targetName} codegen failed with code ${code}`));
        reject(new Error(`Codegen failed with code ${code}`));
      }
    });

    child.on('error', (error) => {
      console.error(chalk.red(`Failed to run ${targetName} codegen:`, error));
      reject(error);
    });
  });
}

