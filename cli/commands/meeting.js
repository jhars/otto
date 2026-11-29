/**
 * otto meeting — start/stop/status/ingest for /otto-meeting-notes.
 *
 * The slash command is a prompt. This process owns the recording and the
 * text extraction. The agent writes brief.md and tasks.md after stop/ingest.
 */
import fs from 'node:fs';
import path from 'node:path';
import { c, ok, step, warn } from '../lib/ui.js';
import {
  ensureCaptureBinary,
  isAlive,
  readCaptureError,
  startHelper,
  startWatch,
  stopHelper,
} from '../lib/meetingCapture.js';
import { applyMeetingWindow, resolveIdleMinutes } from '../lib/meetingActivity.js';
import {
  convertWavIfNeeded,
  framesFromFullVideos,
  ingestVideoInto,
  writeTranscript,
  writeVisualCues,
} from '../lib/meetingMedia.js';
import {
  createSession,
  publishPaths,
  enforceCap,
  formatBytes,
  listSessions,
  meetingsRoot,
  noteConsent,
  rawBytes,
  readManifest,
  repoRootFrom,
  resolveCapBytes,
  sessionDir,
  updateSession,
} from '../lib/meetingStore.js';

function parseArgs(argv) {
  const flags = {};
  const pos = [];
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--dir' || a === '--profile' || a === '--id') {
      flags[a.slice(2)] = argv[i + 1];
      i += 1;
    } else if (a.startsWith('--')) {
      flags[a.slice(2)] = true;
    } else {
      pos.push(a);
    }
  }
  return { flags, pos };
}

function requireRepo(startDir) {
  const repoRoot = repoRootFrom(startDir || process.cwd());
  if (!repoRoot) {
    throw new Error('no otto.config.json found from this directory. Run otto meeting from an Otto project.');
  }
  return repoRoot;
}

function emit(payload, code = payload.ok ? 0 : 1) {
  if (payload.message && !payload.ok) warn(payload.message);
  console.log(`OTTO_MEETING_JSON ${JSON.stringify(payload)}`);
  return code;
}

function resultPaths(repoRoot, manifest) {
  const dir = sessionDir(repoRoot, manifest.id);
  const abs = (rel) => path.join(dir, rel);
  return {
    sessionDir: dir,
    transcript: abs(manifest.paths.transcript),
    visualCues: abs(manifest.paths.visualCues),
    brief: abs(manifest.paths.brief),
    tasks: abs(manifest.paths.tasks),
    systemAudio: abs(manifest.paths.systemAudio),
    micAudio: abs(manifest.paths.micAudio),
    frames: abs(manifest.paths.frames),
    meetingWindow: abs(manifest.paths.meetingWindow || 'meeting-window.md'),
  };
}

function absolutePublish(repoRoot, id) {
  const published = publishPaths(id);
  return {
    dir: path.join(repoRoot, published.dir),
    brief: path.join(repoRoot, published.brief),
    tasks: path.join(repoRoot, published.tasks),
    plan: path.join(repoRoot, published.plan),
  };
}

function sessionPayload(repoRoot, manifest, extra = {}) {
  const cap = resolveCapBytes(repoRoot);
  return {
    ok: true,
    repoRoot,
    capBytes: cap,
    sessionId: manifest.id,
    status: manifest.status,
    profile: manifest.profile,
    source: manifest.source,
    rawPurged: !!manifest.rawPurged,
    rawBytes: manifest.rawBytes || 0,
    whisper: manifest.whisper || null,
    idleMinutes: Number.isFinite(manifest.idleMinutes) ? manifest.idleMinutes : null,
    autoStopped: !!manifest.autoStopped,
    deductionPending: !!manifest.deductionPending,
    meetingWindow: manifest.meetingWindow || null,
    paths: resultPaths(repoRoot, manifest),
    publish: absolutePublish(repoRoot, manifest.id),
    ...extra,
  };
}

function reap(repoRoot) {
  for (const row of listSessions(repoRoot)) {
    if (row.status !== 'recording') continue;
    const manifest = readManifest(sessionDir(repoRoot, row.id));
    if (!manifest) continue;
    if (manifest.pid && !isAlive(manifest.pid)) {
      updateSession(repoRoot, row.id, {
        status: 'interrupted',
        stoppedAt: manifest.stoppedAt || new Date().toISOString(),
      });
    }
  }
}

