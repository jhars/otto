/**
 * synthesizeAdapter.js — build a *virtual* stack adapter at runtime.
 *
 * Curated code patterns (e.g. otto-gmf) are hand-authored presets. Most real
 * projects are an arbitrary combination of technologies that matches no pattern.
 * Rather than fall back to the NullAdapter (which just says "not yet mapped"),
 * the engine synthesizes an adapter from:
 *
 *   1. the detected tech per role slot (otto.config.json → detected.roles, including
 *      every app in the slot — not just the first), and
 *   2. that tech's cataloged `practices` in the knowledge repo (irTypeMap,
 *      layout, conventions, directives, mcpPrinciples).
 *
 * Emission philosophy (virtual, directive-based): the synthesized adapter never
 * hardcodes a per-stack generator. `generateFeature` returns a *plan* (which files
 * to author, and why) plus best-practice **directives** — the agent then writes
 * idiomatic code for the stack. This keeps otto truly language/framework-agnostic
 * while still adapting architecture to each specific tech combination.
 *
 * When a role's tech has no cataloged practices, the adapter degrades honestly
 * (empty file plan + a note to learn/sync the stack) instead of faking output.
 */
import { getPractices, getStack } from '../../../knowledge/loadCatalog.js';
import { IR_FIELD_TYPES } from '../ir/FeatureIR.js';

/** Neutral fallback when a tech has no cataloged irTypeMap. */
const GENERIC_TYPE_MAP = {
  ID_UUID: 'string (uuid)',
  ID_INT_AUTO: 'integer (auto)',
  STRING: 'string',
  TEXT: 'text',
  INT: 'integer',
  FLOAT: 'float',
  BOOLEAN: 'boolean',
  DATE: 'date',
  ENUM: 'enum',
  JSON: 'json',
  FK_UUID: 'string (fk)',
  FK_INT: 'integer (fk)',
};

const ROLE_PREFERENCE = ['webApps', 'server', 'client'];

function pascalCase(s) {
  return String(s || '')
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join('');
}
function camelCase(s) {
  const p = pascalCase(s);
  return p ? p.charAt(0).toLowerCase() + p.slice(1) : p;
}
function kebabCase(s) {
  return String(s || '')
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
}
/** Naive pluralization — enough for path suggestions the agent will review. */
function pluralize(word) {
  if (!word) return word;
  if (/[^aeiou]y$/i.test(word)) return word.replace(/y$/i, 'ies');
  if (/(s|x|z|ch|sh)$/i.test(word)) return `${word}es`;
  return `${word}s`;
}

function entityTokens(ir) {
  const raw = ir?.feature?.entityName || ir?.feature?.name || 'Entity';
  const Pascal = pascalCase(raw);
  const camel = camelCase(raw);
  const kebab = kebabCase(raw);
  return {
    '{{PascalEntity}}': Pascal,
    '{{camelEntity}}': camel,
    '{{kebabEntity}}': kebab,
    '{{pluralKebabEntity}}': pluralize(kebab),
    '{{PascalEntities}}': pluralize(Pascal),
  };
}

function applyTokens(str, tokens) {
  let out = String(str || '');
  for (const [k, v] of Object.entries(tokens)) out = out.split(k).join(v);
  return out;
}

/** Detected tech id for a role slot, if any (primary / first app). */
function techForRole(config, role) {
  const info = config?.detected?.roles?.[role];
  if (!info) return null;
  if (Array.isArray(info.apps) && info.apps.length) {
    const first = info.apps.find((a) => a.tech || (a.techs && a.techs[0]));
    if (first) return first.tech || first.techs[0];
  }
  return info.tech || (Array.isArray(info.techs) && info.techs[0]) || null;
}

function appsForRole(config, role) {
  const info = config?.detected?.roles?.[role];
  return Array.isArray(info?.apps) ? info.apps : [];
}

/** Roles that have a detected tech, in preference order. */
function detectedRoles(config) {
  const roles = Object.keys(config?.detected?.roles || {});
  const ordered = [...ROLE_PREFERENCE.filter((r) => roles.includes(r)), ...roles.filter((r) => !ROLE_PREFERENCE.includes(r))];
  return ordered.filter((r) => techForRole(config, r));
}

