import { FigmaClient } from './api.js';
import {
  mapElementToFigmaType,
  mapFrameStyle,
  mapTextStyle,
  mergeStyles,
} from '../utils/rnToFigmaMapper.js';

/**
 * Generate Figma design from parsed RN component
 * @param {Object} parsedComponent - Parsed RN component
 * @param {Object} styles - Parsed StyleSheet
 * @param {Object} config - Configuration
 * @returns {Promise<Object>} Result with Figma node IDs
 */
export async function generateFigmaFromComponent(parsedComponent, styles, config) {
  const result = {
    success: false,
    componentName: parsedComponent.componentName,
    figmaFileKey: config.figmaFileKey,
    figmaPageId: config.figmaPageId,
    createdNodes: [],
    errors: [],
  };

  try {
    // Build Figma node tree from JSX
    const figmaNodes = buildFigmaNodes(
      parsedComponent.jsx,
      styles,
      config,
      parsedComponent.styleReferences
    );

    if (!figmaNodes) {
      throw new Error('Failed to build Figma nodes from component');
    }

    // Create root frame for the component
    const rootFrame = {
      name: parsedComponent.componentName,
      type: 'FRAME',
      ...figmaNodes,
      children: figmaNodes.children || [],
    };

    // Create in Figma via API
    const figmaClient = new FigmaClient(config.figmaApiToken);
    const createdNodes = await figmaClient.createNodes(
      config.figmaFileKey,
      config.figmaPageId,
      [rootFrame]
    );

    result.success = true;
    result.createdNodes = createdNodes;
    result.figmaUrl = `https://www.figma.com/file/${config.figmaFileKey}/?node-id=${createdNodes[0]?.id}`;
    result.nodeStructure = rootFrame; // Include the built structure for review

  } catch (error) {
    result.errors.push(error.message);
  }

  return result;
}

/**
 * Build Figma nodes from JSX structure
 * @param {Object} jsx - JSX structure
 * @param {Object} styles - Parsed StyleSheet
 * @param {Object} config - Configuration
 * @param {Array} styleRefs - Style references from component
 * @returns {Object} Figma node structure
 */
function buildFigmaNodes(jsx, styles, config, styleRefs) {
  if (!jsx) return null;

  if (jsx.type === 'element') {
    return buildElementNode(jsx, styles, config, styleRefs);
  }

  if (jsx.type === 'fragment') {
    return buildFragmentNode(jsx, styles, config, styleRefs);
  }

  if (jsx.type === 'text') {
    return {
      type: 'TEXT',
      characters: jsx.value,
    };
  }

  return null;
}

/**
 * Build Figma node from element
 * @param {Object} element - JSX element
 * @param {Object} styles - Parsed StyleSheet
 * @param {Object} config - Configuration
 * @param {Array} styleRefs - Style references
 * @returns {Object} Figma node
 */
function buildElementNode(element, styles, config, styleRefs) {
  const nodeType = mapElementToFigmaType(element.name);
  const node = {
    name: element.name,
    type: nodeType,
    children: [],
  };

  // Resolve and apply styles
  const resolvedStyle = resolveElementStyle(element, styles, styleRefs);
  
  if (nodeType === 'TEXT') {
    const textProps = mapTextStyle(resolvedStyle, config.defaultFontFamily);
    Object.assign(node, textProps);

    // Extract text content
    const textContent = extractTextContent(element);
    node.characters = textContent || 'Text';
    
    // CRITICAL: Ensure textAutoResize is set (should be from mapTextStyle, but double-check)
    if (!node.textAutoResize) {
      node.textAutoResize = 'WIDTH_AND_HEIGHT';
    }
    if (!node.layoutAlign) {
      node.layoutAlign = 'INHERIT';
    }
  } else {
    const frameProps = mapFrameStyle(resolvedStyle);
    Object.assign(node, frameProps);
    
    // CRITICAL: Ensure clipsContent is set (should be from mapFrameStyle, but ensure it)
    if (node.clipsContent === undefined) {
      node.clipsContent = false;
    }
  }

  // Build children
  if (element.children && element.children.length > 0) {
    element.children.forEach(child => {
      const childNode = buildFigmaNodes(child, styles, config, styleRefs);
      if (childNode) {
        if (childNode.type === 'TEXT') {
          if (!childNode.characters) {
            childNode.characters = 'Text';
          }
          // CRITICAL: Ensure text nodes have required properties
          if (!childNode.textAutoResize) {
            childNode.textAutoResize = 'WIDTH_AND_HEIGHT';
          }
          if (!childNode.layoutAlign) {
            childNode.layoutAlign = 'INHERIT';
          }
        } else {
          // CRITICAL: Ensure child frames have layoutAlign if not set
          if (!childNode.layoutAlign && node.layoutMode) {
            childNode.layoutAlign = 'INHERIT';
          }
        }
        node.children.push(childNode);
      }
    });
  }

  return node;
}

