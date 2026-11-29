import { execSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getServerProcessName(context) {
  const config = context?.config;
  return config?.server?.processName || path.basename(config?.server?.root || '');
}

/**
 * Create process management tools
 * @returns {Array} Array of tool definitions
 */
export function createProcessTools() {
  return [
    {
      name: 'gql-kill-client-processes',
      description: 'Kill all client development processes including Metro bundler (port 8081), Expo, and React Native Metro processes.',
      inputSchema: {
        type: 'object',
        properties: {},
        required: [],
      },
    },
    {
      name: 'gql-kill-legacy-server-processes',
      description: 'Kill legacy/pre-existing server processes including GraphQL server (port 4000), TypeScript watch, GraphQL codegen watch, nodemon, and server app processes.',
      inputSchema: {
        type: 'object',
        properties: {},
        required: [],
      },
    },
    {
      name: 'gql-kill-all-processes',
      description: 'Kill all client and server development processes. This is equivalent to running both kill-client-processes and kill-legacy-server-processes.',
      inputSchema: {
        type: 'object',
        properties: {},
        required: [],
      },
    },
    {
      name: 'gql-start-dev-environment',
      description: 'Start the full development environment: check/start PostgreSQL, open Terminal windows for server TypeScript watch, server dev, and client iOS dev, then wait for server to be ready.',
      inputSchema: {
        type: 'object',
        properties: {},
        required: [],
      },
    },
    {
      name: 'gql-start-dev-env',
      description: 'Alias for gql-start-dev-environment. Start the full development environment: check/start PostgreSQL, open Terminal windows for server TypeScript watch, server dev, and client iOS dev, then wait for server to be ready.',
      inputSchema: {
        type: 'object',
        properties: {},
        required: [],
      },
    },
    {
      name: 'gql-start-mcp-server',
      description: 'Start the gql-mcp server in a Terminal window. This is useful for testing or running the MCP server independently.',
      inputSchema: {
        type: 'object',
        properties: {
          mode: {
            type: 'string',
            enum: ['start', 'dev'],
            description: 'Mode to run: "start" for production, "dev" for development with watch mode',
            default: 'start',
          },
        },
        required: [],
      },
    },
    {
      name: 'gql-start-client',
      description: 'Start only the client development environment: opens Terminal window for client iOS dev.',
      inputSchema: {
        type: 'object',
        properties: {},
        required: [],
      },
    },
    {
      name: 'gql-start-server',
      description: 'Start only the server development environment: check/start PostgreSQL, open Terminal windows for server TypeScript watch and server dev.',
      inputSchema: {
        type: 'object',
        properties: {},
        required: [],
      },
    },
  ];
}

/**
 * Kill processes on a specific port
 * @param {number} port - Port number
 * @param {string} description - Description of what's running on that port
 * @returns {Object} Result with killed status
 */
function killPortProcess(port, description) {
  try {
    const pids = execSync(`lsof -ti:${port} 2>/dev/null`, { encoding: 'utf-8' }).trim();
    if (pids) {
      execSync(`kill -9 ${pids}`, { stdio: 'ignore' });
      return { killed: true, message: `✅ Killed process on port ${port} (${description})` };
    }
    return { killed: false, message: `ℹ️  No process on port ${port}` };
  } catch (error) {
    return { killed: false, message: `ℹ️  No process on port ${port}` };
  }
}

/**
 * Kill processes matching a pattern
 * @param {string} pattern - Process pattern to match
 * @param {string} description - Description of the processes
 * @returns {Object} Result with killed status
 */
function killProcessPattern(pattern, description) {
  try {
    // First check if any processes match
    const checkResult = execSync(`pgrep -f '${pattern}' 2>/dev/null || true`, { encoding: 'utf-8' }).trim();
    if (!checkResult) {
      return { killed: false, message: `ℹ️  No ${description}` };
    }
    
    // Kill the processes
    execSync(`pkill -9 -f '${pattern}' 2>/dev/null`, { stdio: 'ignore' });
    return { killed: true, message: `✅ Killed ${description}` };
  } catch (error) {
    return { killed: false, message: `ℹ️  No ${description}` };
  }
}

/**
 * Handle process management tool calls
 * @param {string} name - Tool name
 * @param {Object} args - Tool arguments
 * @param {Object} context - Server context
 * @returns {Promise<Object>} Tool result
 */
export async function handleProcessTool(name, args, context) {
  const results = [];
  let killedAny = false;

  switch (name) {
    case 'gql-kill-client-processes': {
      // Kill Metro bundler on port 8081
      const metroPort = killPortProcess(8081, 'Metro bundler');
      results.push(metroPort);
      if (metroPort.killed) killedAny = true;

      // Kill Expo processes
      const expo = killProcessPattern('expo start', 'Expo processes');
      results.push(expo);
      if (expo.killed) killedAny = true;

      // Kill React Native Metro processes
      const metro = killProcessPattern('react-native.*metro', 'Metro processes');
      results.push(metro);
      if (metro.killed) killedAny = true;

      return {
        success: true,
        killed: killedAny,
        results,
        message: killedAny
          ? 'Client processes killed successfully'
          : 'No client processes were running',
      };
    }

    case 'gql-kill-legacy-server-processes': {
      const serverName = getServerProcessName(context);

      // Kill GraphQL server on port 4000
      const graphqlPort = killPortProcess(4000, 'GraphQL server');
      results.push(graphqlPort);
      if (graphqlPort.killed) killedAny = true;

      if (serverName) {
        const tsc = killProcessPattern(`tsc.*watch.*${serverName}`, 'TypeScript watch processes');
        results.push(tsc);
        if (tsc.killed) killedAny = true;

        const codegen = killProcessPattern(`graphql-codegen.*watch.*${serverName}`, 'GraphQL codegen watch processes');
        results.push(codegen);
        if (codegen.killed) killedAny = true;

        const nodemon = killProcessPattern(`nodemon.*${serverName}`, 'nodemon processes');
        results.push(nodemon);
        if (nodemon.killed) killedAny = true;

        const serverApp = killProcessPattern(`node.*${serverName}.*app.mjs`, 'server app processes');
        results.push(serverApp);
        if (serverApp.killed) killedAny = true;
      }

      return {
        success: true,
        killed: killedAny,
        results,
        message: killedAny
          ? 'Legacy server processes killed successfully'
          : 'No legacy server processes were running',
      };
    }

    case 'gql-kill-all-processes': {
      // Kill all client processes
      const clientResult = await handleProcessTool('gql-kill-client-processes', {}, context);
      
      // Kill all server processes
      const serverResult = await handleProcessTool('gql-kill-legacy-server-processes', {}, context);

      const allKilled = clientResult.killed || serverResult.killed;

      return {
        success: true,
        killed: allKilled,
        client: clientResult,
        server: serverResult,
        message: allKilled
          ? 'All development processes killed successfully'
          : 'No development processes were running',
      };
    }

    case 'gql-start-dev-environment':
    case 'gql-start-dev-env': {
      const { config } = context;
      
      // Get absolute paths
      const workspaceRoot = path.resolve(path.join(__dirname, '../../../..'));
      const serverDir = path.resolve(path.join(workspaceRoot, config.server.root));
      const clientDir = path.resolve(path.join(workspaceRoot, config.client.root));
      const startScriptPath = path.resolve(path.join(workspaceRoot, 'resources/scripts/start-dev.sh'));

      const results = [];

      try {
        // Check if start-dev.sh exists and execute it
        if (fs.existsSync(startScriptPath)) {
          // Execute the start-dev.sh script
          execSync(`bash "${startScriptPath}"`, {
            stdio: 'inherit',
            cwd: workspaceRoot,
          });
          
          return {
            success: true,
            message: 'Development environment started successfully',
            details: {
              serverDir,
              clientDir,
              windowsOpened: [
                'Server: Watch (TypeScript compilation)',
                'Server: Dev (Debug)',
                'Client: iOS Dev',
              ],
            },
          };
        } else {
          // Fallback: manually open terminals using osascript
          // Check PostgreSQL
          try {
            execSync('pg_isready -h localhost -p 5432 >/dev/null 2>&1', { stdio: 'ignore' });
            results.push({ success: true, message: '✅ PostgreSQL is already running' });
          } catch (error) {
            try {
              execSync('brew services start postgresql@17', { stdio: 'inherit' });
              results.push({ success: true, message: '✅ Started PostgreSQL' });
            } catch (pgError) {
              results.push({ success: false, message: '⚠️ Could not start PostgreSQL. Please start it manually.' });
            }
          }

          // Open Terminal windows using osascript
          const openTerminalScript = (title, dir, cmd) => {
            const appleScript = `
tell application "Terminal"
  activate
  set newTab to do script "cd '${dir}' && echo '=== ${title} ===' && ${cmd}"
  set custom title of newTab to "${title}"
end tell
`;
            execSync(`osascript -e '${appleScript}'`, { stdio: 'ignore' });
          };

          // Open Server TypeScript Watch
          openTerminalScript('Server: Watch', serverDir, 'npm run watch');
          results.push({ success: true, message: '✅ Opened Server: Watch terminal' });

          // Wait a bit for TypeScript compilation to start
          await new Promise(resolve => setTimeout(resolve, 3000));

          // Open Server Dev
          openTerminalScript('Server: Dev (Debug)', serverDir, 'npm run dev');
          results.push({ success: true, message: '✅ Opened Server: Dev (Debug) terminal' });

          // Open Client iOS Dev
          openTerminalScript('Client: iOS Dev', clientDir, 'npm run ios:dev');
          results.push({ success: true, message: '✅ Opened Client: iOS Dev terminal' });

          return {
            success: true,
            message: 'Development environment started successfully',
            results,
            details: {
              serverDir,
              clientDir,
              windowsOpened: [
                'Server: Watch (TypeScript compilation)',
                'Server: Dev (Debug)',
                'Client: iOS Dev',
              ],
              note: 'Terminal windows have been opened. Attach debugger in Cursor using "Debug Server with Nodemon" configuration.',
            },
          };
        }
      } catch (error) {
        return {
          success: false,
          error: error.message,
          message: 'Failed to start development environment',
          details: {
            serverDir,
            clientDir,
          },
        };
      }
    }

    case 'gql-start-mcp-server': {
      const { config } = context;
      const mode = args.mode || 'start';
      
      // Get absolute paths
      const workspaceRoot = path.resolve(path.join(__dirname, '../../../..'));
      const mcpDir = path.resolve(path.join(workspaceRoot, 'resources/gql-mcp-fullstack-code-designer'));
      const command = mode === 'dev' ? 'npm run dev' : 'npm start';

      try {
        // Open Terminal window using osascript
        const appleScript = `
tell application "Terminal"
  activate
  set newTab to do script "cd '${mcpDir}' && echo '=== GQL MCP Server (${mode} mode) ===' && ${command}"
  set custom title of newTab to "GQL MCP Server"
end tell
`;
        execSync(`osascript -e '${appleScript}'`, { stdio: 'ignore' });

        return {
          success: true,
          message: `GQL MCP server started in ${mode} mode`,
          details: {
            mcpDir,
            mode,
            command,
            note: 'The MCP server is running in a Terminal window. It will communicate via stdio when used by Cursor.',
          },
        };
      } catch (error) {
        return {
          success: false,
          error: error.message,
          message: 'Failed to start MCP server',
          details: {
            mcpDir,
            mode,
          },
        };
      }
    }

    case 'gql-start-client': {
      const { config } = context;
      
      // Get absolute paths
      const workspaceRoot = path.resolve(path.join(__dirname, '../../../..'));
      const clientDir = path.resolve(path.join(workspaceRoot, config.client.root));

      try {
        // Open Terminal window using osascript
        const appleScript = `
tell application "Terminal"
  activate
  set newTab to do script "cd '${clientDir}' && echo '=== Client: iOS Dev ===' && npm run ios:dev"
  set custom title of newTab to "Client: iOS Dev"
end tell
`;
        execSync(`osascript -e '${appleScript}'`, { stdio: 'ignore' });

        return {
          success: true,
          message: 'Client development environment started',
          details: {
            clientDir,
            windowsOpened: [
              'Client: iOS Dev',
            ],
          },
        };
      } catch (error) {
        return {
          success: false,
          error: error.message,
          message: 'Failed to start client development environment',
          details: {
            clientDir,
          },
        };
      }
    }

    case 'gql-start-server': {
      const { config } = context;
      
      // Get absolute paths
      const workspaceRoot = path.resolve(path.join(__dirname, '../../../..'));
      const serverDir = path.resolve(path.join(workspaceRoot, config.server.root));
      const results = [];

      try {
        // Check PostgreSQL
        try {
          execSync('pg_isready -h localhost -p 5432 >/dev/null 2>&1', { stdio: 'ignore' });
          results.push({ success: true, message: '✅ PostgreSQL is already running' });
        } catch (error) {
          try {
            execSync('brew services start postgresql@17', { stdio: 'inherit' });
            results.push({ success: true, message: '✅ Started PostgreSQL' });
          } catch (pgError) {
            results.push({ success: false, message: '⚠️ Could not start PostgreSQL. Please start it manually.' });
          }
        }

        // Open Terminal windows using osascript
        const openTerminalScript = (title, dir, cmd) => {
          const appleScript = `
tell application "Terminal"
  activate
  set newTab to do script "cd '${dir}' && echo '=== ${title} ===' && ${cmd}"
  set custom title of newTab to "${title}"
end tell
`;
          execSync(`osascript -e '${appleScript}'`, { stdio: 'ignore' });
        };

        // Open Server TypeScript Watch
        openTerminalScript('Server: Watch', serverDir, 'npm run watch');
        results.push({ success: true, message: '✅ Opened Server: Watch terminal' });

        // Wait a bit for TypeScript compilation to start
        await new Promise(resolve => setTimeout(resolve, 3000));

        // Open Server Dev
        openTerminalScript('Server: Dev (Debug)', serverDir, 'npm run dev');
        results.push({ success: true, message: '✅ Opened Server: Dev (Debug) terminal' });

        return {
          success: true,
          message: 'Server development environment started successfully',
          results,
          details: {
            serverDir,
            windowsOpened: [
              'Server: Watch (TypeScript compilation)',
              'Server: Dev (Debug)',
            ],
            note: 'Attach debugger in Cursor using "Debug Server with Nodemon" configuration.',
          },
        };
      } catch (error) {
        return {
          success: false,
          error: error.message,
          message: 'Failed to start server development environment',
          details: {
            serverDir,
          },
        };
      }
    }

    default:
      throw new Error(`Unknown process tool: ${name}`);
  }
}
