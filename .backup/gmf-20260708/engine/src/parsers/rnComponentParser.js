import fs from 'fs';
import path from 'path';
import * as parser from '@babel/parser';
import traverse from '@babel/traverse';
import * as t from '@babel/types';

/**
 * Parse React Native component file and extract structure
 * @param {string} filePath - Path to component file
 * @returns {Object} Parsed component data
 */
export function parseRNComponent(filePath) {
  const code = fs.readFileSync(filePath, 'utf8');
  const fileName = path.basename(filePath, path.extname(filePath));

  const ast = parser.parse(code, {
    sourceType: 'module',
    plugins: ['jsx', 'typescript'],
  });

  const result = {
    fileName,
    filePath,
    componentName: null,
    props: [],
    imports: {
      styles: [],
      components: [],
      other: [],
    },
    jsx: null,
    styleReferences: [],
    inlineStyles: [],
  };

  // Extract imports
  traverse.default(ast, {
    ImportDeclaration(path) {
      const source = path.node.source.value;
      const specifiers = path.node.specifiers.map(s => ({
        name: s.local.name,
        imported: s.imported?.name || s.local.name,
      }));

      if (source.includes('Styles') || source.includes('styles')) {
        result.imports.styles.push({ source, specifiers });
      } else if (source.includes('react-native')) {
        result.imports.components.push({ source, specifiers });
      } else {
        result.imports.other.push({ source, specifiers });
      }
    },

    // Find component definition
    VariableDeclarator(path) {
      if (t.isArrowFunctionExpression(path.node.init) || t.isFunctionExpression(path.node.init)) {
        const name = path.node.id.name;
        if (name === fileName || name.endsWith('Screen') || name.endsWith('Component') || name.endsWith('Row')) {
          result.componentName = name;

          // Extract props
          const params = path.node.init.params;
          if (params.length > 0 && t.isObjectPattern(params[0])) {
            result.props = params[0].properties.map(prop => prop.key.name);
          }

          // Extract JSX
          const body = path.node.init.body;
          if (t.isJSXElement(body) || t.isJSXFragment(body)) {
            result.jsx = extractJSXStructure(body);
          } else if (t.isBlockStatement(body)) {
            // Find return statement
            const returnStatement = body.body.find(stmt => t.isReturnStatement(stmt));
            if (returnStatement && returnStatement.argument) {
              result.jsx = extractJSXStructure(returnStatement.argument);
            }
          }
        }
      }
    },

    FunctionDeclaration(path) {
      const name = path.node.id?.name;
      if (name && (name === fileName || name.endsWith('Screen') || name.endsWith('Component') || name.endsWith('Row') || name.endsWith('List'))) {
        result.componentName = name;

        // Extract props
        const params = path.node.params;
        if (params.length > 0 && t.isObjectPattern(params[0])) {
          result.props = params[0].properties.map(prop => prop.key.name);
        }

        // Extract JSX
        const body = path.node.body;
        if (body && t.isBlockStatement(body)) {
          const returnStatement = body.body.find(stmt => t.isReturnStatement(stmt));
          if (returnStatement && returnStatement.argument) {
            result.jsx = extractJSXStructure(returnStatement.argument);
          }
        }
      }
    },

    // Handle export default function
    ExportDefaultDeclaration(path) {
      if (t.isFunctionDeclaration(path.node.declaration)) {
        const funcDecl = path.node.declaration;
        const name = funcDecl.id?.name || fileName;
        
        result.componentName = name;

        // Extract props
        const params = funcDecl.params;
        if (params.length > 0 && t.isObjectPattern(params[0])) {
          result.props = params[0].properties.map(prop => prop.key.name);
        }

        // Extract JSX
        const body = funcDecl.body;
        if (body && t.isBlockStatement(body)) {
          const returnStatement = body.body.find(stmt => t.isReturnStatement(stmt));
          if (returnStatement && returnStatement.argument) {
            result.jsx = extractJSXStructure(returnStatement.argument);
          }
        }
      }
    },
  });

  // Extract style references and inline styles
  if (result.jsx) {
    extractStyles(result.jsx, result);
  }

  return result;
}

/**
 * Extract JSX structure recursively
 * @param {Object} node - JSX node
 * @returns {Object} JSX structure
 */
function extractJSXStructure(node) {
  if (!node) return null;

  if (t.isJSXElement(node)) {
    const element = {
      type: 'element',
      name: getElementName(node.openingElement.name),
      props: {},
      children: [],
    };

    // Extract props
    node.openingElement.attributes.forEach(attr => {
      if (t.isJSXAttribute(attr)) {
        const propName = attr.name.name;
        const propValue = extractPropValue(attr.value);
        element.props[propName] = propValue;
      } else if (t.isJSXSpreadAttribute(attr)) {
        element.props['...spread'] = true;
      }
    });

    // Extract children
    node.children.forEach(child => {
      if (t.isJSXElement(child) || t.isJSXFragment(child)) {
        const childStructure = extractJSXStructure(child);
        if (childStructure) {
          element.children.push(childStructure);
        }
      } else if (t.isJSXText(child)) {
        const text = child.value.trim();
        if (text) {
          element.children.push({
            type: 'text',
            value: text,
          });
        }
      } else if (t.isJSXExpressionContainer(child)) {
        if (t.isStringLiteral(child.expression)) {
          element.children.push({
            type: 'text',
            value: child.expression.value,
          });
        } else {
          element.children.push({
            type: 'expression',
            value: '{expression}',
          });
        }
      }
    });

    return element;
  }

  if (t.isJSXFragment(node)) {
    const fragment = {
      type: 'fragment',
      children: [],
    };

    node.children.forEach(child => {
      const childStructure = extractJSXStructure(child);
      if (childStructure) {
        fragment.children.push(childStructure);
      }
    });

    return fragment;
  }

  return null;
}

