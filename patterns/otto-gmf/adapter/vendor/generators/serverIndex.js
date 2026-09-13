/**
 * Generate GraphQL module index file
 * @param {string} entityName - Name of the entity
 * @returns {string} Index file content
 */
export function generateServerIndex() {
  return `// @ts-nocheck
import { queries } from './queries';
import { mutations } from './mutations';
import { resolvers } from './resolvers';
import { types } from './types';

export const module = { queries, mutations, resolvers, types };
`;
}