/**
 * Build Figma nodes from fragment
 * @param {Object} fragment - JSX fragment
 * @param {Object} styles - Parsed StyleSheet
 * @param {Object} config - Configuration
 * @param {Array} styleRefs - Style references
 * @returns {Object} Figma frame containing fragment children
 */
function buildFragmentNode(fragment, styles, config, styleRefs) {
  const node = {
    name: 'Fragment',
    type: 'FRAME',
    children: [],
  };

  fragment.children.forEach(child => {
    const childNode = buildFigmaNodes(child, styles, config, styleRefs);
    if (childNode) {
      node.children.push(childNode);
    }
  });

  return node;
}

/**
 * Resolve element style from various sources
 * @param {Object} element - JSX element
 * @param {Object} styles - Parsed StyleSheet
 * @param {Array} styleRefs - Style references
 * @returns {Object} Resolved style object
 */
function resolveElementStyle(element, styles, styleRefs) {
  let resolvedStyle = {};

  if (!element.props.style) {
    return resolvedStyle;
  }

  const styleValue = element.props.style;

  // Handle style reference (e.g., {styles.container})
  if (typeof styleValue === 'string' && styleValue.startsWith('{')) {
    const ref = styleValue.replace(/[{}]/g, '');
    const parts = ref.split('.');
    
    if (parts.length === 2) {
      const [styleSheetName, styleName] = parts;
      if (styles[styleSheetName] && styles[styleSheetName][styleName]) {
        resolvedStyle = { ...styles[styleSheetName][styleName] };
      }
    }
  }
  // Handle inline style object
  else if (typeof styleValue === 'object' && !Array.isArray(styleValue)) {
    resolvedStyle = { ...styleValue };
  }
  // Handle array of styles
  else if (Array.isArray(styleValue)) {
    const mergedStyles = [];
    styleValue.forEach(s => {
      if (typeof s === 'string' && s.startsWith('{')) {
        const ref = s.replace(/[{}]/g, '');
        const parts = ref.split('.');
        if (parts.length === 2) {
          const [styleSheetName, styleName] = parts;
          if (styles[styleSheetName] && styles[styleSheetName][styleName]) {
            mergedStyles.push(styles[styleSheetName][styleName]);
          }
        }
      } else if (typeof s === 'object') {
        mergedStyles.push(s);
      }
    });
    resolvedStyle = mergeStyles(mergedStyles);
  }

  return resolvedStyle;
}

/**
 * Extract text content from element
 * @param {Object} element - JSX element
 * @returns {string} Text content
 */
function extractTextContent(element) {
  let text = '';

  if (element.children) {
    element.children.forEach(child => {
      if (child.type === 'text') {
        text += child.value;
      } else if (child.type === 'expression') {
        text += child.value;
      } else if (child.type === 'element') {
        text += extractTextContent(child);
      }
    });
  }

  return text.trim();
}

/**
 * Generate summary report of code-to-Figma conversion
 * @param {Array} results - Array of conversion results
 * @returns {Object} Summary report
 */
export function generateConversionReport(results) {
  const report = {
    totalComponents: results.length,
    successful: 0,
    failed: 0,
    components: [],
    errors: [],
  };

  results.forEach(result => {
    if (result.success) {
      report.successful++;
      report.components.push({
        name: result.componentName,
        figmaUrl: result.figmaUrl,
        nodesCreated: result.createdNodes.length,
      });
    } else {
      report.failed++;
      report.errors.push({
        component: result.componentName,
        errors: result.errors,
      });
    }
  });

  return report;
}