/**
 * Get element name from JSX identifier
 * @param {Object} name - JSX identifier
 * @returns {string} Element name
 */
function getElementName(name) {
  if (t.isJSXIdentifier(name)) {
    return name.name;
  }
  if (t.isJSXMemberExpression(name)) {
    return `${getElementName(name.object)}.${name.property.name}`;
  }
  return 'Unknown';
}

/**
 * Extract prop value from JSX attribute
 * @param {Object} value - JSX attribute value
 * @returns {*} Prop value
 */
function extractPropValue(value) {
  if (!value) return true; // Boolean prop

  if (t.isStringLiteral(value)) {
    return value.value;
  }

  if (t.isJSXExpressionContainer(value)) {
    const expr = value.expression;

    if (t.isStringLiteral(expr)) {
      return expr.value;
    }
    if (t.isNumericLiteral(expr)) {
      return expr.value;
    }
    if (t.isBooleanLiteral(expr)) {
      return expr.value;
    }
    if (t.isObjectExpression(expr)) {
      return extractObjectExpression(expr);
    }
    if (t.isArrayExpression(expr)) {
      return extractArrayExpression(expr);
    }
    if (t.isMemberExpression(expr) || t.isIdentifier(expr)) {
      return `{${generateCode(expr)}}`;
    }

    return '{expression}';
  }

  return null;
}

/**
 * Extract object expression
 * @param {Object} node - Object expression node
 * @returns {Object} Object
 */
function extractObjectExpression(node) {
  const obj = {};
  node.properties.forEach(prop => {
    if (t.isObjectProperty(prop)) {
      const key = prop.key.name || prop.key.value;
      const value = extractPropValue({ expression: prop.value });
      obj[key] = value;
    }
  });
  return obj;
}

/**
 * Extract array expression
 * @param {Object} node - Array expression node
 * @returns {Array} Array
 */
function extractArrayExpression(node) {
  return node.elements.map(el => extractPropValue({ expression: el }));
}

/**
 * Generate code from node (simplified)
 * @param {Object} node - AST node
 * @returns {string} Code string
 */
function generateCode(node) {
  if (t.isIdentifier(node)) {
    return node.name;
  }
  if (t.isMemberExpression(node)) {
    return `${generateCode(node.object)}.${node.property.name}`;
  }
  return 'expression';
}

/**
 * Extract style references and inline styles from JSX
 * @param {Object} jsx - JSX structure
 * @param {Object} result - Result object to populate
 */
function extractStyles(jsx, result) {
  if (!jsx) return;

  if (jsx.type === 'element' && jsx.props.style) {
    const style = jsx.props.style;

    if (typeof style === 'string' && style.startsWith('{')) {
      // Style reference like {styles.container}
      const match = style.match(/\{([^}]+)\}/);
      if (match) {
        result.styleReferences.push(match[1]);
      }
    } else if (typeof style === 'object' && !Array.isArray(style)) {
      // Inline style object
      result.inlineStyles.push(style);
    } else if (Array.isArray(style)) {
      // Array of styles
      style.forEach(s => {
        if (typeof s === 'string' && s.startsWith('{')) {
          const match = s.match(/\{([^}]+)\}/);
          if (match) {
            result.styleReferences.push(match[1]);
          }
        } else if (typeof s === 'object') {
          result.inlineStyles.push(s);
        }
      });
    }
  }

  if (jsx.children) {
    jsx.children.forEach(child => extractStyles(child, result));
  }
}

/**
 * Find and parse associated StyleSheet file
 * @param {string} componentPath - Path to component file
 * @param {Array} styleImports - Style imports from component
 * @returns {Object} Parsed styles
 */
export function parseStyleSheet(componentPath, styleImports) {
  const result = {
    styles: {},
    filePath: null,
  };

  if (!styleImports || styleImports.length === 0) {
    return result;
  }

  // Find style file
  const componentDir = path.dirname(componentPath);
  const styleImport = styleImports[0]; // Take first style import

  let stylePath = path.resolve(componentDir, styleImport.source);
  if (!stylePath.endsWith('.ts') && !stylePath.endsWith('.js')) {
    stylePath += '.ts';
  }

  if (!fs.existsSync(stylePath)) {
    // Try .js extension
    stylePath = stylePath.replace(/\.ts$/, '.js');
    if (!fs.existsSync(stylePath)) {
      return result;
    }
  }

  result.filePath = stylePath;

  // Parse style file
  const code = fs.readFileSync(stylePath, 'utf8');
  const ast = parser.parse(code, {
    sourceType: 'module',
    plugins: ['typescript'],
  });

  traverse.default(ast, {
    VariableDeclarator(path) {
      // Look for StyleSheet.create()
      if (
        t.isCallExpression(path.node.init) &&
        t.isMemberExpression(path.node.init.callee) &&
        path.node.init.callee.object.name === 'StyleSheet' &&
        path.node.init.callee.property.name === 'create'
      ) {
        const styleObject = path.node.init.arguments[0];
        if (t.isObjectExpression(styleObject)) {
          const styleName = path.node.id.name;
          result.styles[styleName] = {};

          styleObject.properties.forEach(prop => {
            if (t.isObjectProperty(prop)) {
              const key = prop.key.name;
              const value = extractObjectExpression(prop.value);
              result.styles[styleName][key] = value;
            }
          });
        }
      }
    },
  });

  return result;
}

