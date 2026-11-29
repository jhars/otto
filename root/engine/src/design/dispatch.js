import fs from 'fs';
import path from 'path';
import { readDesignLink, readFigmaToken } from './link.js';
import { parseFigmaUrl, getFile, getNode } from './figmaClient.js';
import { figmaToDesign, stripStyles, guidedScaffold } from './parseFigma.js';
import { exportDocument } from './serialize.js';
import { resolveDesignProfile } from './profiles/resolve.js';

function safeName(name) {
  return String(name || 'Screen').replace(/[^a-zA-Z0-9_-]+/g, '') || 'Screen';
}

function writeJson(repoRoot, folder, filename, body) {
  const dir = path.join(repoRoot, 'UIDesign', folder);
  fs.mkdirSync(dir, { recursive: true });
  const abs = path.join(dir, filename);
  fs.writeFileSync(abs, JSON.stringify(body, null, 2));
  return path.relative(repoRoot, abs).split(path.sep).join('/');
}

export async function setDesign(session, config, args = {}) {
  session.ensure({
    description: args.description || 'design',
    entityName: args.componentName || null,
    role: args.role || null,
  });
  const link = readDesignLink(config.repoRoot);
  const url = args.url || link.cloud?.url;
  if (!url) {
    return {
      success: false,
      error: 'No Figma URL. Pass url, or save one on the dashboard Figma tab (otto dashboard).',
    };
  }
  let parsed;
  try {
    parsed = parseFigmaUrl(url);
  } catch (error) {
    return { success: false, error: error.message };
  }
  const design = session.ir.setDesign({
    source: 'figma',
    url,
    fileKey: parsed.fileKey,
    nodeId: parsed.nodeId,
    ref: parsed.nodeId || parsed.fileKey,
  });
  if (args.role) session.ir.feature.role = args.role;
  session.setStep('design');
  session.log('set_design', { url, fileKey: parsed.fileKey, nodeId: parsed.nodeId });
  return {
    success: true,
    fileKey: parsed.fileKey,
    nodeId: parsed.nodeId,
    design,
    nextStep: 'otto_extract_design',
  };
}

export async function extractDesign(session, config, args = {}) {
  session.ensure({ description: 'design', role: args.role || null, entityName: args.componentName || null });
  const link = readDesignLink(config.repoRoot);
  const current = session.ir.design || {};
  const fileKey = current.fileKey || link.cloud?.fileKey;
  const nodeId = current.nodeId || link.cloud?.nodeId || null;
  if (!fileKey) {
    return { success: false, error: 'No Figma file set. Call otto_set_design or save a URL in the dashboard.' };
  }
  const token = readFigmaToken(config.repoRoot);
  if (!token) {
    return {
      success: false,
      error: 'Figma token missing. Save it on the dashboard Figma tab or set FIGMA_API_TOKEN.',
    };
  }
  const mode = args.mode || 'full';
  if (!['full', 'structure', 'guided'].includes(mode)) {
    return { success: false, error: `Unknown mode "${mode}". Use full, structure, or guided.` };
  }
  let tree;
  try {
    if (mode === 'guided') {
      tree = guidedScaffold(args.componentName || session.ir.feature.entityName || 'Screen');
    } else {
      const payload = nodeId
        ? await getNode(fileKey, nodeId, token)
        : await getFile(fileKey, token);
      tree = figmaToDesign(payload);
      if (mode === 'structure') tree = stripStyles(tree);
    }
  } catch (error) {
    return { success: false, error: error.message };
  }
  const name = safeName(args.componentName || tree.name || 'Screen');
  session.ir.setDesign({
    source: 'figma',
    url: current.url || link.cloud?.url || null,
    fileKey,
    nodeId,
    mode,
    tree,
    extracted: true,
    extractedAt: new Date().toISOString(),
  });
  session.ir.components = [{ name, role: args.role || session.ir.feature.role || null, source: 'design' }];
  const importPath = writeJson(config.repoRoot, 'imports-from-figma', `${name}.design.json`, {
    name,
    mode,
    extractedAt: session.ir.design.extractedAt,
    tree,
  });
  session.setStep('design');
  session.log('extract_design', { mode, name, importPath });
  return { success: true, mode, name, importPath, tree, nextStep: 'otto_design_to_code' };
}

