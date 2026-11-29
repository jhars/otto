import test from 'node:test';
import assert from 'node:assert/strict';
import { deriveMeetingWindow, idleMinutesFromConfig, renderMeetingWindow } from './meetingActivity.js';

test('idle minutes default to 10 and honor a non-negative override', () => {
  assert.equal(idleMinutesFromConfig({}), 10);
  assert.equal(idleMinutesFromConfig({ meetings: { idleMinutes: 15 } }), 15);
  assert.equal(idleMinutesFromConfig({ meetings: { idleMinutes: 0 } }), 0);
  assert.equal(idleMinutesFromConfig({ meetings: { idleMinutes: -1 } }), 10);
  assert.equal(idleMinutesFromConfig({ meetings: { idleMinutes: 4.2 } }), 4);
});

test('a detected meeting drops the time before it opened and the idle tail', () => {
  const window = deriveMeetingWindow({
    idleMinutes: 10,
    autoStopped: true,
    startedAt: '2026-09-30T20:00:00.000Z',
    stoppedAt: '2026-09-30T21:10:00.000Z',
    firstMeetingAt: '2026-09-30T20:20:00.000Z',
    lastMeetingAt: '2026-09-30T21:00:00.000Z',
    lastInputAt: '2026-09-30T21:00:05.000Z',
    lastScreenChangeAt: '2026-09-30T20:59:00.000Z',
    sawMeeting: true,
    meetingEvidence: 'Zoom Meeting',
  });
  assert.equal(window.basis, 'meeting-app');
  assert.equal(window.notesStartAt, '2026-09-30T20:20:00.000Z');
  assert.equal(window.notesEndAt, '2026-09-30T21:00:00.000Z');
  assert.equal(window.notesStartOffset, '00:20:00');
  assert.equal(window.notesEndOffset, '01:00:00');
  assert.equal(window.omittedLeadingMs, 20 * 60 * 1000);
  assert.equal(window.omittedTrailingMs, 10 * 60 * 1000);
  assert.match(renderMeetingWindow({
    idleMinutes: 10,
    autoStopped: true,
    startedAt: '2026-09-30T20:00:00.000Z',
    stoppedAt: '2026-09-30T21:10:00.000Z',
    firstMeetingAt: '2026-09-30T20:20:00.000Z',
    lastMeetingAt: '2026-09-30T21:00:00.000Z',
    sawMeeting: true,
    meetingEvidence: 'Zoom Meeting',
  }), /00:20:00 → 01:00:00/);
});

test('an idle stop with no meeting window ends at the last activity', () => {
  const window = deriveMeetingWindow({
    idleMinutes: 10,
    autoStopped: true,
    startedAt: '2026-09-30T20:00:00.000Z',
    stoppedAt: '2026-09-30T20:40:00.000Z',
    lastInputAt: '2026-09-30T20:18:00.000Z',
    lastScreenChangeAt: '2026-09-30T20:30:00.000Z',
    lastAudioAt: '2026-09-30T20:25:00.000Z',
    sawMeeting: false,
  });
  assert.equal(window.basis, 'last-activity');
  assert.equal(window.notesEndAt, '2026-09-30T20:30:00.000Z');
  assert.equal(window.meetingEndedAt, '2026-09-30T20:30:00.000Z');
  assert.equal(window.omittedTrailingMs, 10 * 60 * 1000);
});

test('a manual stop with no meeting window keeps the full capture', () => {
  const window = deriveMeetingWindow({
    idleMinutes: 10,
    autoStopped: false,
    startedAt: '2026-09-30T20:00:00.000Z',
    stoppedAt: '2026-09-30T20:40:00.000Z',
    lastInputAt: '2026-09-30T20:30:00.000Z',
    sawMeeting: false,
  });
  assert.equal(window.basis, 'full-capture');
  assert.equal(window.notesStartAt, '2026-09-30T20:00:00.000Z');
  assert.equal(window.notesEndAt, '2026-09-30T20:40:00.000Z');
  assert.equal(window.meetingEndedAt, null);
});