function latestSession(repoRoot, pred) {
  const rows = listSessions(repoRoot).filter(pred);
  return rows.length ? rows[rows.length - 1] : null;
}

async function healthCheck(repoRoot, id) {
  await new Promise((r) => setTimeout(r, 1500));
  const manifest = readManifest(sessionDir(repoRoot, id));
  if (manifest?.pid && isAlive(manifest.pid)) return null;
  const err = readCaptureError(sessionDir(repoRoot, id));
  const logPath = path.join(sessionDir(repoRoot, id), 'capture.log');
  let tail = '';
  try {
    tail = fs.readFileSync(logPath, 'utf8').trim().split('\n').slice(-8).join(' ');
  } catch {
    /* no log */
  }
  updateSession(repoRoot, id, { status: 'error', stoppedAt: new Date().toISOString() });
  return err || tail || 'capture helper exited before recording started';
}

function claimFinalize(repoRoot, id) {
  const dir = sessionDir(repoRoot, id);
  const lock = path.join(dir, 'finalize.lock');
  try {
    const fd = fs.openSync(lock, 'wx');
    fs.writeSync(fd, String(process.pid));
    fs.closeSync(fd);
  } catch {
    return false;
  }
  const manifest = readManifest(dir);
  if (!manifest || (manifest.status !== 'recording' && manifest.status !== 'interrupted')) {
    fs.rmSync(lock, { force: true });
    return false;
  }
  updateSession(repoRoot, id, { status: 'processing' });
  return true;
}

function releaseFinalize(repoRoot, id) {
  fs.rmSync(path.join(sessionDir(repoRoot, id), 'finalize.lock'), { force: true });
}

async function waitUntilSettled(repoRoot, id, timeoutMs = 45 * 60 * 1000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const manifest = readManifest(sessionDir(repoRoot, id));
    if (!manifest) return null;
    if (manifest.status === 'ready' || manifest.status === 'error') return manifest;
    await new Promise((r) => setTimeout(r, 500));
  }
  return readManifest(sessionDir(repoRoot, id));
}

function pendingDeduction(repoRoot) {
  const rows = [...listSessions(repoRoot)].reverse();
  for (const row of rows) {
    const dir = sessionDir(repoRoot, row.id);
    const manifest = readManifest(dir);
    if (!manifest?.deductionPending) continue;
    const brief = path.join(dir, manifest.paths?.brief || 'brief.md');
    try {
      if (fs.statSync(brief).size > 0) {
        updateSession(repoRoot, row.id, { deductionPending: false });
        continue;
      }
    } catch {
      /* brief not written yet */
    }
    return manifest;
  }
  return null;
}

async function finalize(repoRoot, ottoHome, id) {
  const dir = sessionDir(repoRoot, id);
  try {
    updateSession(repoRoot, id, { status: 'processing' });
    await convertWavIfNeeded(dir, 'system');
    await convertWavIfNeeded(dir, 'mic');
    try {
      await framesFromFullVideos(dir);
    } catch (err) {
      updateSession(repoRoot, id, { framesError: err.message });
    }
    const cues = await writeVisualCues(ottoHome, dir);
    const whisper = await writeTranscript(dir);
    const meetingWindow = applyMeetingWindow(dir);
    const manifest = updateSession(repoRoot, id, {
      status: 'ready',
      stoppedAt: new Date().toISOString(),
      whisper: { ok: whisper.ok, reason: whisper.reason, model: whisper.model },
      ocr: { ok: cues.ok, message: cues.message || null },
      autoStopped: !!meetingWindow?.autoStopped,
      meetingWindow,
      deductionPending: !!meetingWindow?.autoStopped,
    });
    const cap = enforceCap(repoRoot);
    const refreshed = readManifest(dir);
    const idleNote = meetingWindow?.autoStopped
      ? ` Stopped after ${meetingWindow.idleMinutes} minutes idle. The brief uses the meeting window (${meetingWindow.notesStartOffset} → ${meetingWindow.notesEndOffset}), not the idle tail.`
      : '';
    return sessionPayload(repoRoot, refreshed || manifest, {
      action: 'stop',
      usedBytes: cap.usedBytes,
      capBytes: cap.capBytes,
      purged: cap.purged,
      message: whisper.ok
        ? `Capture stopped. Transcript and visual cues are ready for the brief and tasks.${idleNote}`
        : `Capture stopped. Visual cues are ready. ${whisper.reason || 'Transcript was not produced.'}${idleNote}`,
    });
  } catch (err) {
    try {
      updateSession(repoRoot, id, { status: 'error', stoppedAt: new Date().toISOString(), error: err.message });
    } catch {
      /* session dir may be gone */
    }
    throw err;
  } finally {
    releaseFinalize(repoRoot, id);
  }
}

