import { checkRepoStatus, createFeatureBranches } from '../utils/git.js';

/**
 * Create git tools for branch management
 * @returns {Array} Array of tool definitions
 */
export function createGitTools() {
  return [
    {
      name: 'gql_check_git_status',
      description: 'Check the git status of both client and server repositories. Returns current branch, cleanliness, and whether branches can be created.',
      inputSchema: {
        type: 'object',
        properties: {},
        required: [],
      },
    },
    {
      name: 'gql_create_branches',
      description: 'Create feature branches in both client and server repositories. Provide a base branch name (up to 50 chars), which will be suffixed with -server and -client. Both repos must be on main branch with clean working directories.',
      inputSchema: {
        type: 'object',
        properties: {
          branchName: {
            type: 'string',
            description: 'Base branch name (will be suffixed with -server and -client). Only alphanumeric, hyphens, and underscores allowed. Max 50 characters.',
          },
        },
        required: ['branchName'],
      },
    },
  ];
}

/**
 * Handle git tool calls
 * @param {string} name - Tool name
 * @param {Object} args - Tool arguments
 * @param {Object} context - Server context
 * @returns {Promise<Object>} Tool result
 */
export async function handleGitTool(name, args, context) {
  const { config, sessionManager } = context;

  switch (name) {
    case 'gql_check_git_status': {
      const status = checkRepoStatus(config);

      return {
        success: true,
        status,
        message: status.canCreateBranches
          ? 'Both repositories are on main branch with clean working directories. Ready to create branches.'
          : 'Cannot create branches. Check the status details below.',
        canProceed: status.canCreateBranches,
      };
    }

    case 'gql_create_branches': {
      // First check status
      const status = checkRepoStatus(config);

      if (!status.canCreateBranches) {
        return {
          success: false,
          error: 'Cannot create branches',
          reasons: [
            !status.server.isRepo && 'Server is not a git repository',
            !status.client.isRepo && 'Client is not a git repository',
            !status.server.isMain && `Server is on branch "${status.server.currentBranch}" (must be on main)`,
            !status.client.isMain && `Client is on branch "${status.client.currentBranch}" (must be on main)`,
            !status.server.isClean && 'Server has uncommitted changes',
            !status.client.isClean && 'Client has uncommitted changes',
          ].filter(Boolean),
          status,
        };
      }

      // Validate branch name
      if (!args.branchName || args.branchName.trim().length === 0) {
        return {
          success: false,
          error: 'Branch name is required',
        };
      }

      // Create branches
      const result = createFeatureBranches(config, args.branchName);

      if (!result.success) {
        return {
          success: false,
          error: 'Failed to create branches',
          details: result,
        };
      }

      // Update session with branch info
      const session = sessionManager.getSession();
      sessionManager.updateSession({
        git: {
          serverBranch: result.server.branchName,
          clientBranch: result.client.branchName,
          baseName: args.branchName,
          createdAt: new Date().toISOString(),
        },
      });

      return {
        success: true,
        message: 'Successfully created feature branches',
        branches: {
          server: result.server.branchName,
          client: result.client.branchName,
        },
        nextStep: 'Continue with feature development',
      };
    }

    default:
      throw new Error(`Unknown git tool: ${name}`);
  }
}

