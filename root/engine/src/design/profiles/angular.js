import fs from 'fs';
import path from 'path';
import { pascal, kebab, withClassIds } from '../names.js';
import { stylesheet, parseStylesheet } from './css.js';
import { designToHtml, htmlToDesign } from './html.js';
import { uiAppDir, repoRel } from './paths.js';

function styleExt(appDir) {
  const pkgPath = path.join(appDir, 'package.json');
  try {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    const deps = { ...pkg.dependencies, ...pkg.devDependencies };
    if (deps.sass || deps['sass-embedded']) return 'scss';
  } catch { /* no package */ }
  try {
    const ang = fs.readFileSync(path.join(appDir, 'angular.json'), 'utf8');
    if (ang.includes('scss')) return 'scss';
  } catch { /* no angular.json */ }
  return 'css';
}

export const angularProfile = {
  id: 'angular',

  designToCode(ctx, options) {
    const tree = options.tree;
    const name = pascal(options.componentName || tree?.name || 'Screen');
    const folder = kebab(name);
    const ext = styleExt(uiAppDir(ctx.config, options.role || 'webApps'));
    const appDir = uiAppDir(ctx.config, options.role || 'webApps');
    const styled = withClassIds(tree);
    const html = `${designToHtml(styled, 0)}\n`;
    const css = stylesheet(styled);
    const selector = `app-${folder}`;
    const ts = `import { Component } from '@angular/core';

@Component({
  selector: '${selector}',
  standalone: true,
  templateUrl: './${folder}.component.html',
  styleUrl: './${folder}.component.${ext}',
})
export class ${name}Component {}
`;
    const base = path.join(appDir, 'src', 'app', folder);
    const files = [
      { path: repoRel(ctx, path.join(base, `${folder}.component.ts`)), contents: ts, status: 'create' },
      { path: repoRel(ctx, path.join(base, `${folder}.component.html`)), contents: html, status: 'create' },
      { path: repoRel(ctx, path.join(base, `${folder}.component.${ext}`)), contents: css, status: 'create' },
    ];
    for (const f of files) assertNotRust(f.path);
    return {
      files,
      notes: [
        `Angular design profile: standalone component ${name}Component (${ext}).`,
        'Layout, color, and type only. Angular Material, routing, and services are not generated.',
        'Dry-run file plan. Write these files only after approval.',
      ],
      followUps: [`Declare <${selector}> in the parent template that should show this screen.`],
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
        notes.push(`Skipped ${rel}: Tauri Rust sources are not design input.`);
        continue;
      }
      const htmlPath = htmlSibling(abs);
      const cssPath = cssSibling(abs, htmlPath);
      if (!htmlPath || !fs.existsSync(htmlPath)) {
        notes.push(`No component template next to ${rel}.`);
        continue;
      }
      const html = fs.readFileSync(htmlPath, 'utf8');
      const css = cssPath && fs.existsSync(cssPath) ? fs.readFileSync(cssPath, 'utf8') : '';
      const tree = htmlToDesign(html, parseStylesheet(css));
      const name = pascal(path.basename(htmlPath).replace(/\.component\.html$/, ''));
      components.push({ name, tree });
    }
    return { components, notes };
  },
};

function assertNotRust(relPath) {
  const norm = String(relPath).split(path.sep).join('/');
  if (norm.includes('src-tauri/') || norm.startsWith('src-tauri')) {
    throw new Error(`Refusing to write design output into the native shell: ${relPath}`);
  }
}

function resolveExisting(ctx, role, rel, appDir) {
  const candidates = [
    path.isAbsolute(rel) ? rel : null,
    path.join(ctx.config.repoRoot, rel),
    path.join(appDir, rel),
    ctx.roles?.[role] ? path.join(ctx.roles[role], rel) : null,
  ].filter(Boolean);
  return candidates.find((p) => fs.existsSync(p)) || null;
}

function htmlSibling(abs) {
  if (abs.endsWith('.html')) return abs;
  if (abs.endsWith('.component.ts')) return abs.replace(/\.component\.ts$/, '.component.html');
  return null;
}

function cssSibling(abs, htmlPath) {
  const stem = (htmlPath || abs).replace(/\.component\.html$/, '').replace(/\.component\.ts$/, '');
  if (fs.existsSync(`${stem}.component.scss`)) return `${stem}.component.scss`;
  if (fs.existsSync(`${stem}.component.css`)) return `${stem}.component.css`;
  return `${stem}.component.scss`;
}