export async function runMeeting(argv, { ottoHome }) {
  const { flags, pos } = parseArgs(argv);
  const sub = pos[0];
  if (!sub || sub === 'help' || sub === '--help') {
    console.log(`
  ${c.cyan(c.bold('otto meeting'))} — capture a meeting for this Otto project

  ${c.bold('Usage:')}
    ${c.cyan('otto meeting start')} [--profile sparse|full] [--dir path]
    ${c.cyan('otto meeting stop')} [--id session]
    ${c.cyan('otto meeting status')} [--id session]
    ${c.cyan('otto meeting ingest')} <video> [--dir path]

  Records every display, the system audio mix, and the microphone.
  After the meeting leaves the screen, 10 minutes of idle stops the capture.
  The brief uses the meeting window, not that idle tail.
  No per-app setup. Raw media is capped (default 8 GiB, oldest raw first).
  See root/docs/OTTO_MEETINGS.md.
`);
    return emit({
      ok: true,
      action: 'help',
      message: 'otto meeting start|stop|status|ingest',
    });
  }

  try {
    const repoRoot = requireRepo(flags.dir);
    if (sub === 'start') return await start(repoRoot, ottoHome, flags);
    if (sub === 'stop') return await stop(repoRoot, ottoHome, flags, pos[1]);
    if (sub === 'status') return status(repoRoot, flags, pos[1]);
    if (sub === 'ingest') return await ingest(repoRoot, ottoHome, flags, pos[1]);
    if (sub === 'watch') return await watch(repoRoot, ottoHome, flags);
    return emit({ ok: false, action: sub, message: `unknown meeting command: ${sub}` });
  } catch (err) {
    return emit({ ok: false, action: sub, message: err.message });
  }
}

async function start(repoRoot, ottoHome, flags) {
  const profile = flags.profile || 'sparse';
  if (profile !== 'sparse' && profile !== 'full') {
    return emit({ ok: false, action: 'start', message: 'profile must be sparse or full' });
  }
  reap(repoRoot);
  const pending = pendingDeduction(repoRoot);
  if (pending) {
    const minutes = Number.isFinite(pending.idleMinutes) ? pending.idleMinutes : pending.meetingWindow?.idleMinutes || 10;
    return emit(sessionPayload(repoRoot, pending, {
      action: 'needs-deduction',
      message: `Session ${pending.id} stopped after ${minutes} minutes with no meeting on screen and no computer activity. Write the brief and tasks from the meeting window before starting another recording.`,
    }));
  }
  const idleMinutes = resolveIdleMinutes(repoRoot);
  const active = latestSession(repoRoot, (s) => s.status === 'recording');
  if (active) {
    return emit({
      ok: false,
      action: 'start',
      sessionId: active.id,
      message: `already recording session ${active.id}. Run otto meeting stop first.`,
    });
  }
  const consent = noteConsent(repoRoot);
  const pre = enforceCap(repoRoot);
  const { id } = createSession(repoRoot, { source: 'live', profile, status: 'recording' });
  step(`session ${id}`);
  let bin;
  try {
    bin = await ensureCaptureBinary(ottoHome);
  } catch (err) {
    updateSession(repoRoot, id, { status: 'error', stoppedAt: new Date().toISOString() });
    return emit({ ok: false, action: 'start', sessionId: id, message: err.message });
  }
  const pid = startHelper(bin, sessionDir(repoRoot, id), profile, idleMinutes);
  updateSession(repoRoot, id, { pid, idleMinutes });
  const failed = await healthCheck(repoRoot, id);
  if (failed) {
    return emit({ ok: false, action: 'start', sessionId: id, repoRoot, message: failed });
  }
  let watchPid = null;
  try {
    watchPid = startWatch(ottoHome, repoRoot, id);
  } catch (err) {
    warn(`idle watchdog did not start: ${err.message}`);
  }
  if (watchPid) updateSession(repoRoot, id, { watchPid });
  const manifest = readManifest(sessionDir(repoRoot, id));
  ok(`recording ${id}`);
  if (consent.first) console.log(`  ${consent.message}`);
  console.log(`  ${c.gray(`${formatBytes(pre.usedBytes)} used of ${formatBytes(pre.capBytes)}`)}`);
  if (idleMinutes > 0) {
    console.log(`  ${c.gray(`auto-stops after ${idleMinutes} min idle once the meeting leaves the screen`)}`);
  }
  return emit(sessionPayload(repoRoot, manifest, {
    action: 'start',
    usedBytes: pre.usedBytes,
    capBytes: pre.capBytes,
    purged: pre.purged,
    consentNoted: consent.first,
    message: consent.message,
  }));
}

