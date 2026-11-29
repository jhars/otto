/**
 * Turn a video file or a finished live capture into transcript.md and visual-cues.md.
 * ffmpeg is required for file ingest. whisper.cpp is optional.
 */
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { ensureCaptureBinary, runOcr } from './meetingCapture.js';

const execFileAsync = promisify(execFile);

export function hamming(a, b) {
  let x = BigInt.asUintN(64, a) ^ BigInt.asUintN(64, b);
  let n = 0;
  while (x) {
    n += Number(x & 1n);
    x >>= 1n;
  }
  return n;
}

/** 9×8 grayscale bytes → 64-bit difference hash. */
export function dhash64(bytes) {
  let hash = 0n;
  for (let y = 0; y < 8; y += 1) {
    for (let x = 0; x < 8; x += 1) {
      const left = bytes[y * 9 + x];
      const right = bytes[y * 9 + x + 1];
      hash = (hash << 1n) | (left < right ? 1n : 0n);
    }
  }
  return hash;
}

/**
 * Keep frame 0, then any frame whose hash moved, plus a heartbeat so a
 * static screen is still sampled. `heartbeatEvery` is in frames (1 fps → seconds).
 */
export function selectKeepIndices(hashes, { heartbeatEvery = 30, minDistance = 5, means = null, meanDelta = 12 } = {}) {
  const keep = [];
  if (!hashes.length) return keep;
  keep.push(0);
  let last = 0;
  for (let i = 1; i < hashes.length; i += 1) {
    const changed = hamming(hashes[i], hashes[last]) > minDistance;
    const heartbeat = i - last >= heartbeatEvery;
    const brighter = Array.isArray(means) && Math.abs(means[i] - means[last]) > meanDelta;
    if (changed || heartbeat || brighter) {
      keep.push(i);
      last = i;
    }
  }
  return keep;
}

async function run(cmd, args, opts = {}) {
  try {
    return await execFileAsync(cmd, args, { timeout: opts.timeout ?? 600000, maxBuffer: 8 * 1024 * 1024 });
  } catch (err) {
    const detail = [err.stderr, err.stdout, err.message].filter(Boolean).join('\n').slice(-800);
    const error = new Error(`${cmd} failed: ${detail}`);
    error.cause = err;
    throw error;
  }
}

export async function assertFfmpeg() {
  try {
    await execFileAsync('ffmpeg', ['-version'], { timeout: 15000 });
  } catch {
    throw new Error('ffmpeg is required for meeting ingest. Install it with: brew install ffmpeg');
  }
}

async function extractAudio(videoPath, m4aPath) {
  await run('ffmpeg', [
    '-y', '-i', videoPath,
    '-vn', '-ac', '1', '-c:a', 'aac', '-b:a', '64k',
    m4aPath,
  ]);
}

async function extractSparseFrames(videoPath, framesDir, displayIndex) {
  const scratch = path.join(framesDir, '_scratch');
  const hashPath = path.join(framesDir, '_hash.raw');
  fs.rmSync(scratch, { recursive: true, force: true });
  fs.mkdirSync(scratch, { recursive: true });
  await run('ffmpeg', [
    '-y', '-i', videoPath,
    '-vf', 'fps=1,scale=1280:-2',
    '-q:v', '8',
    path.join(scratch, 'f-%06d.jpg'),
  ]);
  await run('ffmpeg', [
    '-y', '-i', videoPath,
    '-vf', 'fps=1,scale=9:8:flags=neighbor,format=gray',
    '-f', 'rawvideo',
    hashPath,
  ]);
  const kept = commitKeptFrames(scratch, hashPath, framesDir, displayIndex);
  fs.rmSync(scratch, { recursive: true, force: true });
  fs.rmSync(hashPath, { force: true });
  return kept;
}

