import { DatabaseAdapter, createDatabaseAdapter } from '../utils/databaseAdapter.js';

/**
 * Create database management tool definitions
 * @returns {Array} Array of tool definitions
 */
export function createDatabaseTools() {
  return [
    {
      name: 'gql-kill-db',
      description: 'Kill/stop the database server (PostgreSQL/Postgres.app by default). Use this to forcefully stop the database.',
      inputSchema: {
        type: 'object',
        properties: {
          force: {
            type: 'boolean',
            description: 'Skip confirmation prompt and force kill',
            default: false,
          },
        },
        required: [],
      },
    },
    {
      name: 'gql-start-db',
      description: 'Start the database server if not running. For PostgreSQL, this opens Postgres.app (macOS menu bar elephant).',
      inputSchema: {
        type: 'object',
        properties: {},
        required: [],
      },
    },
    {
      name: 'gql-restart-db',
      description: 'Restart the database server. Useful for recovering from a hung state.',
      inputSchema: {
        type: 'object',
        properties: {},
        required: [],
      },
    },
    {
      name: 'gql-db-status',
      description: 'Check the current database status without taking any action. Returns running, stopped, hung, or starting.',
      inputSchema: {
        type: 'object',
        properties: {},
        required: [],
      },
    },
  ];
}

/**
 * Format database status for terminal output
 * @param {Object} details - Detailed status from DatabaseAdapter
 * @returns {string} Formatted status string
 */
function formatStatusOutput(details) {
  const lines = [];
  
  const adapterDesc = details.adapter === 'postgres-app' ? ' (menu bar elephant)' : '';
  lines.push(`💾 Database Status (${details.type} via ${details.adapter}${adapterDesc}):`);
  
  switch (details.status) {
    case 'running':
      lines.push(`  ✅ Database is running and connected`);
      if (details.database) lines.push(`  Database: ${details.database}`);
      if (details.user) lines.push(`  User: ${details.user}`);
      lines.push(`  Host: ${details.host}:${details.port}`);
      break;
    
    case 'stopped':
      lines.push(`  ⚠️  Database is not running`);
      lines.push(``);
      lines.push(`  🔔 PROMPT: Would you like to start the database?`);
      lines.push(`     [Y] Start ${details.adapter === 'postgres-app' ? 'Postgres.app' : details.type}`);
      lines.push(`     [N] Skip - I'll start it manually`);
      break;
    
    case 'hung':
      lines.push(`  ❌ Database appears hung (connection timeout)`);
      lines.push(``);
      lines.push(`  🔔 PROMPT: Would you like to restart the database?`);
      lines.push(`     [Y] Restart ${details.adapter === 'postgres-app' ? 'Postgres.app' : details.type}`);
      lines.push(`     [N] Skip - I'll handle it manually`);
      break;
    
    case 'starting':
      lines.push(`  ⏳ Database is starting up, please wait...`);
      break;
    
    default:
      lines.push(`  ❓ Unknown status: ${details.status}`);
  }

  return lines.join('\n');
}

/**
 * Handle database management tool calls
 * @param {string} name - Tool name
 * @param {Object} args - Tool arguments
 * @param {Object} context - Server context
 * @returns {Promise<Object>} Tool result
 */
export async function handleDatabaseTool(name, args, context) {
  const adapter = createDatabaseAdapter();
  
  switch (name) {
    case 'gql-kill-db': {
      const force = args.force || false;
      
      // Get current status first
      const details = await adapter.getDetailedStatus();
      
      if (details.status === 'stopped') {
        return {
          success: true,
          alreadyStopped: true,
          message: 'Database is already stopped',
          details,
          output: formatStatusOutput({ ...details, status: 'stopped' }),
        };
      }

      if (!force) {
        // Return prompt for confirmation
        return {
          success: true,
          requiresConfirmation: true,
          prompt: `Are you sure you want to stop the database (${details.adapter})?`,
          details,
          output: `⚠️  This will stop the database server.\n\n` +
                  `Current status: ${details.status}\n` +
                  `Adapter: ${details.adapter}\n\n` +
                  `To confirm, call gql-kill-db with force: true`,
        };
      }

      // Force kill
      const result = await adapter.stop();
      const newDetails = await adapter.getDetailedStatus();
      
      return {
        success: result.success,
        message: result.message,
        details: newDetails,
        output: result.success
          ? `✅ ${result.message}\n\n${formatStatusOutput(newDetails)}`
          : `❌ ${result.message}`,
      };
    }

    case 'gql-start-db': {
      const details = await adapter.getDetailedStatus();
      
      if (details.status === 'running') {
        return {
          success: true,
          alreadyRunning: true,
          message: 'Database is already running',
          details,
          output: formatStatusOutput(details),
        };
      }

      const result = await adapter.start();
      const newDetails = await adapter.getDetailedStatus();
      
      return {
        success: result.success,
        message: result.message,
        details: newDetails,
        output: result.success
          ? `✅ ${result.message}\n\n${formatStatusOutput(newDetails)}`
          : `❌ ${result.message}`,
      };
    }

    case 'gql-restart-db': {
      const result = await adapter.restart();
      const newDetails = await adapter.getDetailedStatus();
      
      return {
        success: result.success,
        message: result.message,
        details: newDetails,
        output: result.success
          ? `✅ ${result.message}\n\n${formatStatusOutput(newDetails)}`
          : `❌ ${result.message}`,
      };
    }

    case 'gql-db-status': {
      const promptInfo = await adapter.getPromptInfo();
      const details = promptInfo.details;
      
      return {
        success: true,
        status: promptInfo.status,
        prompt: promptInfo.prompt,
        message: promptInfo.message,
        action: promptInfo.action,
        details,
        output: formatStatusOutput(details),
      };
    }

    default:
      return {
        success: false,
        error: `Unknown database tool: ${name}`,
      };
  }
}

export default { createDatabaseTools, handleDatabaseTool };