async function stop(repoRoot, ottoHome, flags, positionalId) {
  reap(repoRoot);
  const id = flags.id || positionalId;
  let row;
  if (id) {
    row = listSessions(repoRoot).find((s) => s.id === id);
    if (!row) return emit({ ok: false, action: 'stop', message: `no session ${id}` });
  } else {
    row = latestSession(repoRoot, (s) => s.status === 'recording')
      || latestSession(repoRoot, (s) => s.status === 'interrupted')
      || latestSession(repoRoot, (s) => s.status === 'ready' || s.status === 'processing');
    if (!row) {
      const failed = latestSession(repoRoot, (s) => s.status === 'error');
      if (failed) {
        const why = readCaptureError(sessionDir(repoRoot, failed.id));
        return emit({
          ok: false,
          action: 'stop',
          sessionId: failed.id,
          message: why || `session ${failed.id} failed before it recorded. See capture.log in the session directory.`,
        });
      }
      return emit({ ok: false, action: 'stop', message: 'no meeting sessions yet' });
    }
  }
  const manifest = readManifest(sessionDir(repoRoot, row.id));
  if (!manifest) return emit({ ok: false, action: 'stop', message: `session ${row.id} has no manifest` });
  if (manifest.status === 'ready' && fs.existsSync(path.join(sessionDir(repoRoot, row.id), 'transcript.md'))) {
    const cap = enforceCap(repoRoot);
    const refreshed = readManifest(sessionDir(repoRoot, row.id));
    return emit(sessionPayload(repoRoot, refreshed, {
      action: 'stop',
      usedBytes: cap.usedBytes,
      capBytes: cap.capBytes,
      purged: cap.purged,
      message: 'Session is already processed. Rewrite the brief and tasks from the transcript and visual cues.',
    }));
  }
  if (manifest.pid && isAlive(manifest.pid)) {
    step(`stopping ${row.id}`);
    await stopHelper(manifest.pid);
  }
  if (!claimFinalize(repoRoot, row.id)) {
    step(`waiting for ${row.id} to finish`);
    const settled = await waitUntilSettled(repoRoot, row.id);
    if (!settled) return emit({ ok: false, action: 'stop', message: `session ${row.id} disappeared` });
    const cap = enforceCap(repoRoot);
    const refreshed = readManifest(sessionDir(repoRoot, row.id)) || settled;
    return emit(sessionPayload(repoRoot, refreshed, {
      action: 'stop',
      ok: refreshed.status !== 'error',
      usedBytes: cap.usedBytes,
      capBytes: cap.capBytes,
      purged: cap.purged,
      message: refreshed.status === 'ready'
        ? 'Capture stopped. Transcript and visual cues are ready for the brief and tasks.'
        : (refreshed.error || 'Capture did not finish processing.'),
    }));
  }
  const payload = await finalize(repoRoot, ottoHome, row.id);
  ok(`ready ${row.id}`);
  return emit(payload);
}

