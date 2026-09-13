import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { createInterface } from 'readline';
import chalk from 'chalk';
import ora from 'ora';

const rl = createInterface({ input: process.stdin, output: process.stdout });

function ask(question, defaultValue = '') {
  const suffix = defaultValue ? ` ${chalk.gray(`(${defaultValue})`)}` : '';
  return new Promise((resolve) => {
    rl.question(`  ${question}${suffix}: `, (answer) => {
      resolve(answer.trim() || defaultValue);
    });
  });
}

function askYN(question, defaultYes = true) {
  const hint = defaultYes ? 'Y/n' : 'y/N';
  return new Promise((resolve) => {
    rl.question(`  ${question} ${chalk.gray(`(${hint})`)}: `, (answer) => {
      const a = answer.trim().toLowerCase();
      if (!a) return resolve(defaultYes);
      resolve(a === 'y' || a === 'yes');
    });
  });
}

function askChoice(question, choices) {
  console.log(`  ${question}`);
  choices.forEach((c, i) => console.log(`    ${chalk.cyan(i + 1)}. ${c.label}`));
  return new Promise((resolve) => {
    rl.question(`  ${chalk.gray('Choose (number)')}: `, (answer) => {
      const idx = parseInt(answer.trim(), 10) - 1;
      resolve(choices[idx]?.value || choices[0].value);
    });
  });
}