function mappedType(irType, practices) {
  const map = practices?.irTypeMap || {};
  return map[irType] || GENERIC_TYPE_MAP[irType] || irType;
}

/** Render the confirmed IR schema as a field -> concrete-type guidance table. */
function schemaGuidance(ir, practices) {
  const fields = ir?.schema?.fields || [];
  if (!fields.length) return ['(no fields on the IR schema yet)'];
  const lines = ['Field type mapping (IR token -> concrete type for this stack):'];
  for (const f of fields) {
    let t = mappedType(f.type, practices);
    if (f.type === 'ENUM' && Array.isArray(f.enumValues) && f.enumValues.length && practices?.irTypeMap) {
      t = f.enumValues.map((v) => `'${v}'`).join(' | ');
    }
    const flags = [];
    if (f.nullable === false) flags.push('required');
    if (f.references) flags.push(`fk -> ${f.references.model || '?'}`);
    lines.push(`  - ${f.name}: ${f.type} -> ${t}${flags.length ? ` (${flags.join(', ')})` : ''}`);
  }
  const rels = ir?.schema?.relationships || [];
  if (rels.length) {
    lines.push('Relationships:');
    for (const r of rels) lines.push(`  - ${r.type} ${r.target}${r.as ? ` as ${r.as}` : ''}`);
  }
  return lines;
}

function buildDisplayName(config, ottoHome) {
  const parts = [];
  for (const role of detectedRoles(config)) {
    const apps = appsForRole(config, role);
    if (apps.length > 1) {
      parts.push(`${role}=[${apps.map((a) => `${a.name}:${a.tech || (a.techs && a.techs[0]) || '?'}`).join(', ')}]`);
    } else {
      parts.push(`${role}=${techForRole(config, role)}`);
    }
  }
  return `Synthesized [${parts.join(', ') || 'no detected stack'}]`;
}

/**
 * Build a synthesized adapter object satisfying the AdapterContract.
 * @param {object} config resolved otto.config.json (must include `detected` + `ottoHome`)
 * @param {{ ottoHome?: string }} [opts]
 */
