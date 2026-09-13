/**
 * Parse Figma nodes into component structure
 */

/**
 * Parse Figma node tree into component hierarchy
 * @param {Object} node - Figma node
 * @returns {Object} Parsed component structure
 */
export function parseNode(node) {
  if (!node || !node.document) {
    throw new Error('Invalid Figma node data');
  }

  const doc = node.document;
  return parseNodeRecursive(doc);
}

/**
 * Recursively parse node and children
 * @param {Object} node - Figma node
 * @param {number} depth - Current depth
 * @returns {Object} Parsed node
 */
function parseNodeRecursive(node, depth = 0) {
  const parsed = {
    id: node.id,
    name: node.name,
    type: node.type,
    children: [],
    layout: extractLayout(node),
    styles: extractStyles(node),
    constraints: node.constraints || {},
    visible: node.visible !== false
  };

  // Parse children
  if (node.children && Array.isArray(node.children)) {
    parsed.children = node.children
      .filter(child => child.visible !== false)
      .map(child => parseNodeRecursive(child, depth + 1));
  }

  return parsed;
}

/**
 * Extract layout information from node
 * @param {Object} node - Figma node
 * @returns {Object} Layout info
 */
function extractLayout(node) {
  const layout = {
    width: node.absoluteBoundingBox?.width || 0,
    height: node.absoluteBoundingBox?.height || 0,
    x: node.absoluteBoundingBox?.x || 0,
    y: node.absoluteBoundingBox?.y || 0
  };

  // Auto layout (Flexbox)
  if (node.layoutMode) {
    layout.flexDirection = node.layoutMode === 'HORIZONTAL' ? 'row' : 'column';
    layout.padding = {
      top: node.paddingTop || 0,
      right: node.paddingRight || 0,
      bottom: node.paddingBottom || 0,
      left: node.paddingLeft || 0
    };
    layout.gap = node.itemSpacing || 0;
    layout.mainAxisAlignment = mapAlignment(node.primaryAxisAlignItems);
    layout.crossAxisAlignment = mapAlignment(node.counterAxisAlignItems);
  }

  return layout;
}

/**
 * Extract style information from node
 * @param {Object} node - Figma node
 * @returns {Object} Style info
 */
function extractStyles(node) {
  const styles = {};

  // Background/Fill
  if (node.fills && node.fills.length > 0) {
    const fill = node.fills[0];
    if (fill.type === 'SOLID') {
      styles.backgroundColor = rgbaToHex(fill.color, fill.opacity);
    }
  }

  // Stroke/Border
  if (node.strokes && node.strokes.length > 0) {
    const stroke = node.strokes[0];
    if (stroke.type === 'SOLID') {
      styles.borderColor = rgbaToHex(stroke.color, stroke.opacity);
      styles.borderWidth = node.strokeWeight || 1;
    }
  }

  // Corner radius
  if (node.cornerRadius !== undefined) {
    styles.borderRadius = node.cornerRadius;
  }

  // Typography (for TEXT nodes)
  if (node.type === 'TEXT' && node.style) {
    styles.fontSize = node.style.fontSize;
    styles.fontFamily = node.style.fontFamily;
    styles.fontWeight = node.style.fontWeight;
    styles.lineHeight = node.style.lineHeightPx;
    styles.textAlign = node.style.textAlignHorizontal?.toLowerCase();
    
    if (node.fills && node.fills[0]?.type === 'SOLID') {
      styles.color = rgbaToHex(node.fills[0].color, node.fills[0].opacity);
    }
  }

  // Opacity
  if (node.opacity !== undefined && node.opacity !== 1) {
    styles.opacity = node.opacity;
  }

  return styles;
}

/**
 * Map Figma alignment to React Native flexbox
 * @param {string} alignment - Figma alignment
 * @returns {string} React Native alignment
 */
function mapAlignment(alignment) {
  const mapping = {
    'MIN': 'flex-start',
    'CENTER': 'center',
    'MAX': 'flex-end',
    'SPACE_BETWEEN': 'space-between'
  };
  return mapping[alignment] || 'flex-start';
}

/**
 * Convert Figma RGBA to hex color
 * @param {Object} color - Figma color object {r, g, b}
 * @param {number} opacity - Opacity (0-1)
 * @returns {string} Hex color
 */
function rgbaToHex(color, opacity = 1) {
  const r = Math.round(color.r * 255);
  const g = Math.round(color.g * 255);
  const b = Math.round(color.b * 255);
  const a = Math.round(opacity * 255);

  if (a === 255) {
    return `#${componentToHex(r)}${componentToHex(g)}${componentToHex(b)}`;
  }
  return `#${componentToHex(r)}${componentToHex(g)}${componentToHex(b)}${componentToHex(a)}`;
}

/**
 * Convert color component to hex
 * @param {number} c - Color component (0-255)
 * @returns {string} Hex value
 */
function componentToHex(c) {
  const hex = c.toString(16);
  return hex.length === 1 ? '0' + hex : hex;
}

/**
 * Map Figma node type to React Native component
 * @param {string} figmaType - Figma node type
 * @returns {string} React Native component name
 */
export function mapToReactNativeComponent(figmaType) {
  const mapping = {
    'FRAME': 'View',
    'GROUP': 'View',
    'RECTANGLE': 'View',
    'TEXT': 'Text',
    'INSTANCE': 'View', // Component instance
    'COMPONENT': 'View',
    'VECTOR': 'View', // Would need react-native-svg
    'BOOLEAN_OPERATION': 'View',
    'STAR': 'View',
    'LINE': 'View',
    'ELLIPSE': 'View',
    'REGULAR_POLYGON': 'View'
  };
  
  return mapping[figmaType] || 'View';
}