function adapterCtx(context) {
  const { config, session, logger } = context;
  return {
    config,
    ir: session.currentSession ? session.ir.toJSON() : null,
    roles: config.roles,
    logger: logger || console,
  };
}

function unmapped(session) {
  return {
    files: [],
    notes: [
      'This stack has no design mapper. The Design IR is on the session (otto_get_session → ir.design.tree).',
      'Author the UI next to sibling files in the role slot.',
      'Flutter, .NET MAUI, and native iOS/Android are not generated from Figma.',
      'Tauri and Electron shells are not generated. A React or Angular webview can be mapped; Rust and native controls cannot.',
    ],
    design: session.ir.design,
    followUps: [],
  };
}

export async function designToCode(context, args = {}) {
  const { session, adapter, config } = context;
  session.ensure({ description: 'design', role: args.role || null, entityName: args.componentName || null });
  const tree = session.ir.design?.tree;
  if (!tree) {
    return { success: false, error: 'No design tree. Call otto_extract_design first.', followUps: ['otto_extract_design'] };
  }
  const role = args.role || session.ir.feature.role || 'client';
  const options = {
    ...args,
    role,
    tree,
    mode: args.mode || session.ir.design.mode || 'full',
    componentName: args.componentName || session.ir.feature.entityName || tree.name,
  };
  const ctx = adapterCtx(context);
  let result = null;
  if (typeof adapter.design === 'function') {
    result = await adapter.design(ctx, options);
  }
  if (!result || result.fallThrough) {
    const profile = resolveDesignProfile(config, role);
    result = profile ? profile.designToCode(ctx, options) : unmapped(session);
  }
  session.log('design_to_code', { role, componentName: options.componentName });
  return { success: true, dryRun: true, role, ...result };
}

export async function codeToDesign(context, args = {}) {
  const { session, adapter, config } = context;
  session.ensure({ description: 'design', role: args.role || null });
  const role = args.role || session.ir.feature.role || 'client';
  const paths = args.paths || [];
  if (!paths.length) {
    return { success: false, error: 'Pass paths: source files to read back into a design.' };
  }
  const ctx = adapterCtx(context);
  let parsed = null;
  if (typeof adapter.codeToDesign === 'function') {
    parsed = await adapter.codeToDesign(ctx, { paths, role });
  }
  if (!parsed || parsed.fallThrough) {
    const profile = resolveDesignProfile(config, role);
    if (profile) parsed = profile.codeToDesign(ctx, { paths, role });
    else {
      parsed = {
        components: [],
        notes: [
          'No source parser for this stack. The Figma plugin still imports any figmaStructure JSON placed in UIDesign/exports-to-figma/.',
        ],
      };
    }
  }
  const wrote = [];
  for (const comp of parsed.components || []) {
    if (!comp?.tree) continue;
    const body = exportDocument(comp.name, comp.tree);
    wrote.push(writeJson(config.repoRoot, 'exports-to-figma', `${safeName(comp.name)}-export.json`, body));
  }
  if (parsed.components?.[0]?.tree) {
    session.ir.setDesign({
      source: 'code',
      tree: parsed.components[0].tree,
      extracted: true,
      extractedAt: new Date().toISOString(),
    });
  }
  session.log('code_to_design', { role, wrote });
  return {
    success: wrote.length > 0 || (parsed.notes || []).length > 0,
    wrote,
    notes: parsed.notes || [],
    plugin: 'Open Figma Desktop → Plugins → Development → Import Otto Design, and paste the export JSON.',
  };
}