export function synthesizeAdapter(config, opts = {}) {
  const ottoHome = opts.ottoHome || config?.ottoHome;

  const adapter = {
    __synthesized: true,

    describe() {
      const roles = {};
      const roleStatus = {};
      const applications = [];
      for (const role of Object.keys(config?.detected?.roles || {})) {
        const apps = appsForRole(config, role);
        const tech = techForRole(config, role);
        if (!tech) {
          roles[role] = null;
          roleStatus[role] = 'not-yet-mapped';
        } else {
          roles[role] = apps.length > 1
            ? apps.map((a) => a.tech || (a.techs && a.techs[0]) || null).filter(Boolean)
            : tech;
          roleStatus[role] = getPractices(tech, ottoHome) ? 'synthesized' : 'observed';
        }
        for (const app of apps) {
          applications.push({
            role,
            name: app.name,
            dir: app.dir,
            techs: app.techs || [],
            purpose: app.purpose || null,
            stackAppRole: app.stackAppRole || 'UNKNOWN',
            hasLocalDatabase: app.hasLocalDatabase === true,
            database: app.hasLocalDatabase ? (app.database || null) : null,
            relationships: app.relationships || [],
          });
        }
      }
      return {
        id: 'synthesized',
        displayName: buildDisplayName(config, ottoHome),
        roles,
        capabilities: ['feature'],
        roleStatus,
        applications,
        synthesized: true,
        note: 'Virtual adapter composed from detected tech + cataloged practices. Emits a plan + directives; the agent authors idiomatic code. The stack lists every app in each role slot, including purpose, relationships, and any app-local database.',
      };
    },

    mapFieldType(irType) {
      for (const role of detectedRoles(config)) {
        const p = getPractices(techForRole(config, role), ottoHome);
        if (p?.irTypeMap?.[irType]) return p.irTypeMap[irType];
      }
      return GENERIC_TYPE_MAP[irType] || irType;
    },

    onFeatureStart() {
      return {
        notes: [
          'Synthesized adapter active — otto composed this from detected tech + knowledge practices.',
          'otto will return a plan + directives; you author the code. Never auto-commit or auto-migrate.',
        ],
      };
    },

    generateFeature(ctx) {
      const ir = ctx?.ir;
      if (!ir) {
        return { files: [], notes: ['No active feature/IR. Start with otto_start_feature.'], followUps: [] };
      }
      if (!ir.schema?.confirmed) {
        return {
          files: [],
          notes: ['Schema is not confirmed. Add fields (otto_add_field) then otto_confirm_schema before generating.'],
          followUps: ['otto_confirm_schema'],
        };
      }

      // Resolve the target role: explicit IR role, else the best detected role.
      let role = ir.feature?.role;
      if (!role || !techForRole(config, role)) {
        role = detectedRoles(config).find((r) => getPractices(techForRole(config, r), ottoHome)) || detectedRoles(config)[0] || null;
      }
      const tech = role ? techForRole(config, role) : null;

      if (!role || !tech) {
        return {
          files: [],
          notes: [
            'No detected tech to synthesize against for this feature.',
            'Run otto_write_config to (re)detect the stack, or set the feature role explicitly.',
          ],
          followUps: ['otto_write_config'],
        };
      }

      const practices = getPractices(tech, ottoHome);
      const tokens = entityTokens(ir);
      const notes = [];
      const files = [];

      if (!practices) {
        // Honest gap: tech is detected but otto has not learned how to build in it.
        notes.push(
          `Role "${role}" runs "${tech}", which has no cataloged practices yet.`,
          'Author idiomatic code for this stack following its conventions, then capture what you learn.',
          `After building, add a practices block for "${tech}" to catalog.local.json and run /otto-sync-kb.`,
          ...schemaGuidance(ir, null)
        );
        return { files, notes, followUps: ['/otto-sync-kb'] };
      }

      const layout = practices.layout?.[role];
      notes.push(
        `Synthesized plan for "${tech}" (role: ${role}). otto emits NO code for synthesized stacks — author idiomatic ${(practices.language || []).join('/') || tech} code per the directives below.`
      );
      if ((practices.conventions || []).length) {
        notes.push('Conventions:', ...practices.conventions.map((c) => `  - ${c}`));
      }
      if ((practices.directives || []).length) {
        notes.push('Directives:', ...practices.directives.map((d) => `  - ${d}`));
      }
      if ((practices.mcpPrinciples || []).length) {
        notes.push('MCP principles:', ...practices.mcpPrinciples.map((m) => `  - ${m}`));
      }
      notes.push(...schemaGuidance(ir, practices));

      if (layout?.files?.length) {
        for (const f of layout.files) {
          files.push({
            path: applyTokens(f.path, tokens),
            status: 'create',
            note: applyTokens(f.purpose, tokens),
          });
        }
      } else {
        notes.push(
          `No file layout cataloged for "${tech}" in role "${role}". Author files following the conventions above; consider adding a layout to catalog.local.json.`
        );
      }

      const followUps = ['Author each planned file per its purpose + the directives.', 'Wire the feature into the app (routing/navigation) matching existing patterns.'];
      if (practices.commands?.dev) followUps.push(`Verify locally: ${practices.commands.dev}`);
      followUps.push('If you learned something reusable about this stack, update catalog.local.json and run /otto-sync-kb.');

      return { files, notes, followUps };
    },

    generatePartial(ctx) {
      // Synthesis is directive-based; parts are folded into the single plan.
      return adapter.generateFeature(ctx);
    },

    runCodegen(ctx) {
      const role = ctx?.ir?.feature?.role || detectedRoles(config)[0];
      const tech = role ? techForRole(config, role) : null;
      const practices = tech ? getPractices(tech, ottoHome) : null;
      const commands = [];
      if (practices?.commands?.build) commands.push(practices.commands.build);
      return {
        commands,
        notes: commands.length
          ? [`Build command for ${tech}.`]
          : [`No codegen/build command cataloged for ${tech || 'the detected stack'}.`],
      };
    },

    preflight(ctx, scope) {
      return {
        checks: [],
        notes: [`Synthesized adapter has no executable preflight for scope "${scope}". Rely on cataloged directives + the project's own scripts.`],
      };
    },
  };

  return adapter;
}

/** True when a config has enough detection signal to synthesize a useful adapter. */
export function canSynthesize(config) {
  return detectedRoles(config).length > 0;
}

export default synthesizeAdapter;
