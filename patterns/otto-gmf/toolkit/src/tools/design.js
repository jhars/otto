import { PatternAnalyzer } from '../analyzer/index.js';
import { FigmaClient } from '../figma/api.js';
import { parseNode } from '../figma/parser.js';
import { extractColorPalette, extractTypography, generateStyleSheet } from '../figma/styleExtractor.js';
import { generateComponent } from '../generators/component.js';
import { safeWriteFile } from '../utils/fileWriter.js';
import { getClientPath } from '../utils/config.js';
import path from 'path';

/**
 * Create design wizard tool definition
 * @returns {Object} Tool definition
 */
export function createDesignWizard() {
  return {
    name: 'gql_design_wizard',
    description: 'Guided wizard for Figma design → React Native component generation. Analyzes existing components and generates code matching your codebase style. Completely separate from server/database features.',
    inputSchema: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['start', 'extract', 'configure', 'generate'],
          description: 'Action: start (provide Figma URL), extract (parse design), configure (set options), generate (create component)',
        },
        input: {
          type: 'object',
          description: 'Input data for the current action',
          properties: {
            url: {
              type: 'string',
              description: 'Figma URL (for start action)',
            },
            componentName: {
              type: 'string',
              description: 'Component name (for configure action)',
            },
            mode: {
              type: 'string',
              enum: ['full', 'structure', 'guided'],
              description: 'Extraction mode (for configure action)',
            },
          },
        },
      },
      required: ['action'],
    },
  };
}

/**
 * Handle design wizard calls
 * @param {string} name - Tool name
 * @param {Object} args - Tool arguments
 * @param {Object} context - Server context
 * @returns {Promise<Object>} Tool result
 */
export async function handleDesignWizard(name, args, context) {
  const { config, sessionManager } = context;
  const session = sessionManager.getSession();
  const analyzer = new PatternAnalyzer(config);

  const action = args.action || 'start';
  const input = args.input || {};

  try {
    switch (action) {
      case 'start':
        return await handleDesignStart(session, sessionManager, config, input);

      case 'extract':
        return await handleDesignExtract(session, sessionManager, config, input);

      case 'configure':
        return await handleDesignConfigure(session, sessionManager, analyzer, input);

      case 'generate':
        return await handleDesignGenerate(session, sessionManager, config, analyzer, input);

      default:
        return {
          success: false,
          error: `Unknown action: ${action}`,
        };
    }
  } catch (error) {
    return {
      success: false,
      error: error.message,
      hint: 'Check your Figma URL and API token configuration',
    };
  }
}

/**
 * Handle start action - accept Figma URL
 */
async function handleDesignStart(session, sessionManager, config, input) {
  if (!input.url) {
    return {
      success: false,
      step: 1,
      stepName: 'figma_url',
      progress: '1/5',
      message: 'Welcome to the Design Wizard!',
      prompt: 'Paste your Figma design URL to get started.',
      example: 'https://www.figma.com/file/abc123/...?node-id=1:2',
      hint: 'Call again with action: "start" and input: { url: "..." }',
    };
  }

  // Validate Figma token
  const figmaToken = config.figma?.apiToken || process.env.FIGMA_API_TOKEN;
  if (!figmaToken) {
    return {
      success: false,
      error: 'Figma API token not configured',
      hint: 'Set FIGMA_API_TOKEN in config or environment',
    };
  }

  // Parse URL
  try {
    const client = new FigmaClient(figmaToken);
    const { fileKey, nodeId } = client.parseUrl(input.url);

    // Update session with design state
    sessionManager.updateSession({
      designWizard: {
        step: 2,
        url: input.url,
        fileKey,
        nodeId,
        extracted: false,
      },
    });

    return {
      success: true,
      step: 2,
      stepName: 'extract',
      progress: '2/5',
      message: 'Figma URL accepted!',
      fileKey,
      nodeId: nodeId || 'entire file',
      actions: {
        extract: 'Call with action: "extract" to parse the design',
      },
    };
  } catch (error) {
    return {
      success: false,
      error: `Invalid Figma URL: ${error.message}`,
      hint: 'Make sure the URL is from Figma and includes the file key',
    };
  }
}

/**
 * Handle extract action - parse Figma design
 */
