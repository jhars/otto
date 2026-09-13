#!/usr/bin/env node
/**
 * ingest.js - fold a stack-manifest.json (from an external-build-environment
 * probe) into the knowledge catalog, then regenerate the markdown views.
 *
 * A manifest carries the residual facts the host cannot read on its own - e.g. a
 * Tauri app that lives on the Mac but builds inside a Parallels Windows VM. In the
 * default shared-folder model the VM drops the manifest into the app's shared
 * folder (probe.ps1) and the host picks it up (root/knowledge/probe/sync-manifest.sh).
 * ingest matches it to a catalog entry by `stackId` and fills in the VM-runtime
 * facts: exact toolchain versions (rustup/node/npm/cmake/WebView2), installed
 * targets, produced installers, and provenance.
 *
 * It is conservative: it never fabricates versions, never deletes curated
 * packages/notes, and only fills a `version: null` when the manifest supplies one.
 *
 * Usage:
 *   node root/knowledge/probe/ingest.js <path/to/stack-manifest.json>
 */
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CATALOG = path.join(__dirname, '..', 'catalog.json');
const GENERATE = path.join(__dirname, '..', 'generate.js');

function fail(msg) {
  console.error(`[ingest] ${msg}`);
  process.exit(1);
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

const manifestPath = process.argv[2];
if (!manifestPath) fail('usage: node ingest.js <stack-manifest.json>');
if (!fs.existsSync(manifestPath)) fail(`manifest not found: ${manifestPath}`);

let manifest;
try {
  // Strip a leading UTF-8 BOM — Windows PowerShell 5.x `Out-File -Encoding utf8`
  // prepends one (EF BB BF), which JSON.parse rejects.
  const raw = fs.readFileSync(manifestPath, 'utf8').replace(/^\uFEFF/, '');
  manifest = JSON.parse(raw);
} catch (e) {
  fail(`manifest is not valid JSON: ${e.message}`);
}
if (!manifest.stackId) fail('manifest has no stackId; cannot match a catalog entry');

const catalog = JSON.parse(fs.readFileSync(CATALOG, 'utf8'));
const stack = (catalog.stacks || []).find((s) => s.id === manifest.stackId);
if (!stack) {
  fail(
    `no catalog entry with id "${manifest.stackId}". Add a stub in catalog.json ` +
      `(id/name/role/summary) first, then re-run ingest.`
  );
}

// Build name -> version from manifest packages + toolchain.
const versionByName = new Map();
for (const p of manifest.packages || []) {
  if (p && p.name && p.version && !versionByName.has(p.name)) versionByName.set(p.name, String(p.version));
}
for (const t of manifest.toolchain || []) {
  if (t && t.name && t.version && !versionByName.has(t.name)) versionByName.set(t.name, String(t.version));
}

const changes = [];

// 1) Fill null versions on existing curated packages.
stack.packages = stack.packages || [];
for (const pkg of stack.packages) {
  if ((pkg.version == null || pkg.version === '') && versionByName.has(pkg.name)) {
    pkg.version = versionByName.get(pkg.name);
    changes.push(`version ${pkg.name} -> ${pkg.version}`);
  }
}

// 2) Add build-toolchain tools that aren't cataloged yet (these are the VM-only facts).
const known = new Set(stack.packages.map((p) => p.name));
for (const t of manifest.toolchain || []) {
  if (!t || !t.name || known.has(t.name)) continue;
  stack.packages.push({
    name: t.name,
    version: t.version ? String(t.version) : null,
    description: t.description || 'Build-environment tool captured by the stack probe.',
  });
  known.add(t.name);
  changes.push(`+tool ${t.name}${t.version ? ' ' + t.version : ''}`);
}

// 2b) MSVC toolset — probe.ps1 doesn't emit it as a tool, but `tauri info` reports
// it. Parse it from the raw diagnostic so the Windows C++ toolchain is cataloged.
const rawInfo = (manifest.raw && manifest.raw.tauriInfo) || '';
const msvc = (String(rawInfo).match(/MSVC:\s*(.+)/) || [])[1];
if (msvc && !known.has('MSVC')) {
  stack.packages.push({
    name: 'MSVC',
    version: msvc.trim(),
    description: 'Microsoft Visual C++ build tools (the native linker/CRT the Windows MSVC target builds against).',
  });
  known.add('MSVC');
  changes.push(`+tool MSVC ${msvc.trim()}`);
}

// 3) Record the framework version in versionsSeen (prefer the framework crate/pkg).
stack.versionsSeen = stack.versionsSeen || [];
const frameworkVersion =
  versionByName.get('tauri') ||
  versionByName.get('@tauri-apps/api') ||
  (manifest.app && manifest.app.version) ||
  null;
if (frameworkVersion && !stack.versionsSeen.includes(frameworkVersion)) {
  stack.versionsSeen.push(frameworkVersion);
  changes.push(`+versionSeen ${frameworkVersion}`);
}

// 4) Provenance note (replace any prior probe-provenance line, keep other notes).
stack.notes = (stack.notes || []).filter((n) => !/^Populated from an? .*probe/i.test(n));
const src = manifest.source || {};
const targets = (manifest.targets || []).join(', ');
stack.notes.push(
  `Populated from a ${src.env || 'external'} ${src.access || ''} probe on ${today()}` +
    `${src.host ? ` (host ${src.host})` : ''}` +
    `${targets ? `; targets: ${targets}` : ''}. ` +
    `Refresh with root/knowledge/probe/sync-manifest.sh; see root/docs/OTTO_EXTERNAL_BUILD_ENVIRONMENTS.md.`
);

// 4b) Build note: installed targets + produced installers ("the builds"), replaced
// in place on each probe so it never accumulates.
stack.notes = stack.notes.filter((n) => !/^Build \(probe\):/i.test(n));
const targetList = (manifest.targets || []).join(', ');
const bundleList = (manifest.bundles || [])
  .map((b) => {
    const name = String(b.path || '').split(/[\\/]/).pop();
    const mb = b.sizeBytes ? ` (${(b.sizeBytes / 1048576).toFixed(1)} MB)` : '';
    return `${name}${mb}`;
  })
  .filter(Boolean)
  .join('; ');
if (targetList || bundleList) {
  stack.notes.push(
    `Build (probe): ` +
      (targetList ? `installed Rust targets: ${targetList}. ` : '') +
      (bundleList ? `Produced installers: ${bundleList}.` : '')
  );
  changes.push(`build note (${manifest.bundles ? manifest.bundles.length : 0} installer(s))`);
}

stack.lastUpdated = today();
catalog.updatedAt = today();

fs.writeFileSync(CATALOG, JSON.stringify(catalog, null, 2) + '\n');
console.error(`[ingest] updated catalog entry "${stack.id}" (${changes.length} change(s)):`);
for (const c of changes) console.error(`  - ${c}`);
if (changes.length === 0) console.error('  (no version/tool facts in the manifest to merge)');

// Regenerate the markdown views from the updated catalog.
try {
  execFileSync('node', [GENERATE], { stdio: 'inherit' });
} catch (e) {
  fail(`catalog updated but view regeneration failed: ${e.message}`);
}
