import { pascalCase } from 'change-case';
import { mapToReactNativeComponent } from '../figma/parser.js';
import { generateStyleSheet } from '../figma/styleExtractor.js';

/**
 * Generate React Native component
 * @param {string} componentName - Component name
 * @param {Object} figmaData - Figma data (optional)
 * @returns {Object} Component metadata
 */
export function generateComponent(componentName, figmaData = null) {
  const name = pascalCase(componentName);
  const fileName = `${name}.tsx`;

  let content;

  if (figmaData && figmaData.parsedNode) {
    content = generateFromFigma(name, figmaData);
  } else {
    content = generateBasicComponent(name);
  }

  return {
    fileName,
    content,
    componentName: name
  };
}

/**
 * Generate component from Figma data
 * @param {string} name - Component name
 * @param {Object} figmaData - Figma data
 * @returns {string} Component code
 */
function generateFromFigma(name, figmaData) {
  const { parsedNode, integrationLevel } = figmaData;
  
  const jsx = generateJSX(parsedNode, integrationLevel);
  const styles = generateStyleSheet(parsedNode, integrationLevel);

  return `import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

interface ${name}Props {
  // Add your props here
}

export const ${name}: React.FC<${name}Props> = (props) => {
  return (
${jsx}
  );
};

${styles}
`;
}

/**
 * Generate JSX from parsed Figma node
 * @param {Object} node - Parsed node
 * @param {string} mode - Integration level
 * @param {number} depth - Current depth
 * @returns {string} JSX code
 */
function generateJSX(node, mode, depth = 1) {
  const indent = '  '.repeat(depth + 1);
  const Component = mapToReactNativeComponent(node.type);
  const styleName = sanitizeStyleName(node.name);

  // For structure or scaffold mode, use basic components
  if (mode === 'structure' || mode === 'scaffold') {
    if (node.type === 'TEXT') {
      return `${indent}<Text style={styles.${styleName}}>{/* ${node.name} */}</Text>`;
    }
    
    if (node.children && node.children.length > 0) {
      const children = node.children
        .map(child => generateJSX(child, mode, depth + 1))
        .join('\n');
      
      return `${indent}<${Component} style={styles.${styleName}}>\n${children}\n${indent}</${Component}>`;
    }
    
    return `${indent}<${Component} style={styles.${styleName}} />`;
  }

  // Full mode - include more details
  if (node.type === 'TEXT') {
    const textContent = node.characters || `{/* ${node.name} */}`;
    return `${indent}<Text style={styles.${styleName}}>${textContent}</Text>`;
  }

  if (node.children && node.children.length > 0) {
    const children = node.children
      .map(child => generateJSX(child, mode, depth + 1))
      .join('\n');
    
    return `${indent}<${Component} style={styles.${styleName}}>\n${children}\n${indent}</${Component}>`;
  }

  return `${indent}<${Component} style={styles.${styleName}} />`;
}

/**
 * Generate basic component without Figma
 * @param {string} name - Component name
 * @returns {string} Component code
 */
function generateBasicComponent(name) {
  return `import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

interface ${name}Props {
  // Add your props here
}

export const ${name}: React.FC<${name}Props> = (props) => {
  return (
    <View style={styles.container}>
      <Text>${name} Component</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
`;
}

/**
 * Sanitize style name
 * @param {string} name - Original name
 * @returns {string} Sanitized name
 */
function sanitizeStyleName(name) {
  return name
    .replace(/[^a-zA-Z0-9]/g, '')
    .replace(/^[0-9]/, '_$&')
    .toLowerCase() || 'container';
}







