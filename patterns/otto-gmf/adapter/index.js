/**
 * otto-gmf stack adapter
 * ----------------------
 * Maps otto's framework-neutral IR to the GMF stack:
 *   server   -> Node + Apollo GraphQL (+ Sequelize models/migrations, Postgres)
 *   client   -> React Native / Expo (Apollo Client operations, components)
 *   database -> postgres-sequelize
 *
 * It reuses the proven GMF generators (vendored under ./vendor) unchanged; this
 * file only translates the IR into the shape those generators expect and returns
 * a stack-neutral GenerateResult (a dry-run file plan the engine/agent then writes).
 */
import path from 'path';
import { fileURLToPath } from 'url';
import { spawnSync } from 'child_process';
import { pascalCase } from 'change-case';

import { generateMigration } from './vendor/generators/migration.js';
import { generateModel } from './vendor/generators/model.js';
import { generateServerTypes, generateEnumTypes } from './vendor/generators/serverTypes.js';
import { generateServerQueries } from './vendor/generators/serverQueries.js';
import { generateServerMutations } from './vendor/generators/serverMutations.js';
import { generateServerResolvers } from './vendor/generators/serverResolvers.js';
import { generateServerIndex } from './vendor/generators/serverIndex.js';
import { generateClientQueries } from './vendor/generators/clientQueries.js';
import { generateClientMutations } from './vendor/generators/clientMutations.js';
import { isPrimaryKey, isForeignKey } from './vendor/utils/typeMapper.js';
import { gmfDesign, gmfCodeToDesign } from './design.js';

/** IR abstract type token -> GMF friendly type string (understood by typeMapper). */
const IR_TO_GMF_TYPE = {
  ID_UUID: 'ID (UUID)',
  ID_INT_AUTO: 'Int (PK)',
  STRING: 'String',
  TEXT: 'String',
  INT: 'Int',
  FLOAT: 'Float',
  BOOLEAN: 'Boolean',
  DATE: 'Date',
  ENUM: 'Enum',
  JSON: 'String',
  FK_UUID: 'Foreign Key (UUID)',
  FK_INT: 'Foreign Key (Int)',
};

/** GMF layout defaults (overridable via otto.config.json -> raw.gmf). */
const DEFAULT_LAYOUT = {
  server: {
    graphqlModules: 'src/graphql',
    migrations: 'database/migrations',
    models: 'src/models',
    typeDefs: 'src/graphql/typeDefs.mts',
    resolvers: 'src/graphql/resolvers.mts',
  },
  client: {
    apiFolder: 'src/API',
    components: 'src/views',
  },
};

function layoutFrom(ctx) {
  const override = ctx?.config?.raw?.gmf || {};
  return {
    server: { ...DEFAULT_LAYOUT.server, ...(override.server || {}) },
    client: { ...DEFAULT_LAYOUT.client, ...(override.client || {}) },
  };
}

export function mapFieldType(irType) {
  return IR_TO_GMF_TYPE[irType] || 'String';
}

/** Translate an IR field into the field object the GMF generators expect. */
function toGmfField(irField) {
  const friendly = mapFieldType(irField.type);
  return {
    name: irField.name,
    type: friendly,
    nullable: irField.nullable !== false,
    enumValues: irField.enumValues || null,
    references: irField.references || null,
    isPrimaryKey: isPrimaryKey(friendly),
    isForeignKey: isForeignKey(friendly),
  };
}

/** repo-relative path helper for a role slot. */
function rel(ctx, roleAbs, ...parts) {
  const abs = path.join(roleAbs, ...parts);
  return path.relative(ctx.config.repoRoot, abs);
}