function banner() {
  console.log('');
  console.log(chalk.cyan('  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
  console.log(chalk.cyan.bold('    GMF - GraphQL Mobile Framework'));
  console.log(chalk.cyan('  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
  console.log('');
}

async function runPrompts(appName) {
  console.log(chalk.bold('\n  Project Configuration\n'));

  const projectType = await askChoice('What are you building?', [
    { label: 'Full-Stack (Server + Client + WebApp) ' + chalk.green('← recommended'), value: 'fullstack' },
    { label: 'Mobile App only (Client + Server)', value: 'mobile' },
    { label: 'Website / WebApp only', value: 'webapp' },
    { label: 'Database + Server only (API backend)', value: 'server' },
  ]);

  const serverName = (projectType !== 'webapp')
    ? await ask('Server directory name', `${appName}-api`)
    : null;

  const clientName = (projectType === 'fullstack' || projectType === 'mobile')
    ? await ask('Client directory name', `${appName}-mobile`)
    : null;

  const webAppName = (projectType === 'fullstack' || projectType === 'webapp')
    ? await ask('WebApp directory name', `${appName}-admin`)
    : null;

  const database = (projectType !== 'webapp') ? await askChoice('Database?', [
    { label: 'PostgreSQL ' + chalk.green('← recommended'), value: 'postgresql' },
    { label: 'SQLite (lightweight, no server needed)', value: 'sqlite' },
  ]) : null;

  const dbName = (database === 'postgresql')
    ? await ask('Database name', `${appName.replace(/-/g, '_')}_dev`)
    : null;

  const addAuth = await askYN('Add AWS Cognito authentication?', false);

  const includesSampleApp = await askYN('Include Todo sample app (working full-stack example)?', true);

  return {
    projectType,
    serverName,
    clientName,
    webAppName,
    database: database || 'none',
    dbName,
    addAuth,
    includesSampleApp,
  };
}

function getFullStackDefaults(appName) {
  return {
    projectType: 'fullstack',
    serverName: `${appName}-api`,
    clientName: `${appName}-mobile`,
    webAppName: `${appName}-admin`,
    database: 'postgresql',
    dbName: `${appName.replace(/-/g, '_')}_dev`,
    addAuth: false,
    includesSampleApp: true,
  };
}

function copyTemplate(srcPath, destPath, replacements) {
  let content = fs.readFileSync(srcPath, 'utf8');
  for (const [key, value] of Object.entries(replacements)) {
    content = content.replace(new RegExp(key.replace(/[{}]/g, '\\$&'), 'g'), value);
  }
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  fs.writeFileSync(destPath, content);
}

function copyDir(srcDir, destDir, replacements = {}) {
  if (!fs.existsSync(srcDir)) return;
  fs.mkdirSync(destDir, { recursive: true });
  for (const item of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const src = path.join(srcDir, item.name);
    const dest = path.join(destDir, item.name);
    if (item.isDirectory()) {
      copyDir(src, dest, replacements);
    } else {
      copyTemplate(src, dest, replacements);
    }
  }
}

export async function createProject(options) {
  const { appName, fullStack, skipInstall, gmfRoot } = options;
  const projectDir = path.resolve(process.cwd(), appName);

  banner();

  if (fs.existsSync(projectDir)) {
    console.error(chalk.red(`  Error: Directory "${appName}" already exists.\n`));
    process.exit(1);
  }

  let config;
  if (fullStack) {
    console.log(chalk.gray('  Using full-stack defaults (--full)\n'));
    config = getFullStackDefaults(appName);
  } else {
    config = await runPrompts(appName);
  }

  rl.close();

  console.log('');
  const spinner = ora({ text: 'Creating project...', indent: 2 }).start();

  fs.mkdirSync(projectDir, { recursive: true });

  const boilerplateDir = path.join(gmfRoot, 'templates', 'boilerplate');
  const todoDir = path.join(gmfRoot, 'templates', 'todo-app');
  const replacements = {
    '{{PROJECT_NAME}}': appName,
    '{{SERVER_NAME}}': config.serverName || '',
    '{{CLIENT_NAME}}': config.clientName || '',
    '{{WEBAPP_NAME}}': config.webAppName || '',
    '{{DB_NAME}}': config.dbName || '',
  };

  // --- GMF engine ---
  spinner.text = 'Copying GMF engine...';
  const gmfDest = path.join(projectDir, 'resources', 'gql-mcp-fullstack-code-designer');
  fs.mkdirSync(gmfDest, { recursive: true });
  execSync(`rsync -a --exclude=node_modules --exclude='*.config.json' "${gmfRoot}/" "${gmfDest}/"`, { stdio: 'ignore' });

  // --- .cursor config ---
  spinner.text = 'Setting up Cursor integration...';
  const cursorDir = path.join(projectDir, '.cursor');
  fs.mkdirSync(path.join(cursorDir, 'commands'), { recursive: true });

  fs.writeFileSync(path.join(cursorDir, 'mcp.json'), JSON.stringify({
    mcpServers: {
      'gql-generator': {
        command: 'node',
        args: ['resources/gql-mcp-fullstack-code-designer/src/index.js'],
        env: { FIGMA_API_TOKEN: '${FIGMA_API_TOKEN}' },
      },
      'gmf-hooks': {
        command: 'node',
        args: ['resources/gql-mcp-fullstack-code-designer/scripts/gmf-hook-context-injector.js'],
        env: { PROJECT_ROOT: '.' },
      },
    },
  }, null, 2) + '\n');

  fs.writeFileSync(path.join(cursorDir, 'hooks.json'), JSON.stringify({
    version: '1.0',
    hooks: { 'command-submit': { enabled: true, pattern: '^/gmf-.*', handler: 'gmf-context-injector' } },
    handlers: {
      'gmf-context-injector': {
        type: 'script',
        script: 'resources/gql-mcp-fullstack-code-designer/scripts/gmf-hook-context-injector.js',
        env: {
          GMF_COMMANDS_JSON: 'resources/gql-mcp-fullstack-code-designer/docs/GMF_COMMANDS.json',
          GMF_CONTEXT_INDEX: 'resources/gql-mcp-fullstack-code-designer/docs/GMF_CONTEXT_INDEX.md',
          PROJECT_ROOT: '.',
        },
      },
    },
    contextInjection: { enabled: true, strategy: 'prepend', priority: ['CRITICAL', 'HIGH'], maxContextSize: '200000', cacheEnabled: true, cacheTTL: 3600 },
  }, null, 2) + '\n');

  // Sync commands
  if (fs.existsSync(path.join(gmfDest, 'commands'))) {
    for (const f of fs.readdirSync(path.join(gmfDest, 'commands'))) {
      if (f.startsWith('gmf') && f.endsWith('.md')) {
        fs.copyFileSync(path.join(gmfDest, 'commands', f), path.join(cursorDir, 'commands', f));
      }
    }
  }

  // --- Claude skill ---
  const skillDir = path.join(projectDir, '.claude', 'skills', 'gmf');
  fs.mkdirSync(skillDir, { recursive: true });
  for (const f of ['SKILL.md', 'README.md', 'command-docs.md']) {
    const src = path.join(gmfRoot, '..', '..', '.claude', 'skills', 'gmf', f);
    if (fs.existsSync(src)) fs.copyFileSync(src, path.join(skillDir, f));
  }

  // --- GMF config ---
  const serverRoot = config.serverName ? `server/${config.serverName}` : null;
  const clientRoot = config.clientName ? `client/${config.clientName}` : null;

  const gmfConfig = {
    projectName: appName,
    server: serverRoot ? {
      root: serverRoot,
      graphqlModules: 'src/graphql',
      migrations: 'database/migrations',
      models: 'src/models',
      typeDefs: 'src/graphql/typeDefs.mts',
      resolvers: 'src/graphql/resolvers.mts',
      processName: config.serverName,
    } : undefined,
    client: clientRoot ? {
      root: clientRoot,
      apiFolder: 'src/API',
      components: 'src/views',
      generated: 'src/generated',
    } : undefined,
    database: config.database !== 'none' ? {
      name: config.dbName || `${appName}_dev`,
      user: process.env.USER || 'postgres',
      adapter: config.database === 'postgresql' ? 'postgres-app' : 'sqlite',
    } : undefined,
    figma: { apiToken: '${FIGMA_API_TOKEN}', defaultFileKey: '' },
    patterns: { serverGraphql: 'src/graphql', clientViews: 'src/views', analyzeOnStart: true },
  };

  fs.writeFileSync(path.join(gmfDest, 'gql-mcp-fullstack-code-designer.config.json'), JSON.stringify(gmfConfig, null, 2) + '\n');

  // --- Server ---
  if (serverRoot) {
    spinner.text = 'Scaffolding server...';
    const sDir = path.join(projectDir, serverRoot);
    fs.mkdirSync(path.join(sDir, 'src', 'graphql'), { recursive: true });
    fs.mkdirSync(path.join(sDir, 'src', 'models'), { recursive: true });
    fs.mkdirSync(path.join(sDir, 'database', 'migrations'), { recursive: true });
    copyTemplate(path.join(boilerplateDir, 'server.package.json'), path.join(sDir, 'package.json'), replacements);

    if (config.includesSampleApp) {
      copyDir(path.join(todoDir, 'server'), sDir, replacements);
    }
  }

  // --- Client ---
  if (clientRoot) {
    spinner.text = 'Scaffolding client...';
    const cDir = path.join(projectDir, clientRoot);
    fs.mkdirSync(path.join(cDir, 'src', 'views'), { recursive: true });
    fs.mkdirSync(path.join(cDir, 'src', 'API'), { recursive: true });
    fs.mkdirSync(path.join(cDir, 'src', 'navigation'), { recursive: true });
    fs.mkdirSync(path.join(cDir, 'src', 'generated'), { recursive: true });
    copyTemplate(path.join(boilerplateDir, 'client.package.json'), path.join(cDir, 'package.json'), replacements);

    if (config.includesSampleApp) {
      copyDir(path.join(todoDir, 'client'), cDir, replacements);
    }
  }

  // --- WebApp ---
  if (config.webAppName) {
    spinner.text = 'Scaffolding webApp...';
    const wDir = path.join(projectDir, 'webApps', config.webAppName);
    fs.mkdirSync(path.join(wDir, 'src'), { recursive: true });
    copyTemplate(path.join(boilerplateDir, 'webapp.package.json'), path.join(wDir, 'package.json'), replacements);

    if (config.includesSampleApp) {
      copyDir(path.join(todoDir, 'webapp'), wDir, replacements);
    }
  }

  // --- Auth (Cognito) ---
  if (config.addAuth) {
    spinner.text = 'Adding Cognito auth packages...';
    const optFile = path.join(boilerplateDir, 'optional-packages.json');
    if (fs.existsSync(optFile)) {
      const optional = JSON.parse(fs.readFileSync(optFile, 'utf8'));
      const cognito = optional['auth-cognito'];

      function mergePackages(pkgPath, appType) {
        if (!fs.existsSync(pkgPath) || !cognito[appType]) return;
        const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
        if (cognito[appType].dependencies) Object.assign(pkg.dependencies, cognito[appType].dependencies);
        if (cognito[appType].devDependencies) {
          pkg.devDependencies = pkg.devDependencies || {};
          Object.assign(pkg.devDependencies, cognito[appType].devDependencies);
        }
        fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n');
      }

      if (serverRoot) mergePackages(path.join(projectDir, serverRoot, 'package.json'), 'server');
      if (clientRoot) mergePackages(path.join(projectDir, clientRoot, 'package.json'), 'client');
      if (config.webAppName) mergePackages(path.join(projectDir, 'webApps', config.webAppName, 'package.json'), 'webapp');
    }
  }

  // --- Root files ---
  spinner.text = 'Creating project files...';

  fs.writeFileSync(path.join(projectDir, '.gitignore'), [
    'node_modules/', '.expo/', 'dist/', 'build/', '.env', '*.local',
    'ios/', 'android/', '.DS_Store', 'coverage/', 'test-results.json',
  ].join('\n') + '\n');

  fs.writeFileSync(path.join(projectDir, 'package.json'), JSON.stringify({
    name: appName,
    version: '0.1.0',
    private: true,
    workspaces: [serverRoot, clientRoot, config.webAppName ? `webApps/${config.webAppName}` : null].filter(Boolean),
  }, null, 2) + '\n');

  // --- npm install ---
  if (!skipInstall) {
    spinner.text = 'Installing GMF engine dependencies...';
    try {
      execSync('npm install', { cwd: gmfDest, stdio: 'ignore', timeout: 120000 });
    } catch (e) {
      spinner.warn('GMF engine npm install failed — run manually later');
    }
  }

  // --- Git init ---
  spinner.text = 'Initializing git...';
  try {
    execSync('git init', { cwd: projectDir, stdio: 'ignore' });
  } catch (e) { /* git not available */ }

  spinner.succeed('Project created!');

  // --- Summary ---
  console.log('');
  console.log(chalk.cyan('  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
  console.log(chalk.bold(`  ${appName}`) + ' is ready');
  console.log(chalk.cyan('  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
  console.log('');
  console.log('  Project structure:');
  if (serverRoot) console.log(`    ${chalk.blue(serverRoot + '/')}          GraphQL API server`);
  if (clientRoot) console.log(`    ${chalk.green(clientRoot + '/')}         React Native mobile app`);
  if (config.webAppName) console.log(`    ${chalk.yellow('webApps/' + config.webAppName + '/')}    Admin web application`);
  console.log(`    ${chalk.gray('resources/')}              GMF engine + docs`);
  console.log('');
  console.log('  Next steps:');
  console.log(`    ${chalk.cyan('cd')} ${appName}`);
  if (serverRoot) {
    console.log(`    ${chalk.cyan('cd')} ${serverRoot} && ${chalk.cyan('npm install')}`);
    if (config.database === 'postgresql') {
      console.log(`    ${chalk.gray('# Create database:')} createdb ${config.dbName}`);
      console.log(`    ${chalk.gray('# Run migrations:')} npx sequelize-cli db:migrate`);
      console.log(`    ${chalk.gray('# Seed data:')} npx sequelize-cli db:seed:all`);
    }
    console.log(`    ${chalk.cyan('npm run dev:full')}  ${chalk.gray('# Start server + codegen + tsc')}`);
  }
  if (clientRoot) {
    console.log(`    ${chalk.cyan('cd')} ${clientRoot} && ${chalk.cyan('npm install')}`);
    console.log(`    ${chalk.cyan('npm run dev')}  ${chalk.gray('# Start client + codegen')}`);
  }
  if (config.webAppName) {
    console.log(`    ${chalk.cyan('cd')} webApps/${config.webAppName} && ${chalk.cyan('npm install')}`);
    console.log(`    ${chalk.cyan('npm start')}  ${chalk.gray('# Start webApp on port 2999')}`);
  }
  console.log('');
  console.log(`  Open in Cursor, then try: ${chalk.cyan('/gmf-context')}`);
  console.log('');
}
