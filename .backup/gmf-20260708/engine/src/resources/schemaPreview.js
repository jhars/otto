/**
 * Create schema preview resource
 * @param {SessionManager} sessionManager - Session manager instance
 * @returns {Object} Schema resource data
 */
export function createSchemaResource(sessionManager) {
  const session = sessionManager.getSession();

  // Format fields for display
  const formattedFields = session.schema.fields.map(field => {
    const display = {
      name: field.name,
      type: field.type,
      nullable: field.nullable,
      isPrimaryKey: field.isPrimaryKey,
      isForeignKey: field.isForeignKey,
    };

    if (field.defaultValue) {
      display.default = field.defaultValue;
    }

    if (field.enumValues) {
      display.enumValues = field.enumValues;
    }

    if (field.references) {
      display.references = field.references;
    }

    return display;
  });

  return {
    tableName: session.schema.tableName,
    entityName: session.feature.entityName,
    fields: formattedFields,
    fieldCount: session.schema.fields.length,
    confirmed: session.schema.confirmed,
    hasPrimaryKey: session.schema.fields.some(f => f.isPrimaryKey),
    foreignKeys: session.schema.fields
      .filter(f => f.isForeignKey)
      .map(f => ({
        field: f.name,
        references: f.references,
      })),
    enums: session.schema.fields
      .filter(f => f.enumValues)
      .map(f => ({
        field: f.name,
        values: f.enumValues,
      })),
  };
}







