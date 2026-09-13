import { FigmaClient } from '../figma/api.js';
import { parseNode } from '../figma/parser.js';
import { extractColorPalette, extractTypography, generateStyleSheet } from '../figma/styleExtractor.js';

/**
 * Create Figma integration tool definitions
 * @returns {Array} Array of tool definitions
 */
export function createFigmaTools() {
  return [
    {
      name: 'gql_set_figma',
      description: 'Set Figma URL for component extraction. Provide a Figma file or node URL to extract design information for generating React Native components.',
      inputSchema: {
        type: 'object',
        properties: {
          url: {
            type: 'string',
            description: 'Figma file or node URL (e.g., https://www.figma.com/file/abc123/...?node-id=1%3A2)',
          },
        },
        required: ['url'],
      },
    },
    {
      name: 'gql_extract_figma',
      description: 'Extract styles, layout, and component structure from the configured Figma node. This will parse the Figma design and prepare data for component generation.',
      inputSchema: {
        type: 'object',
        properties: {
          mode: {
            type: 'string',
            enum: ['full', 'structure', 'guided'],
            description: 'Extraction mode: full (complete with styles), structure (hierarchy only), guided (scaffold with placeholders)',
            default: 'full',
          },
        },
      },
    },
  ];
}

/**
 * Handle Figma tool calls
 * @param {string} name - Tool name
 * @param {Object} args - Tool arguments
 * @param {Object} context - Server context
 * @returns {Promise<Object>} Tool result
 */
export async function handleFigmaTool(name, args, context) {
  const { config, sessionManager } = context;
  const session = sessionManager.getSession();

  switch (name) {
    case 'gql_set_figma': {
      const figmaToken = config.figma?.apiToken || process.env.FIGMA_API_TOKEN;
      
      if (!figmaToken) {
        return {
          success: false,
          error: 'Figma API token not configured. Set FIGMA_API_TOKEN environment variable or configure in gql-mcp-fullstack-code-designer.config.json',
        };
      }

      try {
        const client = new FigmaClient(figmaToken);
        const { fileKey, nodeId } = client.parseUrl(args.url);

        sessionManager.updateSession({
          figma: {
            enabled: true,
            url: args.url,
            fileKey,
            nodeId,
            extractedData: null,
          },
        });

        return {
          success: true,
          message: 'Figma URL configured',
          fileKey,
          nodeId: nodeId || 'entire file',
          nextStep: 'Extract Figma data with gql_extract_figma',
        };
      } catch (error) {
        return {
          success: false,
          error: `Failed to parse Figma URL: ${error.message}`,
        };
      }
    }

    case 'gql_extract_figma': {
      if (!session.figma.enabled || !session.figma.fileKey) {
        return {
          success: false,
          error: 'Figma not configured. Call gql_set_figma first.',
        };
      }

      const figmaToken = config.figma?.apiToken || process.env.FIGMA_API_TOKEN;
      const mode = args.mode || 'full';

      try {
        const client = new FigmaClient(figmaToken);

        // Fetch Figma data
        let figmaData;
        if (session.figma.nodeId) {
          figmaData = await client.getNode(session.figma.fileKey, session.figma.nodeId);
        } else {
          figmaData = await client.getFile(session.figma.fileKey);
        }

        // Parse and extract based on mode
        let extractedData = {
          mode,
          raw: figmaData,
        };

        if (mode === 'full' || mode === 'structure') {
          // Parse component hierarchy
          const componentNode = session.figma.nodeId
            ? figmaData.document
            : figmaData.data.document;

          const parsedComponent = parseNode(componentNode);
          extractedData.component = parsedComponent;

          // Extract styles for full mode
          if (mode === 'full') {
            const colors = extractColorPalette(parsedComponent);
            const typography = extractTypography(parsedComponent);
            const styleSheet = generateStyleSheet(parsedComponent, 'full');
            extractedData.styles = {
              colors,
              typography,
              styleSheet,
            };
          }
        }

        if (mode === 'guided') {
          // Minimal extraction for guided mode
          extractedData.component = {
            name: session.feature.entityName,
            type: 'scaffold',
          };
        }

        // Update session
        sessionManager.updateSession({
          figma: {
            ...session.figma,
            extractedData,
          },
        });

        return {
          success: true,
          message: `Figma data extracted in ${mode} mode`,
          extractedData: {
            mode,
            hasStyles: mode === 'full',
            hasStructure: mode !== 'guided',
            componentInfo: extractedData.component,
          },
          nextStep: session.schema.confirmed
            ? 'Generate files with gql_generate_all'
            : 'Confirm schema with gql_confirm_schema first',
        };
      } catch (error) {
        return {
          success: false,
          error: `Failed to extract Figma data: ${error.message}`,
          suggestion: 'Check that the Figma URL is correct and the API token has access to the file',
        };
      }
    }

    default:
      throw new Error(`Unknown Figma tool: ${name}`);
  }
}

