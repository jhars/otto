import { pascalCase, camelCase } from 'change-case';
import pluralize from 'pluralize';

/**
 * Generate GraphQL query definitions
 * @param {string} entityName - Name of the entity
 * @param {Array} fields - Field definitions
 * @returns {string} GraphQL query definitions
 */
export function generateServerQueries(entityName) {
  const typeName = pascalCase(entityName);
  const singleQuery = camelCase(entityName);
  const pluralQuery = camelCase(pluralize(entityName));
  const idField = 'id'; // Assume 'id' for now

  return `export const queries = \`#graphql
  ${singleQuery}(${idField}: ID!): ${typeName}
  ${pluralQuery}: [${typeName}]
\`;
`;
}







