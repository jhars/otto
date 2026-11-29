/**
 * Otto Stack Adapter Contract
 * ---------------------------
 * The otto engine is language/framework/database agnostic. Everything that is
 * specific to a stack (GraphQL, React Native, Sequelize/Postgres, Angular, ...)
 * lives behind this contract, inside a pattern adapter (patterns/<pattern>/adapter).
 *
 * The engine builds a framework-neutral IR (see ../ir/FeatureIR.js) and then hands
 * it to the active adapter, which emits concrete files for its stack. This is the
 * seam that lets `otto-<command>` produce GraphQL+RN in the otto-gmf code pattern
 * without the engine knowing anything about those technologies.
 *
 * An adapter module MUST export (default or named `adapter`) an object shaped like
 * the methods below. Async is allowed everywhere.
 *
 * @typedef {Object} AdapterDescriptor
 * @property {string} id                       - e.g. "otto-gmf"
 * @property {string} displayName              - e.g. "GMF (GraphQL + React Native + Postgres)"
 * @property {Object} roles                    - per-role tech mapping, keyed by taxonomy role
 * @property {string} [roles.client]           - e.g. "react-native-expo"
 * @property {string} [roles.server]           - e.g. "node-apollo-graphql"
 * @property {string} [roles.webApps]          - e.g. "react-vite"
 * @property {string} [roles.database]         - e.g. "postgres-sequelize"
 * @property {string[]} capabilities           - e.g. ["feature","codegen","preflight","design"]
 * @property {Object.<string,boolean>} [roleStatus] - which roles are implemented vs "not yet mapped"
 *
 * @typedef {Object} EmittedFile
 * @property {string} path                     - path relative to the repo root (into a role slot)
 * @property {string} [contents]               - file contents (omit for "append"/"patch" describe-only)
 * @property {"create"|"update"|"append"|"skip"} status
 * @property {string} [note]
 *
 * @typedef {Object} GenerateResult
 * @property {EmittedFile[]} files
 * @property {string[]} [notes]
 * @property {string[]} [followUps]            - e.g. ["run otto-run-codegen", "otto-migrate-approve"]
 *
 * @typedef {Object} AdapterContext
 * @property {Object} config                   - resolved otto.config.json
 * @property {Object} ir                       - the current FeatureIR snapshot
 * @property {Object} roles                    - resolved absolute paths per role slot
 * @property {Object} logger                   - { info, warn, error } (writes to stderr)
 */

export const ADAPTER_REQUIRED_METHODS = [
  'describe', // () => AdapterDescriptor
];

export const ADAPTER_OPTIONAL_METHODS = [
  'mapFieldType', // (irType, field) => stackType
  'generateFeature', // (ctx) => GenerateResult
  'generatePartial', // (ctx, parts[]) => GenerateResult
  'runCodegen', // (ctx, targets[]) => { commands[], notes[] }
  'preflight', // (ctx, scope) => { checks[], notes[] }
  'design', // (ctx, options) => GenerateResult | { fallThrough: true }  (design -> code)
  'codeToDesign', // (ctx, options) => { components, notes } | { fallThrough: true }
  'onFeatureStart', // (ctx) => void  (e.g. git checks)
];

/**
 * Validate that an imported module satisfies the minimum contract.
 * Returns { valid, errors[], adapter }.
 */
export function validateAdapter(mod) {
  const adapter = mod?.adapter || mod?.default || mod;
  const errors = [];

  if (!adapter || typeof adapter !== 'object') {
    return { valid: false, errors: ['adapter export is missing or not an object'], adapter: null };
  }

  for (const method of ADAPTER_REQUIRED_METHODS) {
    if (typeof adapter[method] !== 'function') {
      errors.push(`adapter is missing required method: ${method}()`);
    }
  }

  return { valid: errors.length === 0, errors, adapter };
}

/**
 * NullAdapter — used when a pattern has no adapter yet (pure stub patterns) or when
 * a requested role is "not yet mapped". It never throws; it reports capability gaps
 * so the agent can tell the user exactly what the active pattern does not support.
 */
export class NullAdapter {
  constructor(patternId = 'unknown') {
    this.patternId = patternId;
  }

  describe() {
    return {
      id: this.patternId,
      displayName: `${this.patternId} (no adapter implemented)`,
      roles: {},
      capabilities: [],
      roleStatus: {},
    };
  }

  _unsupported(op) {
    return {
      files: [],
      notes: [
        `The active pattern "${this.patternId}" has no adapter for "${op}" yet.`,
        'This role/stack is "not yet mapped". Author an adapter in patterns/<pattern>/adapter to enable it.',
      ],
      followUps: [],
    };
  }

  generateFeature() {
    return this._unsupported('generateFeature');
  }

  generatePartial() {
    return this._unsupported('generatePartial');
  }

  runCodegen() {
    return { commands: [], notes: [`Pattern "${this.patternId}" does not define codegen.`] };
  }

  preflight() {
    return { checks: [], notes: [`Pattern "${this.patternId}" does not define preflight.`] };
  }
}
