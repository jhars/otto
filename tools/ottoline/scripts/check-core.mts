/**
 * Self-check: text-model auto-pairing + link detection.
 * Run: `npx tsx scripts/check-core.mts`.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { backspace, fromString, insertChar, insertText, toString } from '../src/editing/textModel.js';
import { detectFileRefs } from '../src/links/detectPaths.js';
import { finalizeConnection } from '../src/connection.js';
import { desktopWindowTitle, formatGettingStarted } from '../src/gettingStarted.js';
import { discoverOttoProjects, filterProjects } from '../src/projects.js';

function assert(cond: boolean, msg: string): void {
  console.log(cond ? `  ok  ${msg}` : `  FAIL ${msg}`);
  if (!cond) process.exitCode = 1;
}

console.log('text model:');
let s = fromString('');
s = insertChar(s, '(');
assert(toString(s) === '()' && s.col === 1, 'typing ( auto-closes to () with caret inside');

s = insertChar(s, ')');
assert(toString(s) === '()' && s.col === 2, 'typing ) over existing ) skips instead of duplicating');

let q = insertChar(fromString(''), '"');
assert(toString(q) === '""' && q.col === 1, 'typing " auto-closes to "" with caret inside');

let pair = fromString('');
pair = insertChar(pair, '{');
pair = backspace(pair);
assert(toString(pair) === '' && pair.col === 0, 'backspace inside empty {} deletes both');

let multi = insertText(fromString(''), 'const a = {\n  b: 1,\n};');
assert(multi.lines.length === 3, 'paste inserts multiple lines literally (no auto-pairing)');

console.log('link detection:');
const projectRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ottoline-core-'));
fs.mkdirSync(path.join(projectRoot, 'src'));
fs.writeFileSync(path.join(projectRoot, 'src', 'app.tsx'), 'x');
const refs = detectFileRefs('see src/app.tsx:42 and ./src/app.tsx and nope.txt', projectRoot);
assert(refs.some((r) => r.relPath === path.join('src', 'app.tsx') && r.line === 42), 'detects src/app.tsx:42 with line');
assert(!refs.some((r) => r.relPath === 'nope.txt'), 'ignores non-existent files');
fs.rmSync(projectRoot, { recursive: true, force: true });

console.log('getting started:');
const base = {
  mode: 'terminal' as const,
  projectRoot: '/tmp/demo',
  projectName: 'demo',
  projectExists: true,
  configured: true,
  cursorCli: true,
  cursorApp: true,
  cursorApiKey: true,
  engineConnected: true,
  desktopInstalled: true,
  openedInCursor: false,
  openFailed: false,
  ottolineRoot: '/tmp/otto/tools/ottoline',
};
const pending = finalizeConnection(base);
assert(pending.properlyConnected === false, 'terminal stays unconnected until :connect opens Cursor');
const pendingText = formatGettingStarted(pending);
assert(pendingText.includes(':connect'), 'terminal guide tells you to :connect');
assert(pendingText.includes('npm run app:dev'), 'terminal guide includes the desktop launch');
assert(pendingText.includes('OttoLine — not connected'), 'terminal guide names the unconnected window title');

const ready = finalizeConnection({ ...base, openedInCursor: true });
assert(ready.properlyConnected === true, 'terminal is properly connected after Cursor opens');
assert(formatGettingStarted(ready).includes('properly connected'), 'connected terminal guide says properly connected');
assert(desktopWindowTitle(ready) === 'OttoLine — demo', 'connected window title carries the project name');

const desk = finalizeConnection({ ...base, mode: 'desktop' });
assert(desk.properlyConnected === true, 'desktop window is properly connected when Cursor and the key are available');
assert(
  formatGettingStarted(desk).startsWith('Desktop window · properly connected'),
  'desktop confirmation banner',
);

const deskBad = finalizeConnection({
  ...base,
  mode: 'desktop',
  cursorCli: false,
  cursorApp: false,
  cursorApiKey: false,
});
assert(deskBad.properlyConnected === false, 'desktop window is not connected when Cursor cannot be reached');
const badText = formatGettingStarted(deskBad);
assert(badText.includes('OttoLine — not connected'), 'unconnected window names its title');
assert(!badText.includes('properly connected'), 'unconnected desktop guide does not claim success');
assert(desktopWindowTitle(deskBad) === 'OttoLine — not connected', 'unconnected window title');

console.log('project discovery:');
const scanRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ottoline-projects-'));
const mk = (rel: string, cfg?: object): string => {
  const dir = path.join(scanRoot, rel);
  fs.mkdirSync(dir, { recursive: true });
  if (cfg) fs.writeFileSync(path.join(dir, 'otto.config.json'), JSON.stringify(cfg));
  return dir;
};
const framework = mk('otto', { projectName: 'otto' });
fs.mkdirSync(path.join(framework, 'root', 'engine', 'src'), { recursive: true });
fs.writeFileSync(path.join(framework, 'root', 'engine', 'src', 'index.js'), '');
mk('otto/tools/ottoline', { projectName: 'nested' });
const reporting = mk('xperience/otto-xp-universalreporting', { projectName: 'otto-xp-universalreporting' });
mk('xperience/agenda', { projectName: 'otto-xperience-AGENDA' });
mk('plain/app');
mk('deep/node_modules/pkg', { projectName: 'hidden-in-node-modules' });
mk('.hidden/proj', { projectName: 'hidden-dot' });

const found = await discoverOttoProjects({ sessionRoot: framework, ottoHome: framework, roots: [scanRoot] });
const names = found.map((f) => f.name);
assert(names[0] === 'otto' && found[0].isSession, 'session project is listed first');
assert(found[0].isFramework, 'framework install is tagged');
assert(names.includes('otto-xp-universalreporting') && names.includes('otto-xperience-AGENDA'), 'finds sibling Otto projects');
assert(!names.includes('nested'), 'does not descend into a found project');
assert(!names.includes('hidden-in-node-modules') && !names.includes('hidden-dot'), 'skips node_modules and dot folders');
assert(found.length === 3, 'lists only folders with otto.config.json');
const hits = filterProjects(found, 'universal rep');
assert(hits.length === 1 && hits[0].root === reporting, 'filter matches every typed term against name and path');
fs.rmSync(scanRoot, { recursive: true, force: true });

console.log(process.exitCode ? 'FAILED' : 'OK');
