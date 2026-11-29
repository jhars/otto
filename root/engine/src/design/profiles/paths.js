import fs from 'fs';
import path from 'path';

export function uiAppDir(config, role) {
  const root = (config.roles && config.roles[role]) || path.join(config.repoRoot, role);
  if (!fs.existsSync(root)) return root;
  if (fs.existsSync(path.join(root, 'angular.json')) || fs.existsSync(path.join(root, 'package.json'))) {
    return root;
  }
  let fallback = root;
  try {
    for (const name of fs.readdirSync(root)) {
      if (name.startsWith('otto.local') || name === 'src-tauri') continue;
      const dir = path.join(root, name);
      let st;
      try { st = fs.statSync(dir); } catch { continue; }
      if (!st.isDirectory()) continue;
      if (fs.existsSync(path.join(dir, 'angular.json'))) return dir;
      if (fs.existsSync(path.join(dir, 'package.json'))) fallback = dir;
    }
  } catch {
    /* unreadable slot */
  }
  return fallback;
}

export function repoRel(ctx, abs) {
  const rel = path.relative(ctx.config.repoRoot, abs);
  if (rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error(`Design path escapes the repo: ${abs}`);
  }
  return rel.split(path.sep).join('/');
}

export function readDeps(dir) {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
    return { ...pkg.dependencies, ...pkg.devDependencies };
  } catch {
    return {};
  }
}
