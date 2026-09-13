/**
 * ui.js — dependency-free terminal UI helpers for the otto CLI.
 *
 * Zero external deps (no chalk/ora) so `npm link` works with no install step.
 * Colors auto-disable when not a TTY or when NO_COLOR is set.
 */
import { createInterface } from 'node:readline';

const useColor = process.stdout.isTTY && !process.env.NO_COLOR;
const wrap = (code) => (s) => (useColor ? `\u001b[${code}m${s}\u001b[0m` : String(s));

export const c = {
  bold: wrap('1'),
  dim: wrap('2'),
  red: wrap('31'),
  green: wrap('32'),
  yellow: wrap('33'),
  blue: wrap('34'),
  magenta: wrap('35'),
  cyan: wrap('36'),
  gray: wrap('90'),
};

export function banner(title, subtitle) {
  const line = '━'.repeat(Math.max(title.length + 4, 38));
  console.log('');
  console.log('  ' + c.cyan(line));
  console.log('  ' + c.cyan(c.bold('  ' + title)));
  if (subtitle) console.log('  ' + c.gray('  ' + subtitle));
  console.log('  ' + c.cyan(line));
  console.log('');
}

export function step(msg) {
  console.log('  ' + c.cyan('▸') + ' ' + msg);
}
export function ok(msg) {
  console.log('  ' + c.green('✓') + ' ' + msg);
}
export function warn(msg) {
  console.log('  ' + c.yellow('!') + ' ' + msg);
}
export function fail(msg) {
  console.error('  ' + c.red('✗') + ' ' + msg);
}
export function info(msg) {
  console.log('  ' + c.gray(msg));
}

/**
 * A small interactive prompter. Construct with { interactive } — when false,
 * every prompt resolves to its default (used by `otto init --yes`).
 */
export class Prompter {
  constructor({ interactive = true } = {}) {
    this.interactive = interactive;
    this.rl = interactive ? createInterface({ input: process.stdin, output: process.stdout }) : null;
  }

  close() {
    if (this.rl) this.rl.close();
  }

  ask(question, defaultValue = '') {
    if (!this.interactive) return Promise.resolve(defaultValue);
    const suffix = defaultValue ? ' ' + c.gray(`(${defaultValue})`) : '';
    return new Promise((resolve) => {
      this.rl.question(`  ${question}${suffix}: `, (answer) => resolve(answer.trim() || defaultValue));
    });
  }

  askYN(question, defaultYes = true) {
    if (!this.interactive) return Promise.resolve(defaultYes);
    const hint = defaultYes ? 'Y/n' : 'y/N';
    return new Promise((resolve) => {
      this.rl.question(`  ${question} ${c.gray(`(${hint})`)}: `, (answer) => {
        const a = answer.trim().toLowerCase();
        if (!a) return resolve(defaultYes);
        resolve(a === 'y' || a === 'yes');
      });
    });
  }

  /**
   * choices: [{ label, value }]. defaultIndex is 0-based. Returns the chosen value.
   */
  askChoice(question, choices, defaultIndex = 0) {
    if (!this.interactive) return Promise.resolve(choices[defaultIndex]?.value ?? choices[0].value);
    console.log('  ' + question);
    choices.forEach((ch, i) => {
      const marker = i === defaultIndex ? c.green(' ←') : '';
      console.log('    ' + c.cyan(String(i + 1)) + '. ' + ch.label + marker);
    });
    return new Promise((resolve) => {
      this.rl.question('  ' + c.gray('Choose (number)') + ': ', (answer) => {
        const raw = answer.trim();
        if (!raw) return resolve(choices[defaultIndex]?.value ?? choices[0].value);
        const idx = parseInt(raw, 10) - 1;
        resolve(choices[idx]?.value ?? choices[defaultIndex]?.value ?? choices[0].value);
      });
    });
  }
}
