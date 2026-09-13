import { pascalCase, kebabCase } from 'change-case';
import { getSequelizeType, getDefaultValue } from '../utils/typeMapper.js';

/**
 * Generate a Sequelize migration file
 * @param {string} entityName - Name of the entity
 * @param {Array} fields - Field definitions
 * @param {Object} options - Generation options
 * @returns {Object} Migration metadata
 */
export function generateMigration(entityName, fields, options = {}) {
  const { action = 'create' } = options;
  const tableName = pascalCase(entityName) + 's'; // Pluralize with 's'
  const timestamp = generateTimestamp();
  const fileName = `${timestamp}-${action}-${kebabCase(tableName)}.js`;

  let content;

  if (action === 'create') {
    content = generateCreateTableMigration(tableName, fields);
  } else if (action === 'addColumns') {
    content = generateAddColumnsMigration(tableName, fields);
  }

  return {
    fileName,
    content,
    tableName
  };
}

/**
 * Generate timestamp for migration filename
 * @returns {string} Timestamp in format YYYYMMDDHHMMSS
 */
function generateTimestamp() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const hour = String(now.getHours()).padStart(2, '0');
  const minute = String(now.getMinutes()).padStart(2, '0');
  const second = String(now.getSeconds()).padStart(2, '0');
  
  return `${year}${month}${day}${hour}${minute}${second}`;
}

/**
 * Generate CREATE TABLE migration
 * @param {string} tableName - Table name
 * @param {Array} fields - Field definitions
 * @returns {string} Migration file content
 */
function generateCreateTableMigration(tableName, fields) {
  const fieldDefinitions = fields.map(field => generateFieldDefinition(field)).join(',\n      ');

  return `'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('${tableName}', {
      ${fieldDefinitions},
      createdAt: {
        allowNull: false,
        type: Sequelize.DATE
      },
      updatedAt: {
        allowNull: false,
        type: Sequelize.DATE
      }
    });
  },
  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('${tableName}');
  }
};
`;
}

/**
 * Generate ADD COLUMNS migration
 * @param {string} tableName - Table name
 * @param {Array} fields - Field definitions
 * @returns {string} Migration file content
 */
function generateAddColumnsMigration(tableName, fields) {
  const upCommands = fields.map(field => {
    const fieldDef = generateFieldDefinition(field);
    const lines = fieldDef.split('\n').map(line => '      ' + line).join('\n');
    return `    await queryInterface.addColumn('${tableName}', '${field.name}', {\n${lines}\n    });`;
  }).join('\n');

  const downCommands = fields.map(field => 
    `    await queryInterface.removeColumn('${tableName}', '${field.name}');`
  ).join('\n');

  return `'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
${upCommands}
  },
  async down(queryInterface, Sequelize) {
${downCommands}
  }
};
`;
}

/**
 * Generate field definition for migration
 * @param {Object} field - Field definition
 * @returns {string} Field definition code
 */
function generateFieldDefinition(field) {
  const sequelizeType = getSequelizeType(field.type);
  const lines = [];

  lines.push(`${field.name}: {`);

  // Type
  if (field.enumValues) {
    const values = field.enumValues.map(v => `"${v}"`).join(', ');
    lines.push(`  type: Sequelize.ENUM(${values}),`);
  } else {
    lines.push(`  type: Sequelize.${sequelizeType},`);
  }

  // Primary key
  if (field.isPrimaryKey) {
    lines.push(`  primaryKey: true,`);
  }

  // Allow null
  lines.push(`  allowNull: ${field.nullable},`);

  // Default value
  const defaultVal = field.defaultValue || getDefaultValue(field.type);
  if (defaultVal) {
    if (defaultVal === 'UUIDV4') {
      lines.push(`  defaultValue: Sequelize.UUIDV4`);
    } else if (typeof defaultVal === 'string') {
      lines.push(`  defaultValue: '${defaultVal}'`);
    } else {
      lines.push(`  defaultValue: ${defaultVal}`);
    }
  }

  // Foreign key reference
  if (field.references) {
    if (lines[lines.length - 1].endsWith(',')) {
      lines[lines.length - 1] = lines[lines.length - 1].slice(0, -1);
    }
    lines.push('},');
    lines.push(`onUpdate: 'CASCADE',`);
    lines.push(`onDelete: 'CASCADE',`);
    lines.push(`references: {`);
    lines.push(`  model: '${field.references.model}',`);
    lines.push(`  key: '${field.references.key}'`);
    lines.push(`}`);
  } else {
    // Remove trailing comma from last property
    if (lines[lines.length - 1].endsWith(',')) {
      lines[lines.length - 1] = lines[lines.length - 1].slice(0, -1);
    }
    lines.push('}');
  }

  return lines.join('\n      ');
}

