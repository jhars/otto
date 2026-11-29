import path from 'path';
import fs from 'fs';
import { parseRNComponent, parseStyleSheet } from '../parsers/rnComponentParser.js';
import { generateFigmaFromComponent, generateConversionReport } from '../figma/figmaCodeGenerator.js';
import { glob } from 'glob';

/**
 * Create code-to-Figma tools
 * @returns {Array} Array of tool definitions
 */
export function createCodeToFigmaTools() {
  return [
    {
      name: 'gql_parse_rn_components',
      description: 'Parse React Native components and extract their structure, props, and styles. Returns component hierarchy and style definitions.',
      inputSchema: {
        type: 'object',
        properties: {
          componentPaths: {
            type: 'array',
            items: { type: 'string' },
            description: 'Array of component file paths relative to client root (e.g., ["src/views/TeamPortal/_components/PlayerRow.tsx"])',
          },
          includeStyles: {
            type: 'boolean',
            description: 'Whether to parse and include StyleSheet definitions (default: true)',
            default: true,
          },
        },
        required: ['componentPaths'],
      },
    },
    {
      name: 'gql_generate_figma_from_code',
      description: 'Generate Figma designs from parsed React Native components. Creates frames, text layers, and applies styles in Figma.',
      inputSchema: {
        type: 'object',
        properties: {
          componentPaths: {
            type: 'array',
            items: { type: 'string' },
            description: 'Array of component file paths to convert',
          },
          figmaFileKey: {
            type: 'string',
            description: 'Figma file key (from URL)',
          },
          figmaPageId: {
            type: 'string',
            description: 'Figma page ID (optional, will use first page if not provided)',
          },
          options: {
            type: 'object',
            properties: {
              defaultFontFamily: {
                type: 'string',
                description: 'Default font family for text (default: "Inter")',
              },
              componentPrefix: {
                type: 'string',
                description: 'Prefix for component names in Figma (default: "RN_")',
              },
            },
          },
        },
        required: ['componentPaths', 'figmaFileKey'],
      },
    },
    {
      name: 'gql_sync_code_to_figma',
      description: 'Synchronize all components from a directory pattern to Figma. Full batch conversion.',
      inputSchema: {
        type: 'object',
        properties: {
          componentPattern: {
            type: 'string',
            description: 'Glob pattern for components (e.g., "src/views/**/*.tsx")',
          },
          figmaFileKey: {
            type: 'string',
            description: 'Figma file key',
          },
          excludePatterns: {
            type: 'array',
            items: { type: 'string' },
            description: 'Patterns to exclude (e.g., ["**/*.test.tsx", "**/*.stories.tsx"])',
          },
        },
        required: ['componentPattern', 'figmaFileKey'],
      },
    },
  ];
}

/**
 * Handle code-to-Figma tool calls
 * @param {string} name - Tool name
 * @param {Object} args - Tool arguments
 * @param {Object} context - Server context
 * @returns {Promise<Object>} Tool result
 */
export async function handleCodeToFigmaTool(name, args, context) {
  const { config } = context;

  switch (name) {
    case 'gql_parse_rn_components': {
      const results = [];
      const clientRoot = path.resolve(process.cwd(), config.client.root);

      for (const componentPath of args.componentPaths) {
        try {
          const fullPath = path.resolve(clientRoot, componentPath);
          
          if (!fs.existsSync(fullPath)) {
            results.push({
              success: false,
              path: componentPath,
              error: 'File not found',
            });
            continue;
          }

          // Parse component
          const parsed = parseRNComponent(fullPath);

          // Parse styles if requested
          let styles = {};
          if (args.includeStyles !== false && parsed.imports.styles.length > 0) {
            const styleData = parseStyleSheet(fullPath, parsed.imports.styles);
            styles = styleData.styles;
          }

          results.push({
            success: true,
            path: componentPath,
            component: {
              name: parsed.componentName,
              props: parsed.props,
              jsx: parsed.jsx,
              styleReferences: parsed.styleReferences,
              inlineStyles: parsed.inlineStyles,
            },
            styles,
          });

        } catch (error) {
          results.push({
            success: false,
            path: componentPath,
            error: error.message,
          });
        }
      }

      return {
        success: true,
        totalComponents: results.length,
        successfulParsing: results.filter(r => r.success).length,
        failedParsing: results.filter(r => !r.success).length,
        results,
      };
    }

    case 'gql_generate_figma_from_code': {
      const results = [];
      const clientRoot = path.resolve(process.cwd(), config.client.root);
      const figmaApiToken = process.env.FIGMA_API_TOKEN || config.figma?.apiToken;

      if (!figmaApiToken) {
        return {
          success: false,
          error: 'FIGMA_API_TOKEN not configured',
        };
      }

      const figmaConfig = {
        figmaFileKey: args.figmaFileKey,
        figmaPageId: args.figmaPageId || 'first',
        figmaApiToken,
        defaultFontFamily: args.options?.defaultFontFamily || 'Inter',
        componentPrefix: args.options?.componentPrefix || 'RN_',
      };

      for (const componentPath of args.componentPaths) {
        try {
          const fullPath = path.resolve(clientRoot, componentPath);

          // Parse component
          const parsed = parseRNComponent(fullPath);

          // Parse styles
          let styles = {};
          if (parsed.imports.styles.length > 0) {
            const styleData = parseStyleSheet(fullPath, parsed.imports.styles);
            styles = styleData.styles;
          }

          // Generate Figma design
          const result = await generateFigmaFromComponent(parsed, styles, figmaConfig);
          results.push(result);

        } catch (error) {
          results.push({
            success: false,
            componentName: componentPath,
            errors: [error.message],
          });
        }
      }

      const report = generateConversionReport(results);

      return {
        success: true,
        report,
        results,
      };
    }

    case 'gql_sync_code_to_figma': {
      const clientRoot = path.resolve(process.cwd(), config.client.root);
      const pattern = path.resolve(clientRoot, args.componentPattern);

      // Find all matching files
      const files = await glob(pattern, {
        ignore: args.excludePatterns || [
          '**/*.test.tsx',
          '**/*.stories.tsx',
          '**/__tests__/**',
          '**/__storybook_tests__/**',
        ],
      });

      if (files.length === 0) {
        return {
          success: false,
          error: 'No components found matching pattern',
          pattern: args.componentPattern,
        };
      }

      // Convert paths to relative
      const relativePaths = files.map(f => path.relative(clientRoot, f));

      // Use gql_generate_figma_from_code for the batch
      return await handleCodeToFigmaTool('gql_generate_figma_from_code', {
        componentPaths: relativePaths,
        figmaFileKey: args.figmaFileKey,
        figmaPageId: args.figmaPageId,
        options: args.options,
      }, context);
    }

    default:
      throw new Error(`Unknown code-to-Figma tool: ${name}`);
  }
}

