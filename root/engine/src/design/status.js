import fs from 'fs';
import path from 'path';
import {
  readDesignLink,
  writeDesignLink,
  readFigmaToken,
  saveFigmaToken,
  tokenPresent,
  maskedToken,
} from './link.js';
import { parseFigmaUrl, getMe, getFileMeta } from './figmaClient.js';
import { designSupportReport } from './profiles/resolve.js';

function newest(repoRoot, folder, limit = 5) {
  const dir = path.join(repoRoot, 'UIDesign', folder);
  if (!fs.existsSync(dir)) return [];
  const files = [];
  for (const name of fs.readdirSync(dir)) {
    const abs = path.join(dir, name);
    let st;
    try { st = fs.statSync(abs); } catch { continue; }
    if (!st.isFile()) continue;
    files.push({
      name,
      path: path.relative(repoRoot, abs).split(path.sep).join('/'),
      mtime: st.mtime.toISOString(),
    });
  }
  return files.sort((a, b) => b.mtime.localeCompare(a.mtime)).slice(0, limit);
}

function lastExtract(repoRoot) {
  try {
    const session = JSON.parse(fs.readFileSync(path.join(repoRoot, '.otto', 'current-session.json'), 'utf8'));
    return session?.ir?.design?.extractedAt || null;
  } catch {
    return null;
  }
}

export function designStatus(repoRoot, config) {
  const link = readDesignLink(repoRoot);
  const local = link.local
    ? { ...link.local, exists: Boolean(link.local.path) && fs.existsSync(link.local.path) }
    : null;
  const adapter = config?.activePattern === 'otto-gmf'
    ? { design() {}, codeToDesign() {} }
    : null;
  return {
    tokenPresent: tokenPresent(repoRoot),
    tokenMask: maskedToken(repoRoot),
    cloud: link.cloud,
    local,
    lastTest: link.lastTest,
    pluginInstalled: fs.existsSync(path.join(repoRoot, 'UIDesign', 'figma-plugin', 'manifest.json')),
    pluginPath: 'UIDesign/figma-plugin',
    imports: newest(repoRoot, 'imports-from-figma'),
    exports: newest(repoRoot, 'exports-to-figma'),
    extractedAt: lastExtract(repoRoot),
    support: designSupportReport({ ...config, repoRoot }, adapter),
    note: 'Cloud URL is what the agent reads. Local path is the Figma Desktop file you have open. .fig files are not parsed. Import and export JSON with the plugin.',
  };
}

export function saveCloudLink(repoRoot, { url, token } = {}) {
  const tokenResult = saveFigmaToken(repoRoot, token);
  let cloud = readDesignLink(repoRoot).cloud;
  if (url) {
    const parsed = parseFigmaUrl(url);
    cloud = {
      url: String(url).trim(),
      fileKey: parsed.fileKey,
      nodeId: parsed.nodeId,
      updatedAt: new Date().toISOString(),
    };
    writeDesignLink(repoRoot, { cloud });
  }
  return { tokenSaved: tokenResult.saved, tokenPresent: tokenResult.present, cloud };
}

export function saveLocalLink(repoRoot, { name, path: localPath } = {}) {
  const local = {
    name: name ? String(name) : null,
    path: localPath ? String(localPath) : null,
    updatedAt: new Date().toISOString(),
  };
  writeDesignLink(repoRoot, { local });
  return local;
}

export async function testDesignConnection(repoRoot, { token, url } = {}) {
  if (token) saveFigmaToken(repoRoot, token);
  const use = readFigmaToken(repoRoot);
  const result = { token: 'missing', file: null, message: null, at: new Date().toISOString() };
  if (!use) {
    result.message = 'No Figma token saved.';
    writeDesignLink(repoRoot, { lastTest: result });
    return result;
  }
  try {
    await getMe(use);
    result.token = 'ok';
  } catch (error) {
    result.token = 'error';
    result.message = error.message;
    writeDesignLink(repoRoot, { lastTest: result });
    return result;
  }
  const link = readDesignLink(repoRoot);
  const target = url || link.cloud?.url;
  if (target) {
    try {
      const parsed = parseFigmaUrl(target);
      const meta = await getFileMeta(parsed.fileKey, use);
      result.file = 'ok';
      result.fileName = meta.name || parsed.fileKey;
    } catch (error) {
      result.file = 'error';
      result.message = error.message;
    }
  }
  writeDesignLink(repoRoot, { lastTest: result });
  return result;
}
