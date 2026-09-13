import { pascalCase } from 'change-case';
import { getSequelizeType } from '../utils/typeMapper.js';

/**
 * Generate a Sequelize model file
 * @param {string} entityName - Name of the entity
 * @param {Array} fields - Field definitions
 * @returns {Object} Model metadata
 */
export function generateModel(entityName, fields) {
  const modelName = pascalCase(entityName);
  const fileName = `${entityName.toLowerCase()}.js`;

  // Filter out primary key fields as they're handled automatically
  const modelFields = fields.filter(f => !f.isPrimaryKey || f.name !== 'id');

  const content = generateModelContent(modelName, modelFields);

  return {
    fileName,
    content,
    modelName
  };
}

/**
 * Generate model file content
 * @param {string} modelName - Model class name
 * @param {Array} fields - Field definitions
 * @returns {string} Model file content
 */
function generateModelContent(modelName, fields) {
  const fieldDefinitions = generateModelFields(fields);
  
  return `'use strict';
const {
  Model
} = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class ${modelName} extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The \`models/index\` file will call this method automatically.
     */
    static associate(models) {
      // define association here
      // Example:
      // ${modelName}.belongsTo(models.User, { foreignKey: 'userId' });
    }
  }

  ${modelName}.init({
${fieldDefinitions}
  }, {
    sequelize,
    modelName: '${modelName}',
  });

  return ${modelName};
};
`;
}

/**
 * Generate field definitions for model
 * @param {Array} fields - Field definitions
 * @returns {string} Field definitions code
 */
function generateModelFields(fields) {
  const fieldDefs = fields.map(field => {
    const sequelizeType = getSequelizeType(field.type);
    let fieldDef = `    ${field.name}: `;

    if (field.enumValues || field.references || field.defaultValue) {
      // Complex field definition
      const parts = [];
      
      if (field.enumValues) {
        const values = field.enumValues.map(v => `"${v}"`).join(', ');
        parts.push(`type: DataTypes.ENUM(${values})`);
      } else {
        parts.push(`type: DataTypes.${sequelizeType}`);
      }

      if (!field.nullable) {
        parts.push(`allowNull: false`);
      }

      if (field.defaultValue) {
        if (typeof field.defaultValue === 'string') {
          parts.push(`defaultValue: '${field.defaultValue}'`);
        } else {
          parts.push(`defaultValue: ${field.defaultValue}`);
        }
      }

      fieldDef += '{\n      ' + parts.join(',\n      ') + '\n    }';
    } else {
      // Simple field definition
      fieldDef += `DataTypes.${sequelizeType}`;
    }

    return fieldDef;
  });

  return fieldDefs.join(',\n');
}




