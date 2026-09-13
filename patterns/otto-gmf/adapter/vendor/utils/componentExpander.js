import path from 'path';
import fs from 'fs';
import { parseRNComponent, parseStyleSheet } from '../parsers/rnComponentParser.js';
import { generateMockData, detectListComponent } from './mockDataGenerator.js';

/**
 * Expand component with child components and mock data
 * @param {Object} parsedComponent - Parsed component
 * @param {Object} styles - Parsed styles
 * @param {string} componentPath - Original component path
 * @param {number} maxDepth - Maximum recursion depth
 * @returns {Object} Expanded component with populated children
 */
export function expandComponentWithData(parsedComponent, styles, componentPath, maxDepth = 3) {
  if (!parsedComponent.jsx) {
    return parsedComponent;
  }

  // Detect list components
  const listInfo = detectListComponent(parsedComponent.jsx);
  
  if (listInfo && listInfo.type === 'FlatList') {
    // Expand the FlatList with mock data
    return expandFlatList(parsedComponent, styles, componentPath, listInfo, maxDepth);
  }

  return parsedComponent;
}

/**
 * Expand FlatList with mock items
 * @param {Object} parsedComponent - Parsed component
 * @param {Object} styles - Parsed styles
 * @param {string} componentPath - Component path
 * @param {Object} listInfo - List information
 * @param {number} maxDepth - Max depth
 * @returns {Object} Expanded component
 */
function expandFlatList(parsedComponent, styles, componentPath, listInfo, maxDepth) {
  const itemComponentName = listInfo.itemComponent || 'Item';
  
  // Generate mock data (3 items by default)
  const mockData = generateMockData(itemComponentName, 3);
  
  // Try to find and parse the item component
  const itemComponentPath = findComponentFile(componentPath, itemComponentName);
  
  let expandedJsx = JSON.parse(JSON.stringify(parsedComponent.jsx)); // Deep clone
  
  // Find the FlatList in the JSX
  const flatListNode = findElementByName(expandedJsx, 'FlatList');
  
  if (flatListNode && itemComponentPath && fs.existsSync(itemComponentPath) && maxDepth > 0) {
    // Parse the item component
    try {
      const itemParsed = parseRNComponent(itemComponentPath);
      const itemStyles = parseStyleSheet(itemComponentPath, itemParsed.imports?.styles || []);
      
      // Create instances for each mock data item
      flatListNode.children = mockData.map((data, index) => {
        // Clone the item JSX and populate with data
        const itemInstance = populateComponentWithData(
          JSON.parse(JSON.stringify(itemParsed.jsx)),
          data,
          itemStyles.styles,
          index
        );
        
        return itemInstance;
      });
      
    } catch (error) {
      console.warn(`Could not expand ${itemComponentName}:`, error.message);
      // Create placeholder items
      flatListNode.children = mockData.map((data, index) => ({
        type: 'element',
        name: itemComponentName,
        props: {
          key: index,
          data: JSON.stringify(data).substring(0, 50) + '...',
        },
        children: [
          {
            type: 'text',
            value: `${itemComponentName} #${index + 1}`,
          }
        ],
      }));
    }
  } else if (flatListNode) {
    // Create simple placeholder items
    flatListNode.children = Array.from({ length: 3 }, (_, i) => ({
      type: 'element',
      name: 'View',
      props: {
        style: {
          padding: 12,
          backgroundColor: i % 2 === 0 ? '#f9f9f9' : '#ffffff',
        },
      },
      children: [
        {
          type: 'element',
          name: 'Text',
          props: {},
          children: [
            {
              type: 'text',
              value: `Item ${i + 1}`,
            }
          ],
        }
      ],
    }));
  }
  
  return {
    ...parsedComponent,
    jsx: expandedJsx,
  };
}

/**
 * Populate component JSX with actual data values
 * @param {Object} jsx - JSX structure
 * @param {Object} data - Data object
 * @param {Object} styles - Styles
 * @param {number} index - Item index
 * @returns {Object} Populated JSX
 */
function populateComponentWithData(jsx, data, styles, index) {
  if (!jsx) return null;

  const populated = { ...jsx };
  
  // Add key prop for list items
  if (populated.props) {
    populated.props = { ...populated.props, key: index };
  } else {
    populated.props = { key: index };
  }

  // Populate text content with data
  if (populated.children) {
    populated.children = populated.children.map(child => {
      if (child.type === 'text' && child.value.includes('{')) {
        // Try to replace expressions with data
        return {
          ...child,
          value: replaceExpressions(child.value, data),
        };
      } else if (child.type === 'element') {
        return populateComponentWithData(child, data, styles, index);
      }
      return child;
    });
  }

  return populated;
}

/**
 * Replace expression placeholders with actual data
 * @param {string} text - Text with expressions
 * @param {Object} data - Data object
 * @returns {string} Text with replaced values
 */
function replaceExpressions(text, data) {
  // Simple replacement for common patterns
  let result = text;
  
  // Replace {item.name} with actual data
  result = result.replace(/\{(\w+)\.(\w+)\}/g, (match, obj, prop) => {
    if (data[prop] !== undefined) {
      return String(data[prop]);
    }
    return match;
  });
  
  // Replace {property} with actual data
  result = result.replace(/\{(\w+)\}/g, (match, prop) => {
    if (data[prop] !== undefined) {
      return String(data[prop]);
    }
    return match;
  });
  
  return result;
}

/**
 * Find component file in project
 * @param {string} currentPath - Current component path
 * @param {string} componentName - Component to find
 * @returns {string|null} Component file path
 */
function findComponentFile(currentPath, componentName) {
  const currentDir = path.dirname(currentPath);
  const basePath = currentPath.split('/src/views/')[0] + '/src/views';
  
  // Common locations to check
  const possiblePaths = [
    // Same directory
    path.join(currentDir, `${componentName}.tsx`),
    // _components folder in same feature
    path.join(currentDir, '../_components', `${componentName}.tsx`),
    // Sibling _components folder
    path.join(currentDir, '_components', `${componentName}.tsx`),
    // TeamPortal (common location)
    path.join(basePath, 'TeamPortal/_components', `${componentName}.tsx`),
    // _shared components
    path.join(basePath, '_shared/_components', `${componentName}.tsx`),
  ];

  for (const filePath of possiblePaths) {
    if (fs.existsSync(filePath)) {
      return filePath;
    }
  }

  return null;
}

/**
 * Find element by name in JSX tree
 * @param {Object} jsx - JSX structure
 * @param {string} name - Element name
 * @returns {Object|null} Element if found
 */
function findElementByName(jsx, name) {
  if (!jsx) return null;
  
  if (jsx.type === 'element' && jsx.name === name) {
    return jsx;
  }
  
  if (jsx.children) {
    for (const child of jsx.children) {
      const found = findElementByName(child, name);
      if (found) return found;
    }
  }
  
  return null;
}

