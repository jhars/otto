import pluralize from 'pluralize';
import { pascalCase } from 'change-case';

/**
 * Create schema building tool definitions
 * @returns {Array} Array of tool definitions
 */
export function createSchemaTools() {
  return [
    {
      name: 'gql_add_schema_field',
      description: 'Add a field to the schema being built. Call this multiple times to build up the complete schema. Each field needs a name, type, and optionally: nullable, default value, enum values, or foreign key reference.',
      inputSchema: {
        type: 'object',
        properties: {
          name: {
            type: 'string',
            description: 'Field name (e.g., "title", "userId", "status")',
          },
          type: {
            type: 'string',
            enum: [
              'ID (UUID)',
              'ID (Int Auto)',
              'String',
              'Int',
              'Float',
              'Boolean',
              'Date',
              'Enum',
              'Foreign Key (UUID)',
              'Foreign Key (Int)',
            ],
            description: 'Field type',
          },
          nullable: {
            type: 'boolean',
            description: 'Whether field can be null',
            default: false,
          },
          defaultValue: {
            type: 'string',
            description: 'Default value for field (optional)',
          },
          enumValues: {
            type: 'array',
            items: { type: 'string' },
            description: 'For Enum type: array of enum values (e.g., ["PENDING", "ACTIVE", "COMPLETED"])',
          },
          references: {
            type: 'object',
            properties: {
              model: {
                type: 'string',
                description: 'Referenced table name (e.g., "Users")',
              },
              key: {
                type: 'string',
                description: 'Referenced column name (e.g., "id")',
              },
            },
            description: 'For Foreign Key type: reference definition',
          },
        },
        required: ['name', 'type'],
      },
    },
    {
      name: 'gql_preview_schema',
      description: 'Preview the current schema being built. Shows all fields with their types and constraints in a readable format.',
      inputSchema: {
        type: 'object',
        properties: {},
      },
    },
    {
      name: 'gql_confirm_schema',
      description: 'Confirm and lock the schema. After this, you can proceed to code generation. The schema cannot be modified after confirmation without starting over.',
      inputSchema: {
        type: 'object',
        properties: {
          confirm: {
            type: 'boolean',
            description: 'Confirmation flag (must be true)',
          },
        },
        required: ['confirm'],
      },
    },
  ];
}

/**
 * Validate field definition
 * @param {Object} field - Field definition
 * @param {Array} existingFields - Existing fields in schema
 * @returns {Object} Validation result
 */
