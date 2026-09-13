#!/usr/bin/env node
/**
 * generate.js — render the knowledge repository's markdown views from catalog.json.
 *
 * The catalog (catalog.json) is the single source of truth. This script regenerates:
 *   - stacks/<id>.md  — one human-readable page per cataloged tech
 *   - INDEX.md        — an index grouped by role
 *
 * The generated markdown is derived and safe to delete; edit catalog.json, then run:
 *   node root/knowledge/generate.js
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CATALOG = path.join(__dirname, 'catalog.json');
const STACKS_DIR = path.join(__dirname, 'stacks');
const INDEX = path.join(__dirname, 'INDEX.md');

const GEN_BANNER = '<!-- GENERATED from catalog.json by generate.js — do not edit by hand. -->';

function roleLabel(stack) {
  return stack.platform ? `${stack.role} (${stack.platform})` : stack.role;
}

function stackPage(stack) {
  const lines = [GEN_BANNER, '', `# ${stack.name}`, ''];
  lines.push(`- **id:** \`${stack.id}\``);
  lines.push(`- **Role:** ${roleLabel(stack)}`);
  if (stack.category) lines.push(`- **Category:** ${stack.category}`);
  const versions = (stack.versionsSeen || []).length ? stack.versionsSeen.join(', ') : '_(none captured yet)_';
  lines.push(`- **Versions seen:** ${versions}`);
  if ((stack.markers || []).length) {
    lines.push(`- **Recognition markers:** ${stack.markers.map((m) => `\`${m}\``).join(', ')}`);
  }
  lines.push('', stack.summary || '', '');

  if ((stack.packages || []).length) {
    lines.push('## Packages & tools', '');
    lines.push('| Package | Version | What it\'s for |');
    lines.push('| --- | --- | --- |');
    for (const p of stack.packages) {
      const ver = p.version || '_(unverified)_';
      lines.push(`| \`${p.name}\` | ${ver} | ${p.description} |`);
    }
    lines.push('');
  }

  if ((stack.notes || []).length) {
    lines.push('## Notes', '');
    for (const n of stack.notes) lines.push(`- ${n}`);
    lines.push('');
  }

  const meta = [];
  if (stack.firstCataloged) meta.push(`first cataloged ${stack.firstCataloged}`);
  if (stack.lastUpdated) meta.push(`last updated ${stack.lastUpdated}`);
  if (meta.length) lines.push('---', '', `_${meta.join(' · ')}_`, '');

  return lines.join('\n');
}

function indexPage(stacks) {
  const lines = [GEN_BANNER, '', '# Otto Knowledge Repository — Index', ''];
  lines.push('Cataloged tech-stack knowledge. Source of truth: `catalog.json`.', '');
  const byRole = {};
  for (const s of stacks) (byRole[s.role] ||= []).push(s);
  const roleOrder = ['client', 'server', 'webApps', 'database', 'shared', 'tooling', 'infra'];
  const roles = Object.keys(byRole).sort((a, b) => {
    const ai = roleOrder.indexOf(a);
    const bi = roleOrder.indexOf(b);
    return (ai < 0 ? 99 : ai) - (bi < 0 ? 99 : bi);
  });
  for (const role of roles) {
    lines.push(`## ${role}`, '');
    for (const s of byRole[role].sort((a, b) => a.name.localeCompare(b.name))) {
      const plat = s.platform ? ` _(${s.platform})_` : '';
      const vers = (s.versionsSeen || []).length ? ` — ${s.versionsSeen.join(', ')}` : '';
      lines.push(`- [${s.name}](stacks/${s.id}.md)${plat}${vers} — ${s.summary}`);
    }
    lines.push('');
  }
  lines.push('---', '', `_${stacks.length} stack(s) cataloged. Regenerate with \`node root/knowledge/generate.js\`._`, '');
  return lines.join('\n');
}

function main() {
  const catalog = JSON.parse(fs.readFileSync(CATALOG, 'utf8'));
  const stacks = Array.isArray(catalog.stacks) ? catalog.stacks : [];

  fs.mkdirSync(STACKS_DIR, { recursive: true });

  // Remove stale generated pages (any .md whose id is no longer in the catalog).
  const wantIds = new Set(stacks.map((s) => s.id));
  for (const f of fs.existsSync(STACKS_DIR) ? fs.readdirSync(STACKS_DIR) : []) {
    if (f.endsWith('.md') && !wantIds.has(f.replace(/\.md$/, ''))) {
      fs.unlinkSync(path.join(STACKS_DIR, f));
    }
  }

  for (const stack of stacks) {
    fs.writeFileSync(path.join(STACKS_DIR, `${stack.id}.md`), stackPage(stack) + '\n');
  }
  fs.writeFileSync(INDEX, indexPage(stacks) + '\n');

  console.error(`[knowledge] generated ${stacks.length} stack page(s) + INDEX.md`);
  for (const s of stacks) console.error(`  stacks/${s.id}.md`);
}

main();
