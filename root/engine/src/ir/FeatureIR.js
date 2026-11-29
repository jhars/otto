/**
 * FeatureIR — the framework-neutral intermediate representation.
 *
 * The engine's agnostic tools populate this structure; adapters read it to emit
 * stack-specific code. Nothing here mentions GraphQL, Sequelize, React Native,
 * Angular, etc. Field types are abstract tokens (see IR_FIELD_TYPES) that each
 * adapter maps to its own concrete types.
 */

export const IR_FIELD_TYPES = [
  'ID_UUID',
  'ID_INT_AUTO',
  'STRING',
  'TEXT',
  'INT',
  'FLOAT',
  'BOOLEAN',
  'DATE',
  'ENUM',
  'JSON',
  'FK_UUID',
  'FK_INT',
];

export const IR_ACTIONS = ['new_feature', 'extend', 'add_column', 'design_only'];

/** Roles a feature can target, aligned with the folder taxonomy. */
export const IR_ROLES = ['client', 'server', 'webApps'];

export class FeatureIR {
  constructor(init = {}) {
    this.feature = {
      name: init.name || null,
      entityName: init.entityName || null,
      description: init.description || null,
      action: init.action || null,
      role: init.role || null, // primary role slot this feature targets
    };
    this.schema = {
      tableName: init.tableName || null,
      fields: [],
      relationships: [],
      confirmed: false,
    };
    this.components = []; // [{ name, role, source: 'design'|'manual' }]
    this.design = { source: null, ref: null, extracted: null };
  }

  setFeature({ name, entityName, description, role }) {
    if (name !== undefined) this.feature.name = name;
    if (entityName !== undefined) this.feature.entityName = entityName;
    if (description !== undefined) this.feature.description = description;
    if (role !== undefined) this.feature.role = role;
    if (!this.feature.entityName && this.feature.name) this.feature.entityName = this.feature.name;
    return this.feature;
  }

  setAction(action) {
    if (!IR_ACTIONS.includes(action)) {
      throw new Error(`Unknown action "${action}". Valid: ${IR_ACTIONS.join(', ')}`);
    }
    this.feature.action = action;
    return this.feature;
  }

  addField(field) {
    if (!field || !field.name) throw new Error('field.name is required');
    const type = String(field.type || '').toUpperCase().replace(/[()\s]/g, '_').replace(/_+/g, '_').replace(/_$/, '');
    const normalizedType = normalizeType(field.type);
    if (!IR_FIELD_TYPES.includes(normalizedType)) {
      throw new Error(
        `Unknown field type "${field.type}". Valid IR types: ${IR_FIELD_TYPES.join(', ')}`
      );
    }
    if (this.schema.confirmed) {
      throw new Error('Schema is confirmed; clear or start a new feature to modify fields.');
    }
    const entry = {
      name: field.name,
      type: normalizedType,
      nullable: field.nullable !== false, // default nullable true unless explicitly false
      enumValues: field.enumValues || null,
      references: field.references || null, // { model, key }
      note: field.note || null,
    };
    // replace if same name
    const idx = this.schema.fields.findIndex((f) => f.name === entry.name);
    if (idx >= 0) this.schema.fields[idx] = entry;
    else this.schema.fields.push(entry);
    return entry;
  }

  addRelationship(rel) {
    if (!rel || !rel.type || !rel.target) throw new Error('relationship requires { type, target }');
    this.schema.relationships.push({
      type: rel.type, // 'belongsTo' | 'hasMany' | 'hasOne' | 'belongsToMany'
      target: rel.target,
      as: rel.as || null,
      foreignKey: rel.foreignKey || null,
    });
    return this.schema.relationships;
  }

  confirmSchema() {
    if (this.schema.fields.length === 0) {
      throw new Error('Cannot confirm an empty schema. Add at least one field.');
    }
    this.schema.confirmed = true;
    return this.schema;
  }

  /** Merge design-link / extract fields. `tree` is the stack-neutral Design IR. */
  setDesign(partial = {}) {
    this.design = { ...this.design, ...partial };
    return this.design;
  }

  toJSON() {
    return {
      feature: this.feature,
      schema: this.schema,
      components: this.components,
      design: this.design,
    };
  }

  static from(json) {
    const ir = new FeatureIR();
    if (!json) return ir;
    ir.feature = { ...ir.feature, ...(json.feature || {}) };
    ir.schema = { ...ir.schema, ...(json.schema || {}) };
    ir.components = json.components || [];
    ir.design = { ...ir.design, ...(json.design || {}) };
    return ir;
  }
}

/** Map friendly type strings (e.g. "Foreign Key (UUID)", "ID (UUID)") to IR tokens. */
export function normalizeType(input) {
  if (!input) return '';
  const s = String(input).trim().toLowerCase();
  const table = {
    'id (uuid)': 'ID_UUID',
    'id_uuid': 'ID_UUID',
    'uuid': 'ID_UUID',
    'id (int auto)': 'ID_INT_AUTO',
    'id_int_auto': 'ID_INT_AUTO',
    'string': 'STRING',
    'text': 'TEXT',
    'int': 'INT',
    'integer': 'INT',
    'float': 'FLOAT',
    'decimal': 'FLOAT',
    'boolean': 'BOOLEAN',
    'bool': 'BOOLEAN',
    'date': 'DATE',
    'datetime': 'DATE',
    'enum': 'ENUM',
    'json': 'JSON',
    'foreign key (uuid)': 'FK_UUID',
    'fk_uuid': 'FK_UUID',
    'foreign key (int)': 'FK_INT',
    'fk_int': 'FK_INT',
  };
  if (table[s]) return table[s];
  // Already an IR token?
  const upper = String(input).trim().toUpperCase();
  if (IR_FIELD_TYPES.includes(upper)) return upper;
  return upper;
}
