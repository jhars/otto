import { pascalCase } from 'change-case';
import { getGraphQLType } from '../utils/typeMapper.js';

/**
 * Generate GraphQL type definitions
 * @param {string} entityName - Name of the entity
 * @param {Array} fields - Field definitions
 * @returns {string} GraphQL type definitions
 */
export function generateServerTypes(entityName, fields) {
  const typeName = pascalCase(entityName);
  const fieldDefs = fields.map(field => generateGraphQLField(field)).join('\n    ');

  return `export const types = \`#graphql
  type ${typeName} {
    ${fieldDefs}
  }
\`;
`;
}

/**
 * Generate GraphQL field definition
 * @param {Object} field - Field definition
 * @returns {string} GraphQL field
 */
function generateGraphQLField(field) {
  const graphqlType = getGraphQLType(field.type);
  const nullable = field.nullable ? '' : '!';
  
  if (field.enumValues) {
    // For enum types, we need to reference the enum type name
    const enumTypeName = pascalCase(field.name);
    return `${field.name}: ${enumTypeName}${nullable}`;
  }
  
  return `${field.name}: ${graphqlType}${nullable}`;
}

/**
 * Generate enum type definitions if needed
 * @param {Array} fields - Field definitions
 * @returns {string} Enum type definitions
 */
export function generateEnumTypes(fields) {
  const enumFields = fields.filter(f => f.enumValues);
  
  if (enumFields.length === 0) {
    return '';
  }

  return enumFields.map(field => {
    const enumTypeName = pascalCase(field.name);
    const values = field.enumValues.map(v => `    ${v.toUpperCase()}`).join('\n');
    
    return `  enum ${enumTypeName} {
${values}
  }`;
  }).join('\n\n');
}

