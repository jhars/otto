import { IR_FIELD_TYPES, IR_ACTIONS, IR_ROLES } from '../ir/FeatureIR.js';
import { gitStatus, createBranch } from '../util/git.js';
import { detectProject, DEFAULT_ROLES } from '../config/detectStack.js';
import { composeConfig, writeConfigFile } from '../config/writeConfig.js';
import { localKnowledgeDirs, MEETINGS_OUTPUT_REL } from '../config/localKnowledge.js';
import { listUserTypes, userTypeCommandLabel, USER_TYPES_REL } from '../config/userTypeCommands.js';
import { describeStackReferences } from '../config/stackReferenceCommands.js';
import { setDesign, extractDesign, designToCode, codeToDesign } from '../design/dispatch.js';

/**
 * Agnostic MCP tool surface for the otto engine.
 *
 * These tools are entirely stack-neutral: they orient context, mutate the
 * framework-neutral FeatureIR, and delegate all code emission to the active
 * stack adapter. The SAME tool produces GraphQL+RN under the otto-gmf code
 * pattern; a different pattern's adapter would emit code for its own stack.
 */

export function getToolDefinitions() {
  return [
    {
      name: 'otto_describe_stack',
      description:
        'Report the full tech-stack inventory: every app in client/server/webApps (not just the first), each app\'s stack-app role (MAIN SERVER API / ADMIN WEBAPP / MOBILE CLIENT / PUBLIC WEBAPP / NATIVE DESKTOP CLIENT / UNKNOWN), hasLocalDatabase (true only if THAT app folder has a locally connected DB — not data fetched through another server), purpose, relationships, and the tech stack network architecture summary (how apps communicate, example API requests, Mermaid diagram). Also reports the active pattern, constraints, which folder slots are "not yet mapped", userTypes[] (system-user profiles and their /otto-usertype-<CallName> (<Kind>) commands), and stackReferences[] (platform reference commands such as /otto-strapi-collection when a server app depends on @strapi/*). Use before generating code.',
      inputSchema: { type: 'object', properties: {} },
    },
    {
      name: 'otto_detect_stack',
      description:
        'Dry-run stack auto-detection: scan EVERY app in client/server/webApps (not just the first per slot), score each against tech signatures, detect any app-local database, infer purpose and relationships, attempt to define DevOps (hosting and network infrastructure), and return the report without writing otto.config.json.',
      inputSchema: { type: 'object', properties: {} },
    },
    {
      name: 'otto_write_config',
      description:
        'Run stack detection and write/refresh otto.config.json, including the DevOps (hosting) definition. By default merges (never clobbers user-declared activePattern/roles/stackCode/infrastructure). Pass force:true to overwrite. Also generates one /<folder-name> application pointer command per app in server/client/webApps, refreshes /otto-usertype-<CallName> (<Kind>) user-type commands from otto.local/information/user-types/, and installs /otto-strapi-collection and /otto-strapi-entry into server/otto.local.server/commands/ when a server app depends on an @strapi/* package.',
      inputSchema: {
        type: 'object',
        properties: {
          force: {
            type: 'boolean',
            description: 'Overwrite user-declared fields (default false = merge).',
          },
        },
      },
    },
    {
      name: 'otto_get_session',
      description: 'Get the current feature session: IR (feature, schema, components), step, history, last error.',
      inputSchema: { type: 'object', properties: {} },
    },
    {
      name: 'otto_clear_session',
      description: 'Clear the current session and start fresh.',
      inputSchema: { type: 'object', properties: {} },
    },
    {
      name: 'otto_start_feature',
      description:
        'Begin a feature with a natural-language description. Initializes the IR and runs any adapter pre-flight (e.g. git checks).',
      inputSchema: {
        type: 'object',
        properties: {
          description: { type: 'string', description: 'What the feature should do.' },
          entityName: { type: 'string', description: 'Optional entity/feature name.' },
          role: { type: 'string', enum: IR_ROLES, description: 'Primary role slot this feature targets.' },
        },
        required: ['description'],
      },
    },
    {
      name: 'otto_set_action',
      description: 'Set the feature action type.',
      inputSchema: {
        type: 'object',
        properties: { action: { type: 'string', enum: IR_ACTIONS } },
        required: ['action'],
      },
    },
    {
      name: 'otto_add_field',
      description:
        'Add a field to the IR schema using abstract IR types (the adapter maps them to concrete stack types).',
      inputSchema: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          type: { type: 'string', description: `IR type or friendly name. IR tokens: ${IR_FIELD_TYPES.join(', ')}` },
          nullable: { type: 'boolean' },
          enumValues: { type: 'array', items: { type: 'string' } },
          references: {
            type: 'object',
            properties: { model: { type: 'string' }, key: { type: 'string' } },
          },
        },
        required: ['name', 'type'],
      },
    },
    {
      name: 'otto_add_relationship',
      description: 'Add a relationship to the IR schema.',
      inputSchema: {
        type: 'object',
        properties: {
          type: { type: 'string', enum: ['belongsTo', 'hasMany', 'hasOne', 'belongsToMany'] },
          target: { type: 'string' },
          as: { type: 'string' },
          foreignKey: { type: 'string' },
        },
        required: ['type', 'target'],
      },
    },
    {
      name: 'otto_preview_schema',
      description: 'Preview the current IR schema.',
      inputSchema: { type: 'object', properties: {} },
    },
    {
      name: 'otto_confirm_schema',
      description: 'Lock the IR schema so code generation can proceed.',
      inputSchema: {
        type: 'object',
        properties: { confirm: { type: 'boolean' } },
        required: ['confirm'],
      },
    },
    {
      name: 'otto_generate',
      description:
        'Generate code for the confirmed IR via the active stack adapter. Optionally restrict to specific parts.',
      inputSchema: {
        type: 'object',
        properties: {
          parts: { type: 'array', items: { type: 'string' }, description: 'Adapter-defined parts; omit for full pipeline.' },
          includeComponent: { type: 'boolean' },
          dryRun: { type: 'boolean', description: 'Return the file plan without writing (default true).' },
        },
      },
    },
    {
      name: 'otto_run_codegen',
      description: 'Ask the active adapter for the codegen commands/steps for the given targets.',
      inputSchema: {
        type: 'object',
        properties: { targets: { type: 'array', items: { type: 'string' } } },
      },
    },
    {
      name: 'otto_preflight',
      description: 'Run the active adapter preflight (env/process/db checks) for a scope.',
      inputSchema: {
        type: 'object',
        properties: { scope: { type: 'string', enum: ['all', 'client', 'server', 'db'] } },
      },
    },
    {
      name: 'otto_check_git_status',
      description: 'Check git status (branch + cleanliness) of the project repo.',
      inputSchema: { type: 'object', properties: {} },
    },
    {
      name: 'otto_create_branch',
      description: 'Create and check out a sanitized feature branch (requires a clean repo).',
      inputSchema: {
        type: 'object',
        properties: { branchName: { type: 'string' } },
        required: ['branchName'],
      },
    },
    {
      name: 'otto_set_design',
      description:
        'Point the session at a Figma file. Pass a figma.com URL, or omit url to use the link saved on the dashboard Figma tab (.otto/design-link.json).',
      inputSchema: {
        type: 'object',
        properties: {
          url: { type: 'string', description: 'Figma file or design URL. Optional when the dashboard link is set.' },
          role: { type: 'string', enum: IR_ROLES, description: 'Role slot the design will land in.' },
          componentName: { type: 'string' },
        },
      },
    },
    {
      name: 'otto_extract_design',
      description:
        'Fetch the linked Figma node into a stack-neutral Design IR. Modes: full (layout + styles), structure (hierarchy only), guided (named scaffold).',
      inputSchema: {
        type: 'object',
        properties: {
          mode: { type: 'string', enum: ['full', 'structure', 'guided'] },
          componentName: { type: 'string' },
          role: { type: 'string', enum: IR_ROLES },
        },
      },
    },
    {
      name: 'otto_design_to_code',
      description:
        'Turn the extracted Design IR into a dry-run file plan. Uses the active adapter when it implements design(), otherwise an Angular or React-webview profile. Does not write source files.',
      inputSchema: {
        type: 'object',
        properties: {
          role: { type: 'string', enum: IR_ROLES },
          componentName: { type: 'string' },
          mode: { type: 'string', enum: ['full', 'structure', 'guided'] },
        },
      },
    },
    {
      name: 'otto_code_to_design',
      description:
        'Read UI source back into a Design IR and write figmaStructure JSON under UIDesign/exports-to-figma/ for the Figma desktop plugin. React Native, Angular, and React webviews are parsed; other stacks return the IR gap.',
      inputSchema: {
        type: 'object',
        properties: {
          role: { type: 'string', enum: IR_ROLES },
          paths: {
            type: 'array',
            items: { type: 'string' },
            description: 'Source files relative to the repo or the role slot.',
          },
        },
        required: ['paths'],
      },
    },
  ];
}

