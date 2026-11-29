/**
 * Type mapping utilities for converting between different type systems
 */

export const TYPE_MAPPINGS = {
  'ID (UUID)': {
    sequelize: 'UUID',
    graphql: 'ID',
    typescript: 'string',
    defaultValue: 'UUIDV4',
    isPrimaryKey: true
  },
  'Int (PK)': {
    sequelize: 'INTEGER',
    graphql: 'Int',
    typescript: 'number',
    defaultValue: null,
    isPrimaryKey: true,
    autoIncrement: true
  },
  'String': {
    sequelize: 'STRING',
    graphql: 'String',
    typescript: 'string',
    defaultValue: null
  },
  'Int': {
    sequelize: 'INTEGER',
    graphql: 'Int',
    typescript: 'number',
    defaultValue: null
  },
  'Float': {
    sequelize: 'FLOAT',
    graphql: 'Float',
    typescript: 'number',
    defaultValue: null
  },
  'Boolean': {
    sequelize: 'BOOLEAN',
    graphql: 'Boolean',
    typescript: 'boolean',
    defaultValue: null
  },
  'Date': {
    sequelize: 'DATE',
    graphql: 'Date',
    typescript: 'Date',
    defaultValue: null
  },
  'Enum': {
    sequelize: 'ENUM',
    graphql: 'enum',
    typescript: 'enum',
    defaultValue: null,
    requiresValues: true
  },
  'Foreign Key (Int)': {
    sequelize: 'INTEGER',
    graphql: 'Int',
    typescript: 'number',
    defaultValue: null,
    isForeignKey: true
  },
  'Foreign Key (UUID)': {
    sequelize: 'UUID',
    graphql: 'ID',
    typescript: 'string',
    defaultValue: null,
    isForeignKey: true
  }
};

/**
 * Get all available field types for prompts
 * @returns {Array<string>} Array of type names
 */
export function getAvailableTypes() {
  return Object.keys(TYPE_MAPPINGS);
}

/**
 * Get Sequelize type for a given user input type
 * @param {string} userType - User-selected type
 * @returns {string} Sequelize type
 */
export function getSequelizeType(userType) {
  return TYPE_MAPPINGS[userType]?.sequelize || 'STRING';
}

/**
 * Get GraphQL type for a given user input type
 * @param {string} userType - User-selected type
 * @returns {string} GraphQL type
 */
export function getGraphQLType(userType) {
  return TYPE_MAPPINGS[userType]?.graphql || 'String';
}

/**
 * Get TypeScript type for a given user input type
 * @param {string} userType - User-selected type
 * @returns {string} TypeScript type
 */
export function getTypeScriptType(userType) {
  return TYPE_MAPPINGS[userType]?.typescript || 'string';
}

/**
 * Check if type requires enum values
 * @param {string} userType - User-selected type
 * @returns {boolean}
 */
export function requiresEnumValues(userType) {
  return TYPE_MAPPINGS[userType]?.requiresValues || false;
}

/**
 * Check if type is a primary key
 * @param {string} userType - User-selected type
 * @returns {boolean}
 */
export function isPrimaryKey(userType) {
  return TYPE_MAPPINGS[userType]?.isPrimaryKey || false;
}

/**
 * Check if type is a foreign key
 * @param {string} userType - User-selected type
 * @returns {boolean}
 */
export function isForeignKey(userType) {
  return TYPE_MAPPINGS[userType]?.isForeignKey || false;
}

/**
 * Get default value for a type
 * @param {string} userType - User-selected type
 * @returns {string|null}
 */
export function getDefaultValue(userType) {
  return TYPE_MAPPINGS[userType]?.defaultValue || null;
}

/**
 * Check if type supports auto-increment
 * @param {string} userType - User-selected type
 * @returns {boolean}
 */
export function supportsAutoIncrement(userType) {
  return TYPE_MAPPINGS[userType]?.autoIncrement || false;
}







