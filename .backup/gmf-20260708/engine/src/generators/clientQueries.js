import { pascalCase, camelCase, constantCase } from 'change-case';
import pluralize from 'pluralize';
import { getGraphQLType } from '../utils/typeMapper.js';

/**
 * Generate client GraphQL query definitions
 * @param {string} entityName - Name of the entity
 * @param {Array} fields - Field definitions
 * @returns {string} Client query code
 */
export function generateClientQueries(entityName, fields) {
  const typeName = pascalCase(entityName);
  const singleQuery = camelCase(entityName);
  const pluralQuery = camelCase(pluralize(entityName));
  const singleQueryConstant = constantCase(`get_${entityName}`);
  const pluralQueryConstant = constantCase(`get_all_${pluralize(entityName)}`);

  const fieldSelections = generateFieldSelections(fields);

  return `
// Query: Get single ${entityName} by ID
export const ${singleQueryConstant} = gql\`
  query ${pascalCase(singleQuery)}($id: ID!) {
    ${singleQuery}(id: $id) {
${fieldSelections}
    }
  }
\`;

// Query: Get all ${pluralize(entityName)}
export const ${pluralQueryConstant} = gql\`
  query ${pascalCase(pluralQuery)} {
    ${pluralQuery} {
${fieldSelections}
    }
  }
\`;
`;
}

/**
 * Generate field selections for query
 * @param {Array} fields - Field definitions
 * @returns {string} Field selections
 */
function generateFieldSelections(fields) {
  return fields.map(field => `      ${field.name}`).join('\n');
}







