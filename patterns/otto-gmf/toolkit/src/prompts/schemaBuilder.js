import inquirer from 'inquirer';
import chalk from 'chalk';
import Table from 'cli-table3';
import { 
  getAvailableTypes, 
  requiresEnumValues, 
  isPrimaryKey,
  isForeignKey 
} from '../utils/typeMapper.js';

/**
 * Interactive schema builder
 * @param {string} entityName - Name of the entity/table
 * @returns {Promise<Array>} Array of field definitions
 */
export async function buildSchema(entityName) {
  console.log(chalk.cyan(`\n📋 Define the "${entityName}" table schema:\n`));

  const fields = [];
  let addingFields = true;

  while (addingFields) {
    const field = await promptForField(fields);
    fields.push(field);

    // Show current schema
    displaySchema(fields);

    // Ask if they want to add more fields
    const { addAnother } = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'addAnother',
        message: 'Add another field?',
        default: fields.length < 3 // Default to yes for first few fields
      }
    ]);

    addingFields = addAnother;
  }

  // Final confirmation
  console.log(chalk.yellow('\n📊 Final Schema Preview:'));
  displaySchema(fields);

  const { confirm } = await inquirer.prompt([
    {
      type: 'confirm',
      name: 'confirm',
      message: 'Confirm and generate?',
      default: true
    }
  ]);

  if (!confirm) {
    console.log(chalk.red('❌ Schema cancelled'));
    process.exit(0);
  }

  return fields;
}

/**
 * Prompt for a single field definition
 * @param {Array} existingFields - Already defined fields
 * @returns {Promise<Object>} Field definition
 */
async function promptForField(existingFields) {
  const hasPrimaryKey = existingFields.some(f => f.isPrimaryKey);

  // Field name
  const { fieldName } = await inquirer.prompt([
    {
      type: 'input',
      name: 'fieldName',
      message: 'Field name:',
      validate: (input) => {
        if (!input) return 'Field name is required';
        if (!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(input)) {
          return 'Field name must start with a letter and contain only letters, numbers, and underscores';
        }
        if (existingFields.some(f => f.name === input)) {
          return 'Field name already exists';
        }
        return true;
      }
    }
  ]);

  // Filter types based on whether we already have a primary key
  const availableTypes = getAvailableTypes().filter(type => {
    if (hasPrimaryKey && isPrimaryKey(type)) {
      return false; // Hide primary key types if we already have one
    }
    return true;
  });

  // Field type
  const { fieldType } = await inquirer.prompt([
    {
      type: 'list',
      name: 'fieldType',
      message: 'Field type:',
      choices: availableTypes,
      pageSize: 15
    }
  ]);

  const field = {
    name: fieldName,
    type: fieldType,
    nullable: false,
    defaultValue: null,
    isPrimaryKey: isPrimaryKey(fieldType),
    isForeignKey: isForeignKey(fieldType)
  };

  // If it's an enum, ask for values
  if (requiresEnumValues(fieldType)) {
    const { enumValues } = await inquirer.prompt([
      {
        type: 'input',
        name: 'enumValues',
        message: 'Enum values (comma-separated):',
        validate: (input) => {
          if (!input) return 'At least one enum value is required';
          return true;
        }
      }
    ]);
    field.enumValues = enumValues.split(',').map(v => v.trim());
  }

  // If it's a foreign key, ask for reference
  if (isForeignKey(fieldType)) {
    const { referenceTable, referenceColumn } = await inquirer.prompt([
      {
        type: 'input',
        name: 'referenceTable',
        message: 'Referenced table name:',
        default: 'Users',
        validate: (input) => input ? true : 'Reference table is required'
      },
      {
        type: 'input',
        name: 'referenceColumn',
        message: 'Referenced column name:',
        default: 'id',
        validate: (input) => input ? true : 'Reference column is required'
      }
    ]);
    field.references = {
      model: referenceTable,
      key: referenceColumn
    };
  }

  // Nullable (only if not a primary key)
  if (!field.isPrimaryKey) {
    const { nullable } = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'nullable',
        message: 'Allow null?',
        default: false
      }
    ]);
    field.nullable = nullable;

    // Default value (only if nullable or not required)
    const { hasDefault } = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'hasDefault',
        message: 'Set a default value?',
        default: false
      }
    ]);

    if (hasDefault) {
      const { defaultValue } = await inquirer.prompt([
        {
          type: 'input',
          name: 'defaultValue',
          message: 'Default value:',
          validate: (input) => input ? true : 'Default value cannot be empty'
        }
      ]);
      field.defaultValue = defaultValue;
    }
  }

  return field;
}

/**
 * Display current schema in a table
 * @param {Array} fields - Field definitions
 */
function displaySchema(fields) {
  const table = new Table({
    head: ['Field', 'Type', 'Nullable', 'Default'],
    colWidths: [20, 20, 10, 15]
  });

  fields.forEach(field => {
    table.push([
      field.isPrimaryKey ? chalk.yellow(`${field.name} (PK)`) : field.name,
      field.isForeignKey ? chalk.cyan(`${field.type} (FK)`) : field.type,
      field.nullable ? 'Yes' : 'No',
      field.defaultValue || '-'
    ]);
  });

  console.log(table.toString());
}

/**
 * Add fields to existing schema
 * @param {string} entityName - Name of the entity
 * @param {Array} existingFields - Existing field definitions
 * @returns {Promise<Array>} New fields to add
 */
export async function addFieldsToSchema(entityName, existingFields = []) {
  console.log(chalk.cyan(`\n➕ Add fields to "${entityName}" table:\n`));

  if (existingFields.length > 0) {
    console.log(chalk.gray('Existing fields:'));
    displaySchema(existingFields);
    console.log();
  }

  const newFields = [];
  let addingFields = true;

  while (addingFields) {
    const allFields = [...existingFields, ...newFields];
    const field = await promptForField(allFields);
    newFields.push(field);

    // Show updated schema
    displaySchema(allFields);

    // Ask if they want to add more fields
    const { addAnother } = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'addAnother',
        message: 'Add another field?',
        default: false
      }
    ]);

    addingFields = addAnother;
  }

  return newFields;
}







