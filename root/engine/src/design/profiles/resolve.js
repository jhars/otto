import fs from 'fs';
import path from 'path';
import { angularProfile } from './angular.js';
import { reactWebviewProfile } from './reactWebview.js';
import { uiAppDir, readDeps } from './paths.js';

export function techsForRole(config, role) {
  const set = new Set();
  const detected = config?.detected?.roles?.[role];
  if (detected?.tech) set.add(detected.tech);
  for (const t of detected?.techs || []) if (t) set.add(t);
  for (const app of detected?.apps || []) {
    if (app.tech) set.add(app.tech);
    for (const t of app.techs || []) if (t) set.add(t);
  }
  const fromPattern = config?.patternMeta?.stack?.[role];
  if (fromPattern) set.add(fromPattern);
  return [...set];
}

function isWebReact(deps) {
  if (!deps.react) return false;
  if (deps['react-native'] && !deps['react-dom']) return false;
  return Boolean(deps['react-dom'] || deps.vite || deps['@tauri-apps/api'] || deps.electron);
}

const NON_WEB = new Set([
  'flutter', 'dotnet-maui', 'native-ios', 'native-android', 'react-native-expo', 'react-native',
]);
const WEB_OR_SHELL = new Set(['angular', 'react-vite', 'nextjs', 'tauri', 'electron']);

/**
 * Profile for a role, or null when only a curated adapter (or nobody) can map it.
 * React Native is intentionally not a profile — otto-gmf's adapter owns that.
 * Flutter, MAUI, and native mobile stay unmapped even if another app in the
 * slot has a package.json.
 */
export function resolveDesignProfile(config, role) {
  const techs = techsForRole(config, role || 'client');
  const explicitNonWeb = techs.some((t) => NON_WEB.has(t));
  const explicitWeb = techs.some((t) => WEB_OR_SHELL.has(t));
  if (explicitNonWeb && !explicitWeb) return null;

  const dir = uiAppDir(config, role || 'client');
  if (techs.includes('angular') || fs.existsSync(path.join(dir, 'angular.json'))) {
    return angularProfile;
  }
  const deps = readDeps(dir);
  const desktop = techs.includes('tauri') || techs.includes('electron') || Boolean(deps['@tauri-apps/api']);
  const webReact = techs.includes('react-vite') || techs.includes('nextjs') || isWebReact(deps);
  if (webReact || (desktop && isWebReact(deps))) return reactWebviewProfile;
  return null;
}

export function classifyRole(config, role, adapter) {
  const profile = resolveDesignProfile(config, role);
  if (profile) {
    return {
      role,
      tier: 'profile',
      id: profile.id,
      designToCode: 'automatic',
      codeToDesign: 'automatic',
      note: profile.id === 'react-webview' && techsForRole(config, role).some((t) => t === 'tauri' || t === 'electron')
        ? 'UI maps to the webview frontend. The native shell is not generated.'
        : null,
    };
  }
  const adapterDesign = adapter && typeof adapter.design === 'function';
  const rn = techsForRole(config, role).includes('react-native-expo')
    || config?.activePattern === 'otto-gmf' && role === 'client';
  if (adapterDesign && rn) {
    return {
      role,
      tier: 'adapter',
      id: 'react-native',
      designToCode: 'automatic',
      codeToDesign: typeof adapter.codeToDesign === 'function' ? 'automatic' : 'agent',
      note: null,
    };
  }
  return {
    role,
    tier: 'unmapped',
    id: null,
    designToCode: 'agent',
    codeToDesign: 'agent',
    note: 'Extract still works. Author UI from the Design IR, or add a design profile for this stack.',
  };
}

export function designSupportReport(config, adapter) {
  return ['client', 'webApps'].map((role) => classifyRole(config, role, adapter));
}
