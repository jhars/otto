#!/usr/bin/env node
/**
 * sync-kb.js — reconcile locally-learned knowledge with the canonical catalog.
 *
 * Otto learns stacks/practices into root/knowledge/catalog.local.json while working
 * in a localized environment. This script promotes those local entries into the
 * canonical root/knowledge/catalog.json (the synced source of truth), regenerates
 * the markdown views, and optionally pushes the result to the remote Otto Root Repo.
 *
 * Safety: `--push` is the ONLY mode that touches git, and only when explicitly asked.
 * The default mode is a read-only status diff.
 *
 * Usage:
 *   node tools/sync-kb.js                 # status: what would be promoted (no writes)
 *   node tools/sync-kb.js --promote       # merge local -> canonical + regenerate views + clear overlay
 *   node tools/sync-kb.js --promote --keep-local   # promote but leave the overlay intact
 *   node tools/sync-kb.js --push          # promote, then git add/commit/push in the otto repo
 *   node tools/sync-kb.js --push --message "kb: react-vite practices"
 */
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
import { loadCatalog, canonicalPath, localPath } from '../root/knowledge/loadCatalog.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OTTO_HOME = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const args = { mode: 'status', keepLocal: false, message: null };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--promote') args.mode = args.mode === 'push' ? 'push' : 'promote';
    else if (a === '--push') args.mode = 'push';
    else if (a === '--keep-local') args.keepLocal = true;
    else if (a === '--message' || a === '-m') args.message = argv[++i];
    else if (a === '--otto-home') args.ottoHome = argv[++i];
  }
  return args;
}

function readJSON(p) {
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

/** Diff the local overlay against canonical: which ids are new vs overrides. */
function diff(ottoHome) {
  const { canonical, local } = loadCatalog(ottoHome);
  const canonicalIds = new Set((canonical?.stacks || []).map((s) => s.id));
  const localStacks = local?.stacks || [];
  const added = [];
  const updated = [];
  for (const s of localStacks) {
    (canonicalIds.has(s.id) ? updated : added).push(s.id);
  }
  return { canonical, local, localStacks, added, updated };
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function promote(ottoHome, { keepLocal }) {
  const { canonical, localStacks, added, updated } = diff(ottoHome);
  if (!localStacks.length) {
    console.log('Nothing to promote — catalog.local.json has no stacks.');
    return { added, updated, changed: false };
  }

  const merged = { ...canonical };
  merged.stacks = [...(canonical.stacks || [])];
  const idx = new Map(merged.stacks.map((s, i) => [s.id, i]));
  for (const s of localStacks) {
    const clean = { ...s };
    delete clean._local;
    if (idx.has(s.id)) merged.stacks[idx.get(s.id)] = clean;
    else {
      idx.set(s.id, merged.stacks.length);
      merged.stacks.push(clean);
    }
  }
  merged.updatedAt = today();

  fs.writeFileSync(canonicalPath(ottoHome), JSON.stringify(merged, null, 2) + '\n');
  console.log(`Promoted ${localStacks.length} stack(s) into ${path.relative(OTTO_HOME, canonicalPath(ottoHome))}`);
  if (added.length) console.log(`  added:   ${added.join(', ')}`);
  if (updated.length) console.log(`  updated: ${updated.join(', ')}`);

  // Regenerate the markdown views from the now-canonical catalog.
  try {
    execFileSync('node', [path.join(ottoHome, 'root', 'knowledge', 'generate.js')], { stdio: 'inherit' });
  } catch (e) {
    console.error(`[sync-kb] view regeneration failed: ${e.message}`);
  }

  if (!keepLocal) {
    const lp = localPath(ottoHome);
    const localRaw = readJSON(lp);
    localRaw.stacks = [];
    localRaw.updatedAt = today();
    fs.writeFileSync(lp, JSON.stringify(localRaw, null, 2) + '\n');
    console.log('Cleared promoted entries from catalog.local.json.');
  }

  return { added, updated, changed: true };
}

function push(ottoHome, message) {
  const files = [
    path.relative(ottoHome, canonicalPath(ottoHome)),
    path.relative(ottoHome, localPath(ottoHome)),
    'root/knowledge/stacks',
    'root/knowledge/INDEX.md',
  ];
  const git = (argsList) => execFileSync('git', ['-C', ottoHome, ...argsList], { stdio: 'inherit' });
  try {
    git(['add', ...files]);
    git(['commit', '-m', message || `kb: sync local learnings (${today()})`]);
    git(['push']);
    console.log('Pushed knowledge sync to the remote Otto Root Repo.');
  } catch (e) {
    console.error(`[sync-kb] git push failed: ${e.message}`);
    console.error('Resolve the git issue and re-run, or push manually.');
    process.exitCode = 1;
  }
}

function main() {
  const args = parseArgs(process.argv);
  const ottoHome = args.ottoHome || OTTO_HOME;

  if (args.mode === 'status') {
    const { added, updated, localStacks } = diff(ottoHome);
    console.log('otto knowledge sync — status (no changes written)');
    console.log(`  local overlay: ${localStacks.length} stack(s)`);
    console.log(`  would add:     ${added.length ? added.join(', ') : '(none)'}`);
    console.log(`  would update:  ${updated.length ? updated.join(', ') : '(none)'}`);
    console.log('\nRun with --promote to merge into the canonical catalog, or --push to also sync upstream.');
    return;
  }

  const result = promote(ottoHome, { keepLocal: args.keepLocal });

  if (args.mode === 'push') {
    if (!result.changed) {
      console.log('Nothing promoted; skipping push.');
      return;
    }
    push(ottoHome, args.message);
  } else {
    console.log('\nPromoted locally. To sync upstream, run: node tools/sync-kb.js --push');
  }
}

main();