async function handleDesignExtract(session, sessionManager, config, input) {
  const designState = session.designWizard;
  if (!designState || !designState.fileKey) {
    return {
      success: false,
      error: 'No Figma URL set',
      hint: 'Call with action: "start" first',
    };
  }

  const figmaToken = config.figma?.apiToken || process.env.FIGMA_API_TOKEN;
  const client = new FigmaClient(figmaToken);

  // Fetch Figma data
  let figmaData;
  if (designState.nodeId) {
    figmaData = await client.getNode(designState.fileKey, designState.nodeId);
  } else {
    figmaData = await client.getFile(designState.fileKey);
  }

  // Parse component structure
  const componentNode = designState.nodeId
    ? figmaData.document
    : figmaData.data.document;

  const parsedComponent = parseNode(componentNode);

  // Update session
  sessionManager.updateSession({
    designWizard: {
      ...designState,
      step: 3,
      extracted: true,
      parsedComponent,
      figmaData,
    },
  });

  return {
    success: true,
    step: 3,
    stepName: 'analyze',
    progress: '3/5',
    message: 'Design extracted successfully!',
    componentStructure: {
      name: parsedComponent.name,
      type: parsedComponent.type,
      childCount: parsedComponent.children?.length || 0,
    },
    actions: {
      configure: 'Call with action: "configure" and input: { componentName: "...", mode: "full|structure|guided" }',
    },
  };
}

/**
 * Handle configure action - set generation options
 */
async function handleDesignConfigure(session, sessionManager, analyzer, input) {
  const designState = session.designWizard;
  if (!designState || !designState.extracted) {
    return {
      success: false,
      error: 'Design not extracted yet',
      hint: 'Call with action: "extract" first',
    };
  }

  if (!input.componentName) {
    // Analyze existing components for suggestions
    const componentPatterns = analyzer.analyzeComponents();

    return {
      success: false,
      step: 4,
      stepName: 'configure',
      progress: '4/5',
      message: 'Component name required',
      prompt: 'What should we name this component?',
      suggestions: {
        namingConvention: componentPatterns.namingConvention,
        fileExtension: componentPatterns.fileExtension,
        example: `MyComponent${componentPatterns.fileExtension}`,
      },
      modes: {
        full: 'Complete extraction with styles (recommended)',
        structure: 'Hierarchy only, you add styles',
        guided: 'Scaffold with placeholders',
      },
      hint: 'Call again with input: { componentName: "...", mode: "full" }',
    };
  }

  const mode = input.mode || 'full';

  // Analyze component patterns
  const suggestions = analyzer.generateComponentSuggestions(input.componentName);

  // Update session
  sessionManager.updateSession({
    designWizard: {
      ...designState,
      step: 5,
      componentName: input.componentName,
      mode,
      suggestions,
    },
  });

  return {
    success: true,
    step: 5,
    stepName: 'generate',
    progress: '5/5',
    message: 'Configuration complete!',
    componentName: input.componentName,
    mode,
    suggestions,
    actions: {
      generate: 'Call with action: "generate" to create the component',
    },
  };
}

/**
 * Handle generate action - create component file
 */
async function handleDesignGenerate(session, sessionManager, config, analyzer, input) {
  const designState = session.designWizard;
  if (!designState || !designState.componentName) {
    return {
      success: false,
      error: 'Component not configured',
      hint: 'Call with action: "configure" first',
    };
  }

  const { componentName, mode, parsedComponent, suggestions } = designState;

  // Extract styles based on mode
  let extractedData = {
    mode,
    component: parsedComponent,
  };

  if (mode === 'full') {
    const colors = extractColorPalette(parsedComponent);
    const typography = extractTypography(parsedComponent);
    const styleSheet = generateStyleSheet(parsedComponent, 'full');
    extractedData.styles = {
      colors,
      typography,
      styleSheet,
    };
  } else if (mode === 'structure') {
    const styleSheet = generateStyleSheet(parsedComponent, 'structure');
    extractedData.styles = {
      styleSheet,
    };
  } else {
    const styleSheet = generateStyleSheet(parsedComponent, 'scaffold');
    extractedData.styles = {
      styleSheet,
    };
  }

  // Generate component
  const component = generateComponent(componentName, extractedData);

  // Determine file name based on patterns
  const fileName = `${suggestions.fileName}${suggestions.fileExtension}`;
  const componentPath = path.join(
    getClientPath(config, config.client.components),
    fileName
  );

  // Write file
  safeWriteFile(componentPath, component.content);

  return {
    success: true,
    step: 6,
    stepName: 'complete',
    progress: '6/6',
    message: 'Component generated successfully!',
    component: {
      name: componentName,
      fileName,
      path: componentPath,
      mode,
    },
    generatedCode: {
      preview: component.content.substring(0, 500) + '...',
      fullPath: componentPath,
    },
    summary: {
      extractionMode: mode,
      hasStyles: mode === 'full',
      matchedPatterns: suggestions,
    },
  };
}