function validateField(field, existingFields) {
  const errors = [];

  // Check field name format
  if (!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(field.name)) {
    errors.push('Field name must start with a letter and contain only letters, numbers, and underscores');
  }

  // Check for duplicate field names
  if (existingFields.some(f => f.name === field.name)) {
    errors.push(`Field "${field.name}" already exists in schema`);
  }

  // Check primary key constraint
  const isPrimaryKey = field.type.includes('ID');
  const hasPrimaryKey = existingFields.some(f => f.type.includes('ID'));
  if (isPrimaryKey && hasPrimaryKey) {
    errors.push('Schema already has a primary key field');
  }

  // Validate enum values
  if (field.type === 'Enum' && (!field.enumValues || field.enumValues.length === 0)) {
    errors.push('Enum type requires enumValues array');
  }

  // Validate foreign key reference
  if (field.type.includes('Foreign Key') && !field.references) {
    errors.push('Foreign Key type requires references object with model and key');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Format schema for display
 * @param {Array} fields - Schema fields
 * @returns {string} Formatted schema table
 */
function formatSchemaTable(fields) {
  if (fields.length === 0) {
    return 'No fields defined yet';
  }

  const rows = fields.map(field => {
    const isPK = field.type.includes('ID');
    const isFK = field.type.includes('Foreign Key');
    
    let typeDisplay = field.type;
    if (isFK && field.references) {
      typeDisplay += ` → ${field.references.model}.${field.references.key}`;
    }
    if (field.enumValues) {
      typeDisplay += ` [${field.enumValues.join(', ')}]`;
    }

    return {
      name: isPK ? `${field.name} (PK)` : field.name,
      type: isFK ? typeDisplay : typeDisplay,
      nullable: field.nullable ? 'Yes' : 'No',
      default: field.defaultValue || '-',
    };
  });

  return rows;
}

/**
 * Handle schema tool calls
 * @param {string} name - Tool name
 * @param {Object} args - Tool arguments
 * @param {Object} context - Server context
 * @returns {Promise<Object>} Tool result
 */
export async function handleSchemaTool(name, args, context) {
  const { sessionManager } = context;

  switch (name) {
    case 'gql_add_schema_field': {
      const session = sessionManager.getSession();

      if (!session.feature.entityName) {
        return {
          success: false,
          error: 'No entity set. Call gql_start_feature first.',
        };
      }

      if (session.schema.confirmed) {
        return {
          success: false,
          error: 'Schema is already confirmed. Use gql_clear_session to start over.',
        };
      }

      // Build field object
      const field = {
        name: args.name,
        type: args.type,
        nullable: args.nullable ?? false,
        defaultValue: args.defaultValue || null,
        isPrimaryKey: args.type.includes('ID'),
        isForeignKey: args.type.includes('Foreign Key'),
      };

      if (args.enumValues) {
        field.enumValues = args.enumValues;
      }

      if (args.references) {
        field.references = args.references;
      }

      // Validate field
      const validation = validateField(field, session.schema.fields);
      if (!validation.valid) {
        return {
          success: false,
          errors: validation.errors,
          currentSchema: formatSchemaTable(session.schema.fields),
        };
      }

      // Add field to schema
      session.schema.fields.push(field);
      
      // Set table name if not set
      if (!session.schema.tableName) {
        session.schema.tableName = pluralize(pascalCase(session.feature.entityName));
      }

      sessionManager.updateSession({
        schema: session.schema,
      });

      return {
        success: true,
        field,
        message: `Field "${args.name}" added to schema`,
        currentSchema: formatSchemaTable(session.schema.fields),
        nextStep: 'Add more fields with gql_add_schema_field, or confirm with gql_confirm_schema',
      };
    }

    case 'gql_preview_schema': {
      const session = sessionManager.getSession();

      if (session.schema.fields.length === 0) {
        return {
          success: true,
          message: 'No fields defined yet',
          nextStep: 'Add fields with gql_add_schema_field',
        };
      }

      return {
        success: true,
        tableName: session.schema.tableName,
        entityName: session.feature.entityName,
        fields: session.schema.fields,
        formattedSchema: formatSchemaTable(session.schema.fields),
        fieldCount: session.schema.fields.length,
        confirmed: session.schema.confirmed,
      };
    }

    case 'gql_confirm_schema': {
      if (!args.confirm) {
        return {
          success: false,
          error: 'Confirmation required. Set confirm: true to lock schema.',
        };
      }

      const session = sessionManager.getSession();

      if (session.schema.fields.length === 0) {
        return {
          success: false,
          error: 'Cannot confirm empty schema. Add fields first.',
        };
      }

      // Check for primary key
      const hasPrimaryKey = session.schema.fields.some(f => f.isPrimaryKey);
      if (!hasPrimaryKey) {
        return {
          success: false,
          error: 'Schema must have a primary key (ID field)',
          suggestion: 'Add an ID field with type "ID (UUID)" or "ID (Int Auto)"',
        };
      }

      sessionManager.updateSession({
        schema: {
          ...session.schema,
          confirmed: true,
        },
        currentStep: 'figma',
      });

      return {
        success: true,
        message: 'Schema confirmed and locked',
        schema: session.schema,
        nextStep: session.feature.action === 'figma_only'
          ? 'Set Figma URL with gql_set_figma or proceed to gql_generate_all'
          : 'Optionally set Figma with gql_set_figma, or proceed to gql_generate_all',
      };
    }

    default:
      throw new Error(`Unknown schema tool: ${name}`);
  }
}