export const adapter = {
  describe() {
    return {
      id: 'otto-gmf',
      displayName: 'GMF (GraphQL + React Native/Expo + Node/Apollo + Postgres/Sequelize)',
      roles: {
        client: 'react-native-expo',
        server: 'node-apollo-graphql',
        webApps: 'react-vite',
        database: 'postgres-sequelize',
      },
      capabilities: ['feature', 'codegen', 'preflight', 'design'],
      roleStatus: { client: 'mapped', server: 'mapped', webApps: 'mapped', database: 'mapped' },
      devops: 'aws',
    };
  },

  onFeatureStart(ctx) {
    return {
      reminder:
        'GMF: consider creating -server and -client feature patterns before generating. Never auto-migrate or auto-commit.',
      role: ctx?.ir?.feature?.role || null,
    };
  },

  generateFeature(ctx) {
    return this.generatePartial(ctx, ['migration', 'model', 'server_graphql', 'client_operations']);
  },

  generatePartial(ctx, parts = []) {
    const ir = ctx.ir;
    if (!ir || !ir.feature?.entityName) {
      return { files: [], notes: ['No entity in IR. Run otto_start_feature and confirm a schema first.'], followUps: [] };
    }
    if (!ir.schema?.confirmed) {
      return { files: [], notes: ['IR schema is not confirmed. Call otto_confirm_schema first.'], followUps: [] };
    }

    const layout = layoutFrom(ctx);
    const entityName = ir.feature.entityName;
    const moduleFolder = pascalCase(entityName);
    const fields = (ir.schema.fields || []).map(toGmfField);
    const serverAbs = ctx.roles.server;
    const clientAbs = ctx.roles.client;
    const files = [];
    const notes = [];
    const wantAll = parts.length === 0;
    const want = (p) => wantAll || parts.includes(p);

    // --- Server: migration ---
    if (want('migration')) {
      const migration = generateMigration(entityName, fields);
      files.push({
        path: rel(ctx, serverAbs, layout.server.migrations, migration.fileName),
        contents: migration.content,
        status: 'create',
      });
    }

    // --- Server: model ---
    let modelName = pascalCase(entityName);
    if (want('model')) {
      const model = generateModel(entityName, fields);
      modelName = model.modelName;
      files.push({
        path: rel(ctx, serverAbs, layout.server.models, model.fileName),
        contents: model.content,
        status: 'create',
      });
    }

    // --- Server: GraphQL module ---
    if (want('server_graphql')) {
      const moduleDir = [layout.server.graphqlModules, moduleFolder];
      const enumTypes = generateEnumTypes(fields);
      const types = generateServerTypes(entityName, fields);
      files.push({
        path: rel(ctx, serverAbs, ...moduleDir, 'types.mts'),
        contents: enumTypes ? `${enumTypes}\n\n${types}` : types,
        status: 'create',
      });
      files.push({
        path: rel(ctx, serverAbs, ...moduleDir, 'queries.mts'),
        contents: generateServerQueries(entityName),
        status: 'create',
      });
      files.push({
        path: rel(ctx, serverAbs, ...moduleDir, 'mutations.mts'),
        contents: generateServerMutations(entityName, fields),
        status: 'create',
      });
      files.push({
        path: rel(ctx, serverAbs, ...moduleDir, 'resolvers.mts'),
        contents: generateServerResolvers(entityName, modelName),
        status: 'create',
      });
      files.push({
        path: rel(ctx, serverAbs, ...moduleDir, 'index.mts'),
        contents: generateServerIndex(),
        status: 'create',
      });
      // entry-point wiring (modifies existing files)
      files.push({
        path: rel(ctx, serverAbs, layout.server.typeDefs),
        status: 'update',
        note: `Register ${moduleFolder} typeDefs in the schema aggregation.`,
      });
      files.push({
        path: rel(ctx, serverAbs, layout.server.resolvers),
        status: 'update',
        note: `Register ${moduleFolder} resolvers in the resolver aggregation.`,
      });
    }

    // --- Client: operations ---
    if (want('client_operations')) {
      files.push({
        path: rel(ctx, clientAbs, layout.client.apiFolder, 'queries.ts'),
        contents: generateClientQueries(entityName, fields),
        status: 'append',
        note: 'Append generated queries to the client API queries file.',
      });
      files.push({
        path: rel(ctx, clientAbs, layout.client.apiFolder, 'mutations.ts'),
        contents: generateClientMutations(entityName, fields),
        status: 'append',
        note: 'Append generated mutations to the client API mutations file.',
      });
    }

    if (want('component')) {
      notes.push(
        'Component generation is design-driven in GMF (Figma). Use otto-design to extract a design, then generate the RN component.'
      );
    }

    notes.push(
      'GMF constraints: present this plan, do NOT auto-run migrations, do NOT auto-commit, do NOT edit generated codegen files.'
    );

    return {
      files,
      notes,
      followUps: [
        'Run server codegen, then client codegen (otto_run_codegen).',
        'Create the client hook use<Feature> and wire the component.',
        'Approve migrations via otto-migrate-approve before running them.',
      ],
    };
  },

  runCodegen(ctx, targets = []) {
    const layout = layoutFrom(ctx);
    const t = targets.length ? targets : ['server', 'client'];
    const commands = [];
    if (t.includes('server')) {
      commands.push({ role: 'server', cwd: path.relative(ctx.config.repoRoot, ctx.roles.server), command: 'npm run codegen' });
    }
    if (t.includes('client')) {
      commands.push({ role: 'client', cwd: path.relative(ctx.config.repoRoot, ctx.roles.client), command: 'npm run codegen' });
    }
    return {
      commands,
      notes: [
        'Server must be running for client codegen (schema introspection).',
        `Client API folder: ${layout.client.apiFolder}. Never edit generated/graphql.* by hand.`,
      ],
    };
  },

  design(ctx, options) {
    return gmfDesign(ctx, options);
  },

  codeToDesign(ctx, options) {
    return gmfCodeToDesign(ctx, options);
  },

  preflight(ctx, scope = 'all') {
    const scripts = {
      all: 'preflight-check.sh',
      server: 'preflight-check-server.sh',
      client: 'preflight-check-client.sh',
      db: 'preflight-db.sh',
    };
    const scriptName = scripts[scope] || scripts.all;
    const script = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'scripts', scriptName);
    const repoRoot = ctx?.config?.repoRoot || process.env.PROJECT_ROOT || process.cwd();
    const result = spawnSync('bash', [script], {
      cwd: repoRoot,
      encoding: 'utf8',
      env: { ...process.env, PROJECT_ROOT: repoRoot },
    });
    return {
      scope,
      script: scriptName,
      exitCode: result.status,
      output: `${result.stdout || ''}${result.stderr || ''}`.trim(),
      notes: ['Pattern script under patterns/otto-gmf/scripts. See PREFLIGHT_CHECK_LEARNINGS.md and DATABASE_ADAPTERS.md.'],
    };
  },
};

export default adapter;
