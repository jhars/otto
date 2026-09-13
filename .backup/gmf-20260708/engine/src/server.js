import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { SessionManager } from './state/SessionManager.js';
import { loadConfig } from './utils/config.js';

// Import tool handlers
import { createSessionTools } from './tools/session.js';
import { createFeatureTools } from './tools/feature.js';
import { createSchemaTools } from './tools/schema.js';
import { createGenerationTools } from './tools/generation.js';
import { createCodegenTool } from './tools/codegen.js';
import { createFigmaTools } from './tools/figma.js';
import { createGitTools } from './tools/git.js';
import { createCodeToFigmaTools } from './tools/codeToFigma.js';
import { createBuildFeatureWizard } from './tools/wizard.js';
import { createDesignWizard } from './tools/design.js';
import { createProcessTools } from './tools/process.js';
import { createPreflightTools } from './tools/preflight.js';
import { createDatabaseTools } from './tools/database.js';

// Import resource handlers
import { createSessionResources } from './resources/currentSession.js';
import { createSchemaResource } from './resources/schemaPreview.js';
import { createFilesResource } from './resources/generatedFiles.js';

/**
 * MCP Server for GQL AI Generator
 */
export class GQLGeneratorServer {
  constructor() {
    this.server = new Server(
      {
        name: 'gql-generator',
        version: '2.0.0',
      },
      {
        capabilities: {
          tools: {},
          resources: {},
        },
      }
    );

    // Load config and initialize session manager
    this.config = loadConfig();
    this.sessionManager = new SessionManager(this.config);

    // Register handlers
    this.setupHandlers();
  }

  /**
   * Setup MCP protocol handlers
   */
  setupHandlers() {
    // List available tools
    this.server.setRequestHandler(ListToolsRequestSchema, async () => {
      const tools = [
        // Guided Wizards (Recommended)
        createBuildFeatureWizard(),
        createDesignWizard(),
        // Session Management
        ...createSessionTools(),
        // Git Management
        ...createGitTools(),
        // Process Management
        ...createProcessTools(),
        // Preflight Checks
        ...createPreflightTools(),
        // Database Management
        ...createDatabaseTools(),
        // Code to Figma (Reverse Engineering)
        ...createCodeToFigmaTools(),
        // Feature Building (Legacy)
        ...createFeatureTools(),
        // Schema Building (Legacy)
        ...createSchemaTools(),
        // Code Generation (Legacy)
        ...createGenerationTools(),
        // Codegen Runner
        createCodegenTool(),
        // Figma Integration (Legacy)
        ...createFigmaTools(),
      ];

      return { tools };
    });

    // Handle tool calls
    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      try {
        // Route to appropriate tool handler
        const result = await this.handleTool(name, args);
        
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(result, null, 2),
            },
          ],
        };
      } catch (error) {
        // Handle errors and update session
        if (this.sessionManager.currentSession) {
          this.sessionManager.handleError(error, this.sessionManager.currentSession.currentStep);
        }

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                error: error.message,
                success: false,
              }, null, 2),
            },
          ],
          isError: true,
        };
      }
    });

    // List available resources
    this.server.setRequestHandler(ListResourcesRequestSchema, async () => {
      const resources = [
        {
          uri: 'gql://session/current',
          name: 'Current Session',
          description: 'Current session state with all context',
          mimeType: 'application/json',
        },
        {
          uri: 'gql://session/schema',
          name: 'Schema Preview',
          description: 'Current schema being built',
          mimeType: 'application/json',
        },
        {
          uri: 'gql://session/files',
          name: 'Generated Files',
          description: 'List of files generated in this session',
          mimeType: 'application/json',
        },
      ];

      return { resources };
    });

    // Handle resource reads
    this.server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
      const { uri } = request.params;

      let content;
      switch (uri) {
        case 'gql://session/current':
          content = createSessionResources(this.sessionManager);
          break;
        case 'gql://session/schema':
          content = createSchemaResource(this.sessionManager);
          break;
        case 'gql://session/files':
          content = createFilesResource(this.sessionManager);
          break;
        default:
          throw new Error(`Unknown resource: ${uri}`);
      }

      return {
        contents: [
          {
            uri,
            mimeType: 'application/json',
            text: JSON.stringify(content, null, 2),
          },
        ],
      };
    });
  }

  /**
   * Route tool calls to appropriate handlers
   * @param {string} name - Tool name
   * @param {Object} args - Tool arguments
   * @returns {Promise<Object>} Tool result
   */
  async handleTool(name, args) {
    const context = {
      config: this.config,
      sessionManager: this.sessionManager,
    };

    // Import and execute the appropriate tool handler
    switch (name) {
      // Guided Wizards
      case 'gql_build_feature':
        return (await import('./tools/wizard.js')).handleBuildFeatureWizard(name, args, context);

      case 'gql_design_wizard':
        return (await import('./tools/design.js')).handleDesignWizard(name, args, context);

      // Session Management
      case 'gql_get_session':
      case 'gql_restore_session':
      case 'gql_clear_session':
        return (await import('./tools/session.js')).handleSessionTool(name, args, context);

      // Git Management
      case 'gql_check_git_status':
      case 'gql_create_branches':
        return (await import('./tools/git.js')).handleGitTool(name, args, context);

      // Process Management
      case 'gql-kill-client-processes':
      case 'gql-kill-legacy-server-processes':
      case 'gql-kill-all-processes':
      case 'gql-start-dev-environment':
      case 'gql-start-dev-env':
      case 'gql-start-mcp-server':
      case 'gql-start-client':
      case 'gql-start-server':
        return (await import('./tools/process.js')).handleProcessTool(name, args, context);

      // Preflight Check Tools
      case 'gql-preflight-check':
      case 'gql-preflight-check-client':
      case 'gql-preflight-check-server':
        return (await import('./tools/preflight.js')).handlePreflightTool(name, args, context);

      // Database Management Tools
      case 'gql-kill-db':
      case 'gql-start-db':
      case 'gql-restart-db':
      case 'gql-db-status':
        return (await import('./tools/database.js')).handleDatabaseTool(name, args, context);

      // Code to Figma
      case 'gql_parse_rn_components':
      case 'gql_generate_figma_from_code':
      case 'gql_sync_code_to_figma':
        return (await import('./tools/codeToFigma.js')).handleCodeToFigmaTool(name, args, context);

      // Feature Building
      case 'gql_start_feature':
      case 'gql_set_action':
        return (await import('./tools/feature.js')).handleFeatureTool(name, args, context);

      // Schema Building
      case 'gql_add_schema_field':
      case 'gql_preview_schema':
      case 'gql_confirm_schema':
        return (await import('./tools/schema.js')).handleSchemaTool(name, args, context);

      // Code Generation
      case 'gql_generate_all':
      case 'gql_generate_partial':
        return (await import('./tools/generation.js')).handleGenerationTool(name, args, context);

      // Codegen
      case 'gql_run_codegen':
        return (await import('./tools/codegen.js')).handleCodegenTool(name, args, context);

      // Figma
      case 'gql_set_figma':
      case 'gql_extract_figma':
        return (await import('./tools/figma.js')).handleFigmaTool(name, args, context);

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  }

  /**
   * Start the MCP server
   */
  async run() {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    
    // Log to stderr (stdout is reserved for MCP protocol)
    console.error('GQL Generator MCP Server running on stdio');
  }
}


