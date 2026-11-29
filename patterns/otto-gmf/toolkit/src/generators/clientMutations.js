import { pascalCase, camelCase, constantCase } from 'change-case';
import { getGraphQLType } from '../utils/typeMapper.js';

/**
 * Generate client GraphQL mutation definitions
 * @param {string} entityName - Name of the entity
 * @param {Array} fields - Field definitions
 * @returns {string} Client mutation code
 */
export function generateClientMutations(entityName, fields) {
  const typeName = pascalCase(entityName);
  const createMutation = `create${typeName}`;
  const updateMutation = `update${typeName}`;
  const deleteMutation = `delete${typeName}`;
  const createMutationConstant = constantCase(createMutation);
  const updateMutationConstant = constantCase(updateMutation);
  const deleteMutationConstant = constantCase(deleteMutation);

  const createVariables = generateMutationVariables(fields, true);
  const updateVariables = generateMutationVariables(fields, false);
  const createParams = generateMutationParams(fields, true);
  const updateParams = generateMutationParams(fields, false);
  const fieldSelections = generateFieldSelections(fields);

  return `
// Mutation: Create ${entityName}
export const ${createMutationConstant} = gql\`
  mutation ${pascalCase(createMutation)}(${createVariables}) {
    ${createMutation}(${createParams}) {
${fieldSelections}
    }
  }
\`;

// Mutation: Update ${entityName}
export const ${updateMutationConstant} = gql\`
  mutation ${pascalCase(updateMutation)}(${updateVariables}) {
    ${updateMutation}(${updateParams}) {
${fieldSelections}
    }
  }
\`;

// Mutation: Delete ${entityName}
export const ${deleteMutationConstant} = gql\`
  mutation ${pascalCase(deleteMutation)}($id: ID!) {
    ${deleteMutation}(id: $id)
  }
\`;
`;
}

/**
 * Generate mutation variables
 * @param {Array} fields - Field definitions
 * @param {boolean} isCreate - Whether this is for create mutation
 * @returns {string} Mutation variables
 */
function generateMutationVariables(fields, isCreate) {
  const variables = fields
    .filter(f => !isCreate || !f.isPrimaryKey)
    .map(f => {
      const nullable = isCreate ? (f.nullable ? '' : '!') : '';
      return `$${f.name}: ${getGraphQLType(f.type)}${nullable}`;
    });
  
  return variables.join(', ');
}

/**
 * Generate mutation parameters
 * @param {Array} fields - Field definitions
 * @param {boolean} isCreate - Whether this is for create mutation
 * @returns {string} Mutation parameters
 */
function generateMutationParams(fields, isCreate) {
  const params = fields
    .filter(f => !isCreate || !f.isPrimaryKey)
    .map(f => `${f.name}: $${f.name}`);
  
  return params.join(', ');
}

/**
 * Generate field selections for mutation response
 * @param {Array} fields - Field definitions
 * @returns {string} Field selections
 */
function generateFieldSelections(fields) {
  return fields.map(field => `      ${field.name}`).join('\n');
}







