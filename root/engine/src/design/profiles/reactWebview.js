import fs from 'fs';
import path from 'path';
import { pascal, withClassIds } from '../names.js';
import { stylesheet, parseStylesheet } from './css.js';
import { designToHtml, htmlToDesign } from './html.js';
import { uiAppDir, repoRel } from './paths.js';

export const reactWebviewProfile = {
  id: 'react-webview',

  designToCode(ctx, options) {
    const role = options.role || 'webApps';
    const tree = options.tree;
    const name = pascal(options.componentName || tree?.name || 'Screen');
    const appDir = uiAppDir(ctx.config, role);
    const styled = withClassIds(tree);
    const markup = designToHtml(styled, 2).replace(/ class="/g, ' className="');
    const css = stylesheet(styled);
    const tsx = `import './${name}.css';

export function ${name}() {
  return (
${markup}
  );
}
`;
    const base = path.join(appDir, 'src', 'components');
    const files = [
      { path: repoRel(ctx, path.join(base, `${name}.tsx`)), contents: tsx, status: 'create' },
      { path: repoRel(ctx, path.join(base, `${name}.css`)), contents: css, status: 'create' },
    ];
    for (const f of files) {
      const norm = f.path.split(path.sep).join('/');
      if (norm.includes('src-tauri/')) {
        throw new Error('Refusing to write design output into src-tauri. The webview source lives under src/.');
      }
    }
    const shellNote = role === 'client'
      ? 'Desktop shells (Tauri, Electron) keep this UI in the webview. No Rust, tauri.conf, or native controls are generated.'
      : 'React webview profile: JSX plus a plain stylesheet. Component libraries are not inferred.';
    return {
      files,
      notes: [
        `React design profile: ${name} in src/components.`,
        shellNote,
        'Dry-run file plan. Write these files only after approval.',
      ],
      followUps: [`Render <${name} /> from the screen that should show this design.`],
    };
  },

  codeToDesign(ctx, options) {
    const role = options.role || 'webApps';
    const appDir = uiAppDir(ctx.config, role);
    const components = [];
    const notes = [];
    for (const rel of options.paths || []) {
      const abs = resolveExisting(ctx, role, rel, appDir);
      if (!abs) {
        notes.push(`File not found: ${rel}`);
        continue;
      }
      if (abs.includes(`${path.sep}src-tauri${path.sep}`)) {
        notes.push(`Skipped ${rel}: native shell sources are not design input.`);
        continue;
      }
      const source = fs.readFileSync(abs, 'utf8');
      const cssPath = cssSibling(abs, source);
      const css = cssPath && fs.existsSync(cssPath) ? fs.readFileSync(cssPath, 'utf8') : '';
      const markup = extractReturnMarkup(source) || source;
      const tree = htmlToDesign(markup.replace(/className=/g, 'class='), parseStylesheet(css));
      const name = pascal(path.basename(abs).replace(/\.(tsx|jsx|js)$/, ''));
      components.push({ name, tree });
    }
    return { components, notes };
  },
};

function resolveExisting(ctx, role, rel, appDir) {
  const candidates = [
    path.isAbsolute(rel) ? rel : null,
    path.join(ctx.config.repoRoot, rel),
    path.join(appDir, rel),
    ctx.roles?.[role] ? path.join(ctx.roles[role], rel) : null,
  ].filter(Boolean);
  return candidates.find((p) => fs.existsSync(p)) || null;
}

function cssSibling(abs, source) {
  const importMatch = source.match(/import\s+['"](\.\/[^'"]+\.css)['"]/);
  if (importMatch) return path.resolve(path.dirname(abs), importMatch[1]);
  const stem = abs.replace(/\.(tsx|jsx|js)$/, '');
  if (fs.existsSync(`${stem}.css`)) return `${stem}.css`;
  return null;
}

function extractReturnMarkup(source) {
  const idx = source.search(/return\s*\(/);
  if (idx < 0) return null;
  const open = source.indexOf('(', idx);
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    if (source[i] === '(') depth += 1;
    else if (source[i] === ')') {
      depth -= 1;
      if (depth === 0) return source.slice(open + 1, i);
    }
  }
  return null;
}
