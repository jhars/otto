import { StateSnapshot } from '../state/StateSnapshot.js';
import { ErrorRecovery } from '../state/ErrorRecovery.js';

/**
 * Create session management tool definitions
 * @returns {Array} Array of tool definitions
 */
export function createSessionTools() {
  return [
    {
      name: 'gql_get_session',
      description: 'Get current session state, history, and any pending errors. Use this to understand the current context and what has been done so far.',
      inputSchema: {
        type: 'object',
        properties: {},
      },
    },
    {
      name: 'gql_restore_session',
      description: 'Restore session from a snapshot. Use this to recover from an error by rolling back to a previous state. Pass "latest" to restore the most recent snapshot, or provide a specific snapshot ID.',
      inputSchema: {
        type: 'object',
        properties: {
          snapshotId: {
            type: 'string',
            description: 'Snapshot ID to restore from, or "latest" for most recent',
            default: 'latest',
          },
        },
      },
    },
    {
      name: 'gql_clear_session',
      description: 'Clear the current session and start fresh. This will delete all session data, snapshots, and error logs.',
      inputSchema: {
        type: 'object',
        properties: {
          confirm: {
            type: 'boolean',
            description: 'Confirmation flag (must be true)',
          },
        },
        required: ['confirm'],
      },
    },
  ];
}

/**
 * Handle session tool calls
 * @param {string} name - Tool name
 * @param {Object} args - Tool arguments
 * @param {Object} context - Server context
 * @returns {Promise<Object>} Tool result
 */
export async function handleSessionTool(name, args, context) {
  const { sessionManager } = context;

  switch (name) {
    case 'gql_get_session': {
      const session = sessionManager.getSession();
      const snapshots = StateSnapshot.list(session.id);
      const errors = ErrorRecovery.loadErrors(session.id);
      const historicalSessions = sessionManager.listSessions();

      return {
        success: true,
        session,
        availableSnapshots: snapshots,
        errorHistory: errors,
        historicalSessions: historicalSessions.slice(0, 10), // Last 10 sessions
        message: session.lastError
          ? `Session has an unresolved error: ${session.lastError.message}`
          : 'Session loaded successfully',
      };
    }

    case 'gql_restore_session': {
      const session = sessionManager.getSession();
      const snapshotId = args.snapshotId || 'latest';

      const success = sessionManager.restoreSession(snapshotId);

      if (success) {
        return {
          success: true,
          session: sessionManager.currentSession,
          message: `Session restored from snapshot: ${snapshotId}`,
          nextStep: 'Continue from the restored state',
        };
      } else {
        return {
          success: false,
          error: `Failed to restore session from snapshot: ${snapshotId}`,
          availableSnapshots: StateSnapshot.list(session.id),
        };
      }
    }

    case 'gql_clear_session': {
      if (!args.confirm) {
        return {
          success: false,
          error: 'Confirmation required. Set confirm: true to clear session.',
        };
      }

      const oldSessionId = sessionManager.currentSession?.id;
      sessionManager.clearSession();

      return {
        success: true,
        message: 'Session cleared successfully',
        clearedSessionId: oldSessionId,
        nextStep: 'Start a new feature with gql_start_feature',
      };
    }

    default:
      throw new Error(`Unknown session tool: ${name}`);
  }
}







