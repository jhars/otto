/**
 * Meeting-window math for /otto-meeting-notes.
 *
 * The capture helper writes activity.json. This module turns those timestamps
 * into the span the brief is allowed to use, and the idle limit start passes
 * to the helper. Title matching stays in the helper; this file does not know
 * which meeting app was on screen.
 */
import fs from 'node:fs';
import path from 'node:path';

export const DEFAULT_IDLE_MINUTES = 10;

export function idleMinutesFromConfig(cfg) {
  const n = cfg?.meetings?.idleMinutes;
  if (typeof n === 'number' && Number.isFinite(n) && n >= 0) return Math.round(n);
  return DEFAULT_IDLE_MINUTES;
}

export function resolveIdleMinutes(repoRoot) {
  try {
    const cfg = JSON.parse(fs.readFileSync(path.join(repoRoot, 'otto.config.json'), 'utf8'));
    return idleMinutesFromConfig(cfg);
  } catch {
    return DEFAULT_IDLE_MINUTES;
  }
}

function parseTime(value) {
  if (!value) return null;
  const n = Date.parse(value);
  return Number.isFinite(n) ? n : null;
}

export function formatOffset(ms) {
  const total = Math.max(0, Math.round(ms / 1000));
  const h = String(Math.floor(total / 3600)).padStart(2, '0');
  const m = String(Math.floor((total % 3600) / 60)).padStart(2, '0');
  const s = String(total % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

/**
 * @param {object|null} activity helper activity.json
 * @returns {object|null}
 */
export function deriveMeetingWindow(activity) {
  if (!activity || !activity.startedAt) return null;
  const started = parseTime(activity.startedAt);
  if (started == null) return null;
  const stopped = parseTime(activity.stoppedAt) ?? started;
  const idleMinutes = Number.isFinite(activity.idleMinutes) ? activity.idleMinutes : DEFAULT_IDLE_MINUTES;
  const points = [activity.lastInputAt, activity.lastScreenChangeAt, activity.lastAudioAt]
    .map(parseTime)
    .filter((n) => n != null);
  const lastActivity = points.length ? Math.max(...points) : started;
  const saw = activity.sawMeeting === true;
  const firstMeeting = parseTime(activity.firstMeetingAt);
  const lastMeeting = parseTime(activity.lastMeetingAt);
  const autoStopped = activity.autoStopped === true;

  let notesStart = started;
  let notesEnd = stopped;
  let basis = 'full-capture';
  let meetingEndedAt = null;

  if (saw && firstMeeting != null && lastMeeting != null) {
    notesStart = firstMeeting;
    notesEnd = lastMeeting;
    meetingEndedAt = lastMeeting;
    basis = 'meeting-app';
  } else if (autoStopped) {
    notesEnd = lastActivity;
    meetingEndedAt = lastActivity;
    basis = 'last-activity';
  }

  if (notesEnd < notesStart) notesEnd = notesStart;

  return {
    idleMinutes,
    autoStopped,
    basis,
    sawMeeting: saw,
    meetingEvidence: activity.meetingEvidence || null,
    startedAt: new Date(started).toISOString(),
    stoppedAt: new Date(stopped).toISOString(),
    notesStartAt: new Date(notesStart).toISOString(),
    notesEndAt: new Date(notesEnd).toISOString(),
    meetingEndedAt: meetingEndedAt == null ? null : new Date(meetingEndedAt).toISOString(),
    notesStartOffset: formatOffset(notesStart - started),
    notesEndOffset: formatOffset(notesEnd - started),
    omittedLeadingMs: Math.max(0, notesStart - started),
    omittedTrailingMs: Math.max(0, stopped - notesEnd),
  };
}

export function readActivity(sessionDir) {
  try {
    return JSON.parse(fs.readFileSync(path.join(sessionDir, 'activity.json'), 'utf8'));
  } catch {
    return null;
  }
}

function basisSentence(window) {
  if (window.basis === 'meeting-app') {
    const evidence = window.meetingEvidence ? ` Last on-screen evidence: ${window.meetingEvidence}.` : '';
    return `A meeting surface was on screen. The brief uses that span and drops time before it opened and after it left.${evidence}`;
  }
  if (window.basis === 'last-activity') {
    return 'No meeting window was identified. The capture stopped after the computer went idle, and the brief ends at the last keyboard, pointer, screen, or audio activity. Say that in Inferences.';
  }
  return 'The recording was stopped by hand and no meeting window was identified. Use the full transcript and visual cues. Still ignore long stretches with no speech and no meeting on screen.';
}

export function renderMeetingWindow(activity) {
  const window = activity ? deriveMeetingWindow(activity) : null;
  if (!window) {
    return [
      '# Meeting window',
      '',
      'No activity file was written for this session (a file ingest, or a capture helper that does not track idle).',
      'Use the full transcript and visual cues. Still ignore long stretches with no speech and no meeting on screen.',
      '',
    ].join('\n');
  }
  const lines = [
    '# Meeting window',
    '',
    basisSentence(window),
    '',
    `- Recording: ${window.startedAt} → ${window.stoppedAt}`,
    `- Notes window: ${window.notesStartAt} → ${window.notesEndAt}`,
    `- Offsets from the start of the recording: ${window.notesStartOffset} → ${window.notesEndOffset}`,
    `- Basis: \`${window.basis}\``,
    `- Auto-stopped: ${window.autoStopped ? 'yes' : 'no'}`,
    `- Idle limit: ${window.idleMinutes} minutes`,
  ];
  if (window.meetingEndedAt) lines.push(`- Estimated meeting end: ${window.meetingEndedAt}`);
  if (window.omittedLeadingMs >= 1000) {
    lines.push(`- Omitted before the meeting: ${formatOffset(window.omittedLeadingMs)}`);
  }
  if (window.omittedTrailingMs >= 1000) {
    lines.push(`- Omitted after the meeting (idle tail and anything after the meeting left the screen): ${formatOffset(window.omittedTrailingMs)}`);
  }
  lines.push(
    '',
    'Transcript lines are `[hh:mm:ss]` from the start of the recording. Visual-cue headings use the same kind of offset.',
    'Write decisions only from speech and on-screen text inside the notes window. Do not turn the idle tail into requirements.',
    '',
  );
  return lines.join('\n');
}

/** Write meeting-window.md. Returns the derived window, or null when activity.json is missing. */
export function applyMeetingWindow(sessionDir) {
  const activity = readActivity(sessionDir);
  const window = activity ? deriveMeetingWindow(activity) : null;
  fs.writeFileSync(path.join(sessionDir, 'meeting-window.md'), renderMeetingWindow(activity));
  return window;
}
