/**
 * Store, frame-selection, and OCR-helper checks for otto meeting.
 * Does not start a live screen recording.
 *
 *   node tools/meeting/selfcheck.js
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureCaptureBinary, runOcr } from '../../cli/lib/meetingCapture.js';
import { commitKeptFrames, dhash64, hamming, selectKeepIndices } from '../../cli/lib/meetingMedia.js';
import {
  createSession,
  enforceCap,
  rawBytes,
  readManifest,
  sessionDir,
  updateSession,
} from '../../cli/lib/meetingStore.js';

const ottoHome = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

function assert(cond, message) {
  if (!cond) throw new Error(message);
}

function checkHashes() {
  const same = dhash64(Buffer.alloc(72, 10));
  const other = Buffer.alloc(72, 10);
  for (let i = 0; i < 72; i += 3) other[i] = 200;
  const dist = hamming(same, dhash64(other));
  assert(dist > 5, `expected a changed frame to differ, got ${dist}`);

  const hashes = [];
  for (let i = 0; i < 40; i += 1) hashes.push(0n);
  hashes.push((1n << 10n) - 1n);
  const keep = selectKeepIndices(hashes, { heartbeatEvery: 30, minDistance: 5 });
  assert(keep[0] === 0, 'keeps the first frame');
  assert(keep.includes(30), `heartbeat frame missing: ${keep.join(',')}`);
  assert(keep.includes(40), `change frame missing: ${keep.join(',')}`);
  console.log('  hashes ok', keep.join(','));

  const flat = selectKeepIndices([0n, 0n, 0n], { means: [10, 11, 80], heartbeatEvery: 30, minDistance: 5 });
  assert(flat.includes(2), `brightness change should be kept, got ${flat.join(',')}`);
}

function checkCommitFrames() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'otto-frames-'));
  const scratch = path.join(dir, 'scratch');
  const frames = path.join(dir, 'frames');
  fs.mkdirSync(scratch);
  fs.mkdirSync(frames);
  const hash = Buffer.alloc(72 * 3);
  hash.fill(20, 0, 144);
  hash.fill(220, 144, 216);
  const hashPath = path.join(dir, 'hash.raw');
  fs.writeFileSync(hashPath, hash);
  for (let i = 1; i <= 3; i += 1) {
    fs.writeFileSync(path.join(scratch, `f-${String(i).padStart(6, '0')}.jpg`), Buffer.from(`frame-${i}`));
  }
  const written = commitKeptFrames(scratch, hashPath, frames, 0);
  const names = fs.readdirSync(frames).filter((f) => f.endsWith('.jpg')).sort();
  assert(written === 2, `expected 2 kept frames, got ${written}`);
  assert(names.some((n) => n.includes('t000000000')), `missing first frame: ${names.join(',')}`);
  assert(names.some((n) => n.includes('t000002000')), `missing brightness change: ${names.join(',')}`);
  fs.rmSync(dir, { recursive: true, force: true });
  console.log('  commit frames ok');
}

function checkCap() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'otto-meeting-'));
  fs.writeFileSync(path.join(root, 'otto.config.json'), JSON.stringify({ projectName: 'cap-test', activePattern: null }));
  const a = createSession(root, { source: 'ingest', profile: 'sparse', status: 'recording' });
  updateSession(root, a.id, { status: 'ready' });
  fs.writeFileSync(path.join(a.dir, 'system.m4a'), Buffer.alloc(100));
  fs.writeFileSync(path.join(a.dir, 'brief.md'), 'keep the brief\n');

  const b = createSession(root, { source: 'ingest', profile: 'sparse', status: 'recording' });
  updateSession(root, b.id, { status: 'ready' });
  fs.writeFileSync(path.join(b.dir, 'system.m4a'), Buffer.alloc(100));

  const c = createSession(root, { source: 'live', profile: 'sparse', status: 'recording' });
  fs.writeFileSync(path.join(c.dir, 'system.m4a'), Buffer.alloc(100));

  const result = enforceCap(root, { capBytes: 50 });
  const aManifest = readManifest(sessionDir(root, a.id));
  const bManifest = readManifest(sessionDir(root, b.id));
  const cManifest = readManifest(sessionDir(root, c.id));
  assert(aManifest.rawPurged === true, 'oldest finished raw media is purged');
  assert(bManifest.rawPurged === true, 'next finished session is purged when still over the cap');
  assert(fs.readFileSync(path.join(a.dir, 'brief.md'), 'utf8').includes('keep'), 'brief survives purge');
  assert(rawBytes(a.dir) === 0, 'purged session has no raw bytes');
  assert(cManifest.status === 'recording' && cManifest.rawPurged !== true, 'in-progress recording is not purged');
  assert(rawBytes(c.dir) === 100, 'recording raw media stays');
  assert(result.purged[0] === a.id && result.purged[1] === b.id, `purge order ${result.purged.join(',')}`);
  assert(result.usedBytes === 100, `used bytes ${result.usedBytes}`);
  fs.rmSync(root, { recursive: true, force: true });
  console.log('  cap ok');
}

async function checkOcrBinary() {
  const bin = await ensureCaptureBinary(ottoHome);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'otto-ocr-'));
  const frames = path.join(dir, 'frames');
  fs.mkdirSync(frames);
  const out = path.join(dir, 'visual-cues.md');
  await runOcr(bin, frames, out);
  const text = fs.readFileSync(out, 'utf8');
  assert(text.includes('No frames were captured'), 'empty OCR report');
  fs.rmSync(dir, { recursive: true, force: true });
  console.log('  ocr helper ok');
}

checkHashes();
checkCommitFrames();
checkCap();
checkOcrBinary()
  .then(() => {
    console.log('meeting selfcheck ok');
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