export function commitKeptFrames(scratchDir, hashPath, framesDir, displayIndex) {
  if (!fs.existsSync(hashPath)) return 0;
  const hash = fs.readFileSync(hashPath);
  const frameBytes = 72;
  const n = Math.floor(hash.length / frameBytes);
  const hashes = [];
  const means = [];
  for (let i = 0; i < n; i += 1) {
    const slice = hash.subarray(i * frameBytes, (i + 1) * frameBytes);
    hashes.push(dhash64(slice));
    let sum = 0;
    for (let b = 0; b < slice.length; b += 1) sum += slice[b];
    means.push(sum / slice.length);
  }
  const keep = selectKeepIndices(hashes, { means });
  const files = fs.existsSync(scratchDir)
    ? fs.readdirSync(scratchDir).filter((f) => f.endsWith('.jpg')).sort()
    : [];
  let written = 0;
  for (const index of keep) {
    const srcName = files[index];
    if (!srcName) continue;
    const name = `d${displayIndex}-t${String(index * 1000).padStart(9, '0')}.jpg`;
    fs.renameSync(path.join(scratchDir, srcName), path.join(framesDir, name));
    written += 1;
  }
  return written;
}

function whichSync(names) {
  const pathEnv = process.env.PATH || '';
  for (const dir of pathEnv.split(path.delimiter)) {
    for (const name of names) {
      const candidate = path.join(dir, name);
      try {
        fs.accessSync(candidate, fs.constants.X_OK);
        return candidate;
      } catch {
        /* next */
      }
    }
  }
  return null;
}

function findWhisperModel() {
  const candidates = [
    process.env.WHISPER_MODEL,
    path.join(os.homedir(), '.cache', 'whisper', 'ggml-base.en.bin'),
    path.join(os.homedir(), '.cache', 'whisper', 'ggml-small.en.bin'),
    path.join(os.homedir(), '.cache', 'whisper', 'ggml-tiny.en.bin'),
    '/opt/homebrew/share/whisper-cpp/ggml-base.en.bin',
    '/usr/local/share/whisper-cpp/ggml-base.en.bin',
  ].filter(Boolean);
  return candidates.find((p) => {
    try { return fs.existsSync(p) && fs.statSync(p).isFile(); } catch { return false; }
  }) || null;
}

