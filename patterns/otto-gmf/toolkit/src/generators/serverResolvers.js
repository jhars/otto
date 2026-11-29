import { pascalCase, camelCase } from 'change-case';
import pluralize from 'pluralize';

/**
 * Generate GraphQL resolver implementations (skeleton)
 * @param {string} entityName - Name of the entity
 * @param {string} modelName - Sequelize model name
 * @param {Array} fields - Field definitions
 * @returns {string} Resolver implementations
 */
export function generateServerResolvers(entityName, modelName) {
  const typeName = pascalCase(entityName);
  const singleQuery = camelCase(entityName);
  const pluralQuery = camelCase(pluralize(entityName));
  const createMutation = `create${typeName}`;
  const updateMutation = `update${typeName}`;
  const deleteMutation = `delete${typeName}`;

  return `import { types } from './types';

const queries = {
  ${singleQuery}: async (_root: any, args: { id: string }, { db }: any, _info: any) => {
    try {
      const ${camelCase(entityName)} = await db.${modelName}.findByPk(args.id);
      return ${camelCase(entityName)};
    } catch (error) {
      console.error('Error fetching ${entityName}:', error);
      throw error;
    }
  },
  ${pluralQuery}: async (_root: any, _args: any, { db }: any, _info: any) => {
    try {
      const ${camelCase(pluralize(entityName))} = await db.${modelName}.findAll();
      return ${camelCase(pluralize(entityName))};
    } catch (error) {
      console.error('Error fetching ${pluralize(entityName)}:', error);
      throw error;
    }
  },
};

const mutations = {
  ${createMutation}: async (_parent: any, args: any, { db }: any, _info: any) => {
    try {
      return await db.sequelize.transaction(async () => {
        const ${camelCase(entityName)} = await db.${modelName}.create({
          ...args,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        return ${camelCase(entityName)};
      });
    } catch (error) {
      console.error('Error creating ${entityName}:', error);
      throw error;
    }
  },
  ${updateMutation}: async (_parent: any, args: any, { db }: any, _info: any) => {
    try {
      return await db.sequelize.transaction(async () => {
        const ${camelCase(entityName)} = await db.${modelName}.findByPk(args.id);
        if (!${camelCase(entityName)}) {
          throw new Error('${typeName} not found');
        }
        await ${camelCase(entityName)}.update({
          ...args,
          updatedAt: new Date(),
        });
        return ${camelCase(entityName)};
      });
    } catch (error) {
      console.error('Error updating ${entityName}:', error);
      throw error;
    }
  },
  ${deleteMutation}: async (_parent: any, args: { id: string }, { db }: any, _info: any) => {
    try {
      return await db.sequelize.transaction(async () => {
        const ${camelCase(entityName)} = await db.${modelName}.findByPk(args.id);
        if (!${camelCase(entityName)}) {
          throw new Error('${typeName} not found');
        }
        await ${camelCase(entityName)}.destroy();
        return true;
      });
    } catch (error) {
      console.error('Error deleting ${entityName}:', error);
      throw error;
    }
  },
};

export const resolvers = {
  queries,
  mutations,
};
`;
}







