/**
 * First-screen copy for terminal mode, and the confirmation the desktop
 * window shows once that session is connected to a Cursor project.
 */
import type { ConnectionSnapshot } from './connection.js';

export function shellQuote(p: string): string {
  if (/^[A-Za-z0-9_./:@+-]+$/.test(p)) return p;
  return `'${p.replace(/'/g, `'\\''`)}'`;
}

export function desktopWindowTitle(s: Pick<ConnectionSnapshot, 'properlyConnected' | 'projectName'>): string {
  return s.properlyConnected ? `OttoLine — ${s.projectName}` : 'OttoLine — not connected';
}

export function connectionStatusLine(s: ConnectionSnapshot): string {
  if (s.mode === 'desktop') {
    return s.properlyConnected ? 'desktop window · properly connected' : 'desktop window · title OttoLine — not connected';
  }
  if (s.properlyConnected) return 'properly connected · launch with npm run app:dev';
  if (s.openedInCursor) return 'opened in Cursor · finish the getting-started checklist';
  return 'terminal mode · :connect opens this project in Cursor';
}

export function formatGettingStarted(s: ConnectionSnapshot): string {
  return s.mode === 'desktop' ? desktopGuide(s) : terminalGuide(s);
}

/** Shown when `:connect` opens a folder other than this session's project. */
export function formatOtherProject(dir: string, sessionRoot: string, ottolineRoot: string, openedOk: boolean, detail?: string): string {
  const openLine = openedOk
    ? `Opened ${dir} in the Cursor application.`
    : `Could not open ${dir} in Cursor${detail ? ` (${detail})` : ''}.`;
  return [
    openLine,
    `This session stays on ${sessionRoot}.`,
    'Bind OttoLine to that folder, then connect it:',
    `  ottoline ${shellQuote(dir)}`,
    '  :connect',
    'When that session says properly connected, open the desktop window:',
    `  cd ${shellQuote(ottolineRoot)}`,
    `  OTTOLINE_PROJECT=${shellQuote(dir)} npm run app:dev`,
  ].join('\n');
}

function terminalGuide(s: ConnectionSnapshot): string {
  const launch = launchLines(s, s.projectRoot);
  if (s.properlyConnected) {
    return [
      `properly connected · ${s.projectName}`,
      '',
      'This session opened the project in the Cursor application.',
      'Open the standalone window from a second terminal:',
      '',
      ...launch,
      '',
      `Confirm the window title: ${desktopWindowTitle(s)}`,
      'Confirm the first line inside it: Desktop window · properly connected',
      '',
      ':guide reprints this. Ctrl+K clears the screen.',
    ].join('\n');
  }

  const lines = [
    'Getting started · terminal mode',
    '',
    row('Project', s.projectName),
    row('', s.projectRoot),
    row('Cursor', cursorSummary(s)),
    row('Key', s.cursorApiKey ? 'set' : 'still needed (CURSOR_API_KEY)'),
    row('Engine', s.engineConnected ? 'connected' : 'unavailable'),
    '',
    ':connect                 pick a local Otto project; this one is listed first',
    ':connect /path/to/proj   open another folder, then relaunch ottoline there',
    '',
  ];
  if (!s.configured) {
    lines.push('No otto.config.json here. :connect still opens this directory in Cursor.');
    lines.push('');
  }
  if (s.openFailed) {
    lines.push(`Last open failed${s.openDetail ? `: ${s.openDetail}` : ''}.`);
    lines.push('');
  }
  lines.push('After :connect succeeds, this screen says properly connected.');
  lines.push('Then run this in a second terminal:');
  lines.push('');
  lines.push(...launch);
  lines.push('');
  lines.push(`Connected window title: OttoLine — ${s.projectName}`);
  lines.push('Its first line: Desktop window · properly connected');
  lines.push('Title "OttoLine — not connected" means the window is open and this checklist is unfinished.');
  lines.push('');
  lines.push('Shell command: Cursor → Command Palette → Shell Command: Install \'cursor\' command in PATH');
  lines.push('Agent key: https://cursor.com/dashboard/integrations');
  lines.push('Restart ottoline after you set the key or install the shell command.');
  lines.push(`Full guide: ${s.ottolineRoot}/GETTING_STARTED.md`);
  lines.push(':guide reprints this. Ctrl+K clears the screen.');
  return lines.join('\n');
}

function desktopGuide(s: ConnectionSnapshot): string {
  if (s.properlyConnected) {
    return [
      'Desktop window · properly connected',
      '',
      'This is the standalone OttoLine window, outside the terminal.',
      row('Project', s.projectName),
      row('', s.projectRoot),
      row('Cursor', cursorSummary(s)),
      row('Key', 'set'),
      row('Engine', s.engineConnected ? 'connected' : 'unavailable'),
      '',
      `Window title: ${desktopWindowTitle(s)}`,
      'You are properly connected. Type a prompt to send it to the Cursor agent.',
      ':connect lists the Otto projects on this machine; choosing one switches this window to it.',
      ':help lists commands. :guide reprints this screen.',
    ].join('\n');
  }
  return [
    'Desktop window',
    '',
    'This is the standalone OttoLine window. The Cursor project is not connected yet.',
    row('Project', s.projectExists ? s.projectName : `${s.projectName} (directory missing)`),
    row('', s.projectRoot),
    row('Cursor', cursorSummary(s)),
    row('Key', s.cursorApiKey ? 'set' : 'still needed (CURSOR_API_KEY)'),
    row('Engine', s.engineConnected ? 'connected' : 'unavailable'),
    '',
    ':connect lists the Otto projects on this machine; choosing one switches this window to it.',
    '',
    'For a missing key or Cursor shell command, fix it and relaunch this window:',
    '',
    ...launchLines(s, s.projectRoot),
    '',
    `Window title: ${desktopWindowTitle(s)}`,
    'That title means this graphical window is open and the checklist above is unfinished.',
    `Full guide: ${s.ottolineRoot}/GETTING_STARTED.md`,
  ].join('\n');
}

function launchLines(s: ConnectionSnapshot, projectRoot: string): string[] {
  const lines = [`cd ${shellQuote(s.ottolineRoot)}`];
  if (!s.desktopInstalled) lines.push('npm run app:install');
  lines.push(`OTTOLINE_PROJECT=${shellQuote(projectRoot)} npm run app:dev`);
  return lines;
}

function cursorSummary(s: ConnectionSnapshot): string {
  if (s.cursorCli) return 'cursor command installed';
  if (s.cursorApp) return 'Cursor.app found — add the shell command from the Command Palette';
  return 'install Cursor, then the shell command from the Command Palette';
}

function row(label: string, value: string): string {
  return `${label.padEnd(8)}${value}`;
}