/** Route a tool call. context = { config, session, adapter, descriptor, logger }. */
export async function routeTool(name, args = {}, context) {
  const { config, session, adapter } = context;

  switch (name) {
    case 'otto_describe_stack':
      return {
        activePattern: config.activePattern,
        stackCode: config.stackCode || config.patternMeta?.code || null,
        aliases: config.patternMeta?.aliases || [],
        displayName: config.patternMeta?.displayName || null,
        patternSource: config.patternSource,
        repoRoot: config.repoRoot,
        roles: config.roles,
        rolePatterns: config.rolePatterns || {},
        detected: config.detected || null,
        applications: flattenApplications(config),
        networkArchitecture: config.detected?.networkArchitecture || config.raw?.networkArchitecture || null,
        devops: config.raw?.devops || config.detected?.devops || null,
        infrastructure: config.raw?.infrastructure || null,
        constraints: config.constraints || config.patternMeta?.constraints || null,
        localKnowledge: {
          dirs: localKnowledgeDirs(),
          meetingsOutput: MEETINGS_OUTPUT_REL,
          userTypes: USER_TYPES_REL,
          note: 'Project-level information, commands, docs, and knowledge base live in otto.local/ at the repo root. The same kinds of material, scoped to one app type, live in server/otto.local.server/, client/otto.local.client/, and webApps/otto.local.webApp/. Consult the project folder for cross-app notes and the matching app-type folder before planning or writing code in that slot. Published /otto-meeting-notes, /otto-meeting-brief, and /otto-meeting-tasks output is always otto.local/information/meetings/ (meetingsOutput). System-user type profiles live in otto.local/information/user-types/ (userTypes). Project-local; never promoted to the otto root.',
        },
        userTypes: describedUserTypes(config.repoRoot),
        stackReferences: describeStackReferences(config.repoRoot, config.raw || config),
        adapter: await adapter.describe(),
      };

    case 'otto_detect_stack': {
      const roleCfg = {};
      for (const [role, abs] of Object.entries(config.roles || {})) {
        roleCfg[role] = abs;
      }
      return detectProject(config.repoRoot, {
        roleCfg: Object.keys(roleCfg).length ? roleCfg : undefined,
        ottoHome: config.ottoHome,
      });
    }

    case 'otto_write_config': {
      const force = args.force === true;
      const roleCfg = { ...DEFAULT_ROLES };
      for (const [role, abs] of Object.entries(config.roles || {})) {
        roleCfg[role] = abs;
      }
      const detection = detectProject(config.repoRoot, {
        roleCfg,
        ottoHome: config.ottoHome,
      });
      const composed = composeConfig(detection, config.repoRoot, {
        ottoHome: config.ottoHome,
        projectName: config.projectName,
      });
      const result = writeConfigFile(config.repoRoot, composed, { merge: !force, force });
      return {
        detection,
        written: result.path,
        changed: result.changed,
        merged: result.merged,
        before: result.before,
        after: result.after,
        appCommands: result.appCommands
          ? {
              written: result.appCommands.written,
              skipped: result.appCommands.skipped,
              removed: result.appCommands.removed,
            }
          : null,
        userTypeCommands: result.appCommands?.userTypes
          ? {
              written: result.appCommands.userTypes.written,
              skipped: result.appCommands.userTypes.skipped,
              removed: result.appCommands.userTypes.removed,
            }
          : null,
        stackReferenceCommands: result.appCommands?.stackReferences
          ? {
              active: result.appCommands.stackReferences.active,
              written: result.appCommands.stackReferences.written,
              removed: result.appCommands.stackReferences.removed,
              skipped: result.appCommands.stackReferences.skipped,
            }
          : null,
      };
    }

    case 'otto_get_session': {
      const s = session.currentSession;
      return s ? { ...s, ir: s.ir.toJSON() } : { active: false, message: 'No active session.' };
    }

    case 'otto_clear_session':
      return session.clear();

    case 'otto_start_feature': {
      const s = session.start(args);
      let adapterNote = null;
      if (typeof adapter.onFeatureStart === 'function') {
        adapterNote = await adapter.onFeatureStart(buildAdapterCtx(context));
      }
      return { started: true, session: { ...s, ir: s.ir.toJSON() }, adapterNote };
    }

    case 'otto_set_action': {
      const f = session.ir.setAction(args.action);
      session.log('set_action', args.action);
      return { feature: f };
    }

    case 'otto_add_field': {
      const field = session.ir.addField(args);
      session.setStep('schema');
      session.log('add_field', field);
      return { field, fields: session.ir.schema.fields };
    }

    case 'otto_add_relationship': {
      const rels = session.ir.addRelationship(args);
      session.log('add_relationship', args);
      return { relationships: rels };
    }

    case 'otto_preview_schema':
      return { schema: session.ir.schema, feature: session.ir.feature };

    case 'otto_confirm_schema': {
      if (!args.confirm) return { confirmed: false, message: 'Pass confirm: true to lock the schema.' };
      const schema = session.ir.confirmSchema();
      session.setStep('generate');
      session.log('confirm_schema');
      return { confirmed: true, schema };
    }

    case 'otto_generate': {
      session.require();
      const ctx = buildAdapterCtx(context);
      const dryRun = args.dryRun !== false;
      let result;
      if (args.parts && args.parts.length && typeof adapter.generatePartial === 'function') {
        result = await adapter.generatePartial(ctx, args.parts);
      } else {
        result = await adapter.generateFeature({ ...ctx, includeComponent: args.includeComponent });
      }
      session.log('generate', { parts: args.parts || 'all', dryRun });
      return { dryRun, ...result };
    }

    case 'otto_run_codegen': {
      const ctx = buildAdapterCtx(context);
      if (typeof adapter.runCodegen !== 'function') {
        return { commands: [], notes: [`Pattern "${config.activePattern}" defines no codegen.`] };
      }
      return await adapter.runCodegen(ctx, args.targets || []);
    }

    case 'otto_preflight': {
      const ctx = buildAdapterCtx(context);
      if (typeof adapter.preflight !== 'function') {
        return { checks: [], notes: [`Pattern "${config.activePattern}" defines no preflight.`] };
      }
      return await adapter.preflight(ctx, args.scope || 'all');
    }

    case 'otto_check_git_status':
      return gitStatus(config.repoRoot);

    case 'otto_create_branch':
      return createBranch(config.repoRoot, args.branchName);

    case 'otto_set_design':
      return setDesign(session, config, args);

    case 'otto_extract_design':
      return extractDesign(session, config, args);

    case 'otto_design_to_code':
      return designToCode(context, args);

    case 'otto_code_to_design':
      return codeToDesign(context, args);

    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

/** Flatten detected + declared apps into the agent-facing stack inventory. */
function describedUserTypes(repoRoot) {
  if (!repoRoot) return [];
  try {
    return listUserTypes(repoRoot).map((t) => ({
      callName: t.callName,
      kind: t.kind,
      apps: t.apps,
      profile: t.profile,
      file: t.rel,
      command: userTypeCommandLabel(t.callName, t.kind),
    }));
  } catch {
    return [];
  }
}

function flattenApplications(config) {
  const out = [];
  const detectedRoles = config?.detected?.roles || {};
  const declared = config?.raw?.apps || {};
  const roles = new Set([...Object.keys(detectedRoles), ...Object.keys(declared), ...Object.keys(config?.roles || {})]);
  for (const role of roles) {
    const detectedApps = detectedRoles[role]?.apps;
    if (Array.isArray(detectedApps) && detectedApps.length) {
      for (const app of detectedApps) {
        out.push({
          role,
          name: app.name,
          dir: app.dir,
          techs: app.techs || (app.tech ? [app.tech] : []),
          purpose: app.purpose || null,
          stackAppRole: app.stackAppRole || 'UNKNOWN',
          hasLocalDatabase: app.hasLocalDatabase === true,
          database: app.hasLocalDatabase ? (app.database || null) : null,
          relationships: app.relationships || [],
          platform: app.platform || null,
          confidence: app.confidence,
        });
      }
      continue;
    }
    const listed = declared[role];
    if (Array.isArray(listed)) {
      for (const app of listed) {
        out.push({
          role,
          name: app.name,
          dir: app.dir || null,
          techs: app.tech ? [app.tech] : [],
          purpose: app.purpose || null,
          stackAppRole: app.stackAppRole || 'UNKNOWN',
          hasLocalDatabase: app.hasLocalDatabase === true,
          database: app.hasLocalDatabase ? (app.database || null) : null,
          relationships: app.relationships || [],
        });
      }
    }
  }
  return out;
}

function buildAdapterCtx(context) {
  const { config, session, logger } = context;
  return {
    config,
    ir: session.currentSession ? session.currentSession.ir.toJSON() : null,
    roles: config.roles,
    logger: logger || console,
  };
}
