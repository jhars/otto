/**
 * Extract and format styles for React Native components
 */

/**
 * Extract all unique colors from parsed node tree
 * @param {Object} parsedNode - Parsed Figma node
 * @returns {Object} Color palette
 */
export function extractColorPalette(parsedNode) {
  const colors = new Set();
  
  function traverse(node) {
    if (node.styles) {
      if (node.styles.backgroundColor) colors.add(node.styles.backgroundColor);
      if (node.styles.borderColor) colors.add(node.styles.borderColor);
      if (node.styles.color) colors.add(node.styles.color);
    }
    
    if (node.children) {
      node.children.forEach(traverse);
    }
  }
  
  traverse(parsedNode);
  
  return Array.from(colors).reduce((palette, color, index) => {
    palette[`color${index + 1}`] = color;
    return palette;
  }, {});
}

/**
 * Extract typography styles
 * @param {Object} parsedNode - Parsed Figma node
 * @returns {Object} Typography styles
 */
export function extractTypography(parsedNode) {
  const typography = {};
  let styleIndex = 1;
  
  function traverse(node) {
    if (node.type === 'TEXT' && node.styles) {
      const key = `text${styleIndex++}`;
      typography[key] = {
        fontSize: node.styles.fontSize,
        fontFamily: node.styles.fontFamily,
        fontWeight: node.styles.fontWeight?.toString(),
        lineHeight: node.styles.lineHeight,
        color: node.styles.color
      };
    }
    
    if (node.children) {
      node.children.forEach(traverse);
    }
  }
  
  traverse(parsedNode);
  
  return typography;
}

/**
 * Generate StyleSheet from parsed node
 * @param {Object} parsedNode - Parsed Figma node
 * @param {string} mode - Generation mode ('full', 'structure', 'scaffold')
 * @returns {string} StyleSheet code
 */
export function generateStyleSheet(parsedNode, mode = 'full') {
  if (mode === 'structure') {
    return generateStructureStyles();
  }
  
  if (mode === 'scaffold') {
    return generateScaffoldStyles();
  }
  
  // Full mode
  const styles = {};
  
  function traverse(node, styleName = 'container') {
    const nodeStyles = {};
    
    // Layout styles
    if (node.layout) {
      if (node.layout.flexDirection) {
        nodeStyles.flexDirection = node.layout.flexDirection;
      }
      if (node.layout.gap) {
        nodeStyles.gap = node.layout.gap;
      }
      if (node.layout.mainAxisAlignment) {
        nodeStyles.justifyContent = node.layout.mainAxisAlignment;
      }
      if (node.layout.crossAxisAlignment) {
        nodeStyles.alignItems = node.layout.crossAxisAlignment;
      }
      if (node.layout.padding) {
        const p = node.layout.padding;
        if (p.top === p.right && p.right === p.bottom && p.bottom === p.left) {
          nodeStyles.padding = p.top;
        } else {
          nodeStyles.paddingTop = p.top;
          nodeStyles.paddingRight = p.right;
          nodeStyles.paddingBottom = p.bottom;
          nodeStyles.paddingLeft = p.left;
        }
      }
    }
    
    // Visual styles
    if (node.styles) {
      Object.assign(nodeStyles, node.styles);
    }
    
    if (Object.keys(nodeStyles).length > 0) {
      styles[styleName] = nodeStyles;
    }
    
    // Process children
    if (node.children) {
      node.children.forEach((child, index) => {
        const childStyleName = `${sanitizeStyleName(child.name) || `child${index}`}`;
        traverse(child, childStyleName);
      });
    }
  }
  
  traverse(parsedNode);
  
  return formatStyleSheet(styles);
}

/**
 * Generate basic structure-only styles
 * @returns {string} StyleSheet code
 */
function generateStructureStyles() {
  return `const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  // Add your custom styles here
});`;
}

/**
 * Generate scaffold styles with placeholders
 * @returns {string} StyleSheet code
 */
function generateScaffoldStyles() {
  return `const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
  },
  header: {
    // Header styles
  },
  content: {
    flex: 1,
  },
  footer: {
    // Footer styles
  },
});`;
}

/**
 * Format styles object into StyleSheet.create code
 * @param {Object} styles - Styles object
 * @returns {string} Formatted code
 */
function formatStyleSheet(styles) {
  const entries = Object.entries(styles).map(([name, style]) => {
    const styleProps = Object.entries(style)
      .map(([key, value]) => {
        if (typeof value === 'string') {
          return `    ${key}: '${value}',`;
        }
        return `    ${key}: ${value},`;
      })
      .join('\n');
    
    return `  ${name}: {\n${styleProps}\n  },`;
  });
  
  return `const styles = StyleSheet.create({\n${entries.join('\n')}\n});`;
}

/**
 * Sanitize style name (remove spaces, special chars)
 * @param {string} name - Original name
 * @returns {string} Sanitized name
 */
function sanitizeStyleName(name) {
  return name
    .replace(/[^a-zA-Z0-9]/g, '')
    .replace(/^[0-9]/, '_$&')
    .toLowerCase();
}







