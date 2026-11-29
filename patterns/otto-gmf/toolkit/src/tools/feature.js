/**
 * Create feature building tool definitions
 * @returns {Array} Array of tool definitions
 */
export function createFeatureTools() {
  return [
    {
      name: 'gql_start_feature',
      description: 'Begin a new feature by providing a natural language description. The system will analyze it to detect entities and operations. This is the first step in building a new feature.',
      inputSchema: {
        type: 'object',
        properties: {
          description: {
            type: 'string',
            description: '2-5 sentence description of the feature to build',
          },
          entityName: {
            type: 'string',
            description: 'Optional: Explicit entity name (e.g., "Task", "User", "Order"). If not provided, will be detected from description.',
          },
        },
        required: ['description'],
      },
    },
    {
      name: 'gql_set_action',
      description: 'Set the action type for this feature. Choose what kind of work you want to do: build new feature, extend existing, add column, or generate from Figma only.',
      inputSchema: {
        type: 'object',
        properties: {
          action: {
            type: 'string',
            enum: ['new_feature', 'extend', 'add_column', 'figma_only'],
            description: 'Action type: new_feature (full stack), extend (add to existing), add_column (migration only), figma_only (component only)',
          },
        },
        required: ['action'],
      },
    },
  ];
}

/**
 * Analyze description to extract entity name and operations
 * @param {string} description - User description
 * @returns {Object} Analysis result
 */
function analyzeDescription(description) {
  const result = {
    entityName: null,
    operations: [],
    suggestedFields: [],
  };

  // Simple keyword detection for operations
  const operationKeywords = {
    create: ['create', 'add', 'new', 'insert'],
    read: ['read', 'get', 'fetch', 'list', 'view', 'show', 'display'],
    update: ['update', 'edit', 'modify', 'change'],
    delete: ['delete', 'remove', 'destroy'],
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
    // Look for capitalized words or words in parentheses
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

  // Suggest common fields based on description
  if (lower.includes('user') || lower.includes('author') || lower.includes('owner')) {
    result.suggestedFields.push({ name: 'userId', type: 'Foreign Key (UUID)', description: 'Reference to user' });
  }
  if (lower.includes('title') || lower.includes('name')) {
    result.suggestedFields.push({ name: 'title', type: 'String', description: 'Title or name' });
  }
  if (lower.includes('description') || lower.includes('content')) {
    result.suggestedFields.push({ name: 'description', type: 'String', description: 'Description or content' });
  }
  if (lower.includes('status') || lower.includes('state')) {
    result.suggestedFields.push({ name: 'status', type: 'Enum', description: 'Status field' });
  }

  return result;
}

import { checkRepoStatus } from '../utils/git.js';

/**
 * Handle feature tool calls
 * @param {string} name - Tool name
 * @param {Object} args - Tool arguments
 * @param {Object} context - Server context
 * @returns {Promise<Object>} Tool result
 */
export async function handleFeatureTool(name, args, context) {
  const { sessionManager, config } = context;

  switch (name) {
    case 'gql_start_feature': {
      const session = sessionManager.getSession();
      
      // Analyze the description
      const analysis = analyzeDescription(args.description);
      
      // Use provided entity name or detected one
      const entityName = args.entityName || analysis.entityName;

      // Check git status
      const gitStatus = checkRepoStatus(config);

      // Update session
      sessionManager.updateSession({
        feature: {
          ...session.feature,
          description: args.description,
          entityName: entityName,
        },
        currentStep: 'git_branch',
        gitStatus: gitStatus,
      });

      const response = {
        success: true,
        analysis: {
          detectedEntity: analysis.entityName,
          finalEntity: entityName,
          detectedOperations: analysis.operations,
          suggestedFields: analysis.suggestedFields,
        },
        message: entityName
          ? `Feature started: ${entityName}`
          : 'Feature started, but could not detect entity name. Please set it explicitly.',
        git: {
          status: gitStatus,
          canCreateBranches: gitStatus.canCreateBranches,
        },
      };

      // Add recommendation based on git status
      if (gitStatus.canCreateBranches) {
        response.nextStep = 'RECOMMENDED: Create feature branches with gql_create_branches, or skip to set action type with gql_set_action';
        response.recommendation = 'Both repositories are on main branch with clean working directories. It is recommended to create feature branches before proceeding.';
      } else {
        response.nextStep = 'Set action type with gql_set_action';
        if (!gitStatus.server.isRepo || !gitStatus.client.isRepo) {
          response.warning = 'One or both repositories are not git repositories. Skipping branch creation.';
        } else if (!gitStatus.server.isMain || !gitStatus.client.isMain) {
          response.warning = `Already on feature branches (server: ${gitStatus.server.currentBranch}, client: ${gitStatus.client.currentBranch}). Proceeding without branch creation.`;
        } else if (!gitStatus.server.isClean || !gitStatus.client.isClean) {
          response.warning = 'Uncommitted changes detected. Please commit or stash changes before creating branches, or proceed without branch creation.';
        }
      }

      return response;
    }

    case 'gql_set_action': {
      const session = sessionManager.getSession();

      if (!session.feature.entityName) {
        return {
          success: false,
          error: 'No entity name set. Call gql_start_feature first.',
        };
      }

      // Check if we skipped branch creation
      const skippedBranchCreation = session.currentStep === 'git_branch' && !session.git;

      sessionManager.updateSession({
        feature: {
          ...session.feature,
          action: args.action,
          name: session.feature.entityName,
        },
        currentStep: 'schema',
      });

      const response = {
        success: true,
        action: args.action,
        message: `Action set to: ${args.action}`,
        nextStep: args.action === 'figma_only'
          ? 'Set Figma URL with gql_set_figma'
          : 'Build schema with gql_add_schema_field',
      };

      if (skippedBranchCreation) {
        response.note = 'Proceeding without creating feature branches.';
      }

      return response;
    }

    default:
      throw new Error(`Unknown feature tool: ${name}`);
  }
}