function status(repoRoot, flags, positionalId) {
  reap(repoRoot);
  const capBytes = resolveCapBytes(repoRoot);
  const id = flags.id || positionalId;
  const rows = listSessions(repoRoot).map((row) => {
    const dir = sessionDir(repoRoot, row.id);
    const manifest = readManifest(dir);
    const bytes = rawBytes(dir);
    return {
      id: row.id,
      status: manifest?.status || row.status,
      source: row.source,
      profile: row.profile,
      startedAt: row.startedAt,
      stoppedAt: manifest?.stoppedAt || row.stoppedAt || null,
      rawPurged: !!manifest?.rawPurged,
      rawBytes: bytes,
      pid: manifest?.pid || null,
      recording: !!(manifest?.status === 'recording' && manifest.pid && isAlive(manifest.pid)),
      autoStopped: !!manifest?.autoStopped,
      deductionPending: !!manifest?.deductionPending,
      idleMinutes: Number.isFinite(manifest?.idleMinutes) ? manifest.idleMinutes : null,
    };
  });
  const usedBytes = rows.reduce((sum, row) => sum + row.rawBytes, 0);
  const focus = id ? rows.find((r) => r.id === id) : null;
  if (id && !focus) return emit({ ok: false, action: 'status', message: `no session ${id}` });
  const active = rows.find((r) => r.recording) || null;
  console.log(`  ${c.bold(formatBytes(usedBytes))} used of ${c.bold(formatBytes(capBytes))}  ${c.gray(meetingsRoot(repoRoot))}`);
  if (!rows.length) console.log(c.gray('  no sessions'));
  for (const row of rows) {
    const flag = row.rawPurged ? ' raw purged' : '';
    const rec = row.recording ? ' recording' : '';
    const idle = row.autoStopped ? ' auto-stopped' : '';
    const brief = row.deductionPending ? ' needs brief' : '';
    console.log(`  ${row.id}  ${row.status}${rec}${flag}${idle}${brief}  ${formatBytes(row.rawBytes)}`);
  }
  const payload = {
    ok: true,
    action: 'status',
    repoRoot,
    capBytes,
    usedBytes,
    activeSessionId: active ? active.id : null,
    sessions: rows,
    message: active ? `recording ${active.id}` : 'not recording',
  };
  if (focus) {
    const manifest = readManifest(sessionDir(repoRoot, focus.id));
    Object.assign(payload, sessionPayload(repoRoot, manifest, { action: 'status' }));
  }
  return emit(payload);
}

async function ingest(repoRoot, ottoHome, flags, videoArg) {
  const videoPath = videoArg ? path.resolve(flags.dir || process.cwd(), videoArg) : null;
  if (!videoPath) return emit({ ok: false, action: 'ingest', message: 'usage: otto meeting ingest <video>' });
  if (!fs.existsSync(videoPath)) return emit({ ok: false, action: 'ingest', message: `video not found: ${videoPath}` });
  reap(repoRoot);
  enforceCap(repoRoot);
  const { id } = createSession(repoRoot, {
    source: 'ingest',
    profile: 'sparse',
    status: 'processing',
    ingestFile: videoPath,
  });
  step(`ingesting ${path.basename(videoPath)} → ${id}`);
  try {
    const extracted = await ingestVideoInto(sessionDir(repoRoot, id), videoPath);
    if (extracted.audioError) {
      updateSession(repoRoot, id, { audioError: extracted.audioError });
    }
  } catch (err) {
    updateSession(repoRoot, id, { status: 'error', stoppedAt: new Date().toISOString(), audioError: err.message });
    return emit({ ok: false, action: 'ingest', sessionId: id, message: err.message });
  }
  const payload = await finalize(repoRoot, ottoHome, id);
  payload.action = 'ingest';
  ok(`ready ${id}`);
  return emit(payload);
}

async function watch(repoRoot, ottoHome, flags) {
  const id = flags.id;
  if (!id) return emit({ ok: false, action: 'watch', message: 'watch requires --id' });
  const dir = sessionDir(repoRoot, id);
  const deadline = Date.now() + 36 * 60 * 60 * 1000;
  while (Date.now() < deadline) {
    const manifest = readManifest(dir);
    if (!manifest) return emit({ ok: false, action: 'watch', sessionId: id, message: `no session ${id}` });
    if (manifest.status !== 'recording' && manifest.status !== 'interrupted') {
      return emit({ ok: true, action: 'watch', sessionId: id, message: `left to ${manifest.status}` });
    }
    if (manifest.pid && isAlive(manifest.pid)) {
      await new Promise((r) => setTimeout(r, 5000));
      continue;
    }
    break;
  }
  if (!claimFinalize(repoRoot, id)) {
    return emit({ ok: true, action: 'watch', sessionId: id, message: 'finalize already claimed' });
  }
  const payload = await finalize(repoRoot, ottoHome, id);
  payload.action = 'watch';
  ok(`ready ${id}`);
  return emit(payload);
}