function formatStamp(ms) {
  const total = Math.max(0, Math.round(ms / 1000));
  const h = String(Math.floor(total / 3600)).padStart(2, '0');
  const m = String(Math.floor((total % 3600) / 60)).padStart(2, '0');
  const s = String(total % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

function srtToLines(srt) {
  const blocks = String(srt).replace(/\r/g, '').split(/\n\s*\n/);
  const lines = [];
  for (const block of blocks) {
    const rows = block.split('\n').map((r) => r.trim()).filter(Boolean);
    if (rows.length < 2) continue;
    const timeRow = rows.find((r) => r.includes('-->'));
    const textRows = rows.filter((r) => r !== timeRow && !/^\d+$/.test(r));
    if (!timeRow || !textRows.length) continue;
    const start = timeRow.split('-->')[0].trim().split(',')[0].split('.')[0];
    lines.push(`[${start}] ${textRows.join(' ')}`);
  }
  return lines;
}

async function transcribeFile(bin, model, audioPath, workDir, label) {
  const base = path.join(workDir, `whisper-${label}`);
  await run(bin, [
    '-m', model,
    '-f', audioPath,
    '-of', base,
    '-osrt',
    '-np',
  ], { timeout: 60 * 60 * 1000 });
  const srtPath = `${base}.srt`;
  let body = '';
  if (fs.existsSync(srtPath)) {
    body = srtToLines(fs.readFileSync(srtPath, 'utf8')).join('\n');
    fs.rmSync(srtPath, { force: true });
  } else if (fs.existsSync(`${base}.txt`)) {
    body = fs.readFileSync(`${base}.txt`, 'utf8').trim();
    fs.rmSync(`${base}.txt`, { force: true });
  }
  for (const ext of ['.txt', '.vtt', '.json']) {
    fs.rmSync(`${base}${ext}`, { force: true });
  }
  return body.trim();
}

function audioCandidate(dir, stem) {
  for (const ext of ['.m4a', '.wav', '.mp3']) {
    const p = path.join(dir, stem + ext);
    if (fs.existsSync(p) && fs.statSync(p).size > 44) return p;
  }
  return null;
}

export async function convertWavIfNeeded(dir, stem) {
  const wav = path.join(dir, `${stem}.wav`);
  const m4a = path.join(dir, `${stem}.m4a`);
  if (!fs.existsSync(wav)) return fs.existsSync(m4a) ? m4a : null;
  if (fs.statSync(wav).size <= 44) {
    fs.rmSync(wav, { force: true });
    return fs.existsSync(m4a) ? m4a : null;
  }
  try {
    await assertFfmpeg();
    await run('ffmpeg', ['-y', '-i', wav, '-ac', '1', '-c:a', 'aac', '-b:a', '64k', m4a]);
    fs.rmSync(wav, { force: true });
    return m4a;
  } catch {
    return wav;
  }
}

/**
 * Ingest a video file into an existing session directory.
 * Audio goes to system.m4a (playback). There is no microphone track.
 */
export async function ingestVideoInto(sessionDir, videoPath) {
  await assertFfmpeg();
  const framesDir = path.join(sessionDir, 'frames');
  fs.mkdirSync(framesDir, { recursive: true });
  const systemPath = path.join(sessionDir, 'system.m4a');
  let audioError = null;
  try {
    await extractAudio(videoPath, systemPath);
  } catch (err) {
    audioError = err.message;
    fs.rmSync(systemPath, { force: true });
  }
  const frames = await extractSparseFrames(videoPath, framesDir, 0);
  return { frames, audioError };
}

/** When a full-profile movie exists but sparse frames do not, sample it. */
export async function framesFromFullVideos(sessionDir) {
  const framesDir = path.join(sessionDir, 'frames');
  fs.mkdirSync(framesDir, { recursive: true });
  const existing = fs.readdirSync(framesDir).filter((f) => f.endsWith('.jpg'));
  if (existing.length) return existing.length;
  const videos = fs.readdirSync(sessionDir).filter((f) => /^full-d\d+\.mp4$/.test(f)).sort();
  if (!videos.length) return 0;
  await assertFfmpeg();
  let total = 0;
  for (const name of videos) {
    const display = Number(name.match(/d(\d+)/)[1]);
    total += await extractSparseFrames(path.join(sessionDir, name), framesDir, display);
  }
  return total;
}

export async function writeVisualCues(ottoHome, sessionDir) {
  const framesDir = path.join(sessionDir, 'frames');
  const outFile = path.join(sessionDir, 'visual-cues.md');
  fs.mkdirSync(framesDir, { recursive: true });
  try {
    const bin = await ensureCaptureBinary(ottoHome);
    await runOcr(bin, framesDir, outFile);
    if (!fs.existsSync(outFile)) throw new Error('OCR helper wrote no file');
    return { ok: true, outFile };
  } catch (err) {
    const message = err.message || String(err);
    fs.writeFileSync(outFile, `# Visual cues\n\nOCR did not run.\n\n${message}\n`);
    return { ok: false, outFile, message };
  }
}

export async function writeTranscript(sessionDir) {
  const outFile = path.join(sessionDir, 'transcript.md');
  const bin = whichSync(['whisper-cli', 'whisper-cpp']);
  const model = findWhisperModel();
  const sections = [];
  const info = { ok: false, bin: bin || null, model: model || null, reason: null };

  const tracks = [
    ['System audio', audioCandidate(sessionDir, 'system'), 'system'],
    ['Microphone', audioCandidate(sessionDir, 'mic'), 'mic'],
  ];

  if (!bin || !model) {
    info.reason = !bin
      ? 'whisper-cli is not on PATH. Install whisper.cpp (brew install whisper-cpp) and a ggml model.'
      : 'No ggml model found. Set WHISPER_MODEL or place ggml-base.en.bin in ~/.cache/whisper/.';
  }

  for (const [heading, audioPath, label] of tracks) {
    if (!audioPath) {
      sections.push(`## ${heading}\n\n(no audio captured)\n`);
      continue;
    }
    if (!bin || !model) {
      sections.push(`## ${heading}\n\nAudio is saved at \`${path.basename(audioPath)}\` and was not transcribed.\n\n${info.reason}\n`);
      continue;
    }
    try {
      const body = await transcribeFile(bin, model, audioPath, sessionDir, label);
      info.ok = true;
      sections.push(`## ${heading}\n\n${body || '(no speech detected)'}\n`);
    } catch (err) {
      info.reason = err.message;
      sections.push(`## ${heading}\n\nTranscription failed for \`${path.basename(audioPath)}\`.\n\n${err.message}\n`);
    }
  }

  const header = [
    '# Transcript',
    '',
    'System audio is playback (remote participants, a shared video, or any app the Mac is playing).',
    'Microphone is the local speaker. The same sentence in both tracks is one moment, not two decisions.',
    '',
  ].join('\n');
  fs.writeFileSync(outFile, `${header}${sections.join('\n')}`);
  return { ...info, outFile };
}
