/**
 * Build and launch the ScreenCaptureKit helper. The binary is a local build
 * product under <otto-home>/.otto-runtime and is not committed.
 */
import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export function captureBinaryPath(ottoHome) {
  return path.join(ottoHome, '.otto-runtime', 'otto-capture');
}

export async function ensureCaptureBinary(ottoHome) {
  const src = path.join(ottoHome, 'tools', 'meeting', 'capture.swift');
  const out = captureBinaryPath(ottoHome);
  if (!fs.existsSync(src)) {
    throw new Error(`capture helper source is missing: ${src}`);
  }
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const srcTime = fs.statSync(src).mtimeMs;
  let outTime = 0;
  try {
    outTime = fs.statSync(out).mtimeMs;
  } catch {
    outTime = 0;
  }
  if (outTime >= srcTime && outTime > 0) return out;
  try {
    await execFileAsync('swiftc', [
      '-swift-version', '5',
      '-parse-as-library',
      '-O',
      '-target', 'arm64-apple-macos13.0',
      '-o', out,
      src,
      '-framework', 'ScreenCaptureKit',
      '-framework', 'AVFoundation',
      '-framework', 'CoreMedia',
      '-framework', 'CoreImage',
      '-framework', 'Vision',
      '-framework', 'AppKit',
      '-framework', 'CoreGraphics',
      '-framework', 'CoreVideo',
      '-framework', 'AudioToolbox',
    ], { timeout: 180000, maxBuffer: 8 * 1024 * 1024 });
  } catch (err) {
    const detail = [err.stderr, err.stdout, err.message].filter(Boolean).join('\n').slice(-1200);
    throw new Error(`failed to build otto-capture (Xcode command-line tools required): ${detail}`);
  }
  return out;
}

export function startHelper(bin, sessionDir, profile, idleMinutes = 10) {
  const logPath = path.join(sessionDir, 'capture.log');
  const logFd = fs.openSync(logPath, 'a');
  const child = spawn(bin, [
    'record',
    '--out', sessionDir,
    '--profile', profile,
    '--idle-minutes', String(idleMinutes),
  ], {
    detached: true,
    stdio: ['ignore', logFd, logFd],
  });
  child.unref();
  fs.closeSync(logFd);
  if (!child.pid) throw new Error('failed to start the capture helper');
  return child.pid;
}

/** Detached process that finalizes the session after the helper exits on its own. */
export function startWatch(ottoHome, repoRoot, id) {
  const logPath = path.join(sessionDirPath(repoRoot, id), 'watch.log');
  const logFd = fs.openSync(logPath, 'a');
  const child = spawn(process.execPath, [
    path.join(ottoHome, 'cli', 'otto.js'),
    'meeting', 'watch',
    '--id', id,
    '--dir', repoRoot,
  ], {
    detached: true,
    stdio: ['ignore', logFd, logFd],
  });
  child.unref();
  fs.closeSync(logFd);
  if (!child.pid) throw new Error('failed to start the meeting watchdog');
  return child.pid;
}

function sessionDirPath(repoRoot, id) {
  return path.join(repoRoot, '.otto', 'meetings', id);
}

export function isAlive(pid) {
  if (!pid) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

export async function stopHelper(pid, timeoutMs = 12000) {
  if (!pid || !isAlive(pid)) return;
  try {
    process.kill(pid, 'SIGTERM');
  } catch {
    return;
  }
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (!isAlive(pid)) return;
    await new Promise((r) => setTimeout(r, 200));
  }
  try {
    process.kill(pid, 'SIGKILL');
  } catch {
    /* already gone */
  }
}

export async function runOcr(bin, framesDir, outFile) {
  await execFileAsync(bin, ['ocr', '--frames', framesDir, '--out', outFile], {
    timeout: 300000,
    maxBuffer: 8 * 1024 * 1024,
  });
}

export function readCaptureError(sessionDir) {
  const file = path.join(sessionDir, 'capture-error.txt');
  try {
    return fs.readFileSync(file, 'utf8').trim();
  } catch {
    return null;
  }
}
