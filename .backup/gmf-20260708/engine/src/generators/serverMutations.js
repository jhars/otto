import { pascalCase, camelCase } from 'change-case';
import { getGraphQLType } from '../utils/typeMapper.js';

/**
 * Generate GraphQL mutation definitions
 * @param {string} entityName - Name of the entity
 * @param {Array} fields - Field definitions
 * @returns {string} GraphQL mutation definitions
 */
export function generateServerMutations(entityName, fields) {
  const typeName = pascalCase(entityName);
  const createMutation = `create${typeName}`;
  const updateMutation = `update${typeName}`;
  const deleteMutation = `delete${typeName}`;

  // Generate input fields (exclude auto-generated fields like id for create)
  const createFields = fields
    .filter(f => !f.isPrimaryKey)
    .map(f => `${f.name}: ${getGraphQLType(f.type)}${f.nullable ? '' : '!'}`)
    .join(', ');

  const updateFields = fields
    .map(f => `${f.name}: ${getGraphQLType(f.type)}`)
    .join(', ');

  return `export const mutations = \`#graphql
  ${createMutation}(${createFields}): ${typeName}!
  ${updateMutation}(${updateFields}): ${typeName}!
  ${deleteMutation}(id: ID!): Boolean!
\`;
`;
}







