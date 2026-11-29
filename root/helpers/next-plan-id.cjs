#!/usr/bin/env node
// otto-managed: helper
/**
 * next-plan-id.cjs — compute the next Otto plan filename for a folder.
 *
 * Otto plan files are named `<subject>_<NNNNNNNNNNNNN>.md` (see
 * root/docs/OTTO_WORKFLOWS.md -> Plan persistence): a lowercase-hyphen slug of
 * the plan's subject, one underscore, then a 13-digit zero-padded id that is one
 * greater than the highest id already postfixed to a matching file in the SAME
 * folder.
 *
 * This is an Otto helper (see .otto/helpers/README.md): a small, deterministic,
 * single-purpose script an agent calls once instead of reasoning through
 * slug + scan + max + zero-pad. It exists so smaller local models can follow a
 * multi-step convention reliably. It is a pure function of the filesystem: it
 * reads the folder and prints one line to stdout; it writes nothing and creates
 * no files or folders. It is .cjs so it runs regardless of the host repo's
 * package.json "type".
 *
 * Usage:
 *   node .otto/helpers/next-plan-id.cjs --dir <folder> --subject "<title>"
 *       -> <slug>_<id>.md        (the exact filename to create)
 *   node .otto/helpers/next-plan-id.cjs --dir <folder> --id-only
 *       -> <id>                  (the 13-digit id alone)
 *   Optional: --ext <ext>        (default: md)
 *
 * Not concurrency-safe: two simultaneous callers can read the same max. For
 * single-developer local use that is fine.
 */
'use strict';
const fs = require('fs');

const ID_WIDTH = 13;

function parseArgs(argv) {
  const a = { ext: 'md', idOnly: false, help: false };
  for (let i = 2; i < argv.length; i++) {
    const k = argv[i];
    if (k === '--dir') a.dir = argv[++i];
    else if (k === '--subject') a.subject = argv[++i];
    else if (k === '--ext') a.ext = String(argv[++i] || 'md').replace(/^\.+/, '');
    else if (k === '--id-only') a.idOnly = true;
    else if (k === '-h' || k === '--help') a.help = true;
  }
  return a;
}

function slugify(subject) {
  const s = String(subject || '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '') // strip diacritics
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-') // non-alnum runs -> single hyphen
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')
    .slice(0, 60)
    .replace(/-+$/g, '');
  return s || 'plan';
}

function nextId(dir, ext) {
  const escaped = String(ext).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp('_(\\d+)\\.' + escaped + '$');
  let entries = [];
  try {
    entries = fs.readdirSync(dir);
  } catch {
    entries = []; // folder missing -> start at 1
  }
  let max = 0;
  for (const name of entries) {
    const m = name.match(re);
    if (!m) continue;
    const n = parseInt(m[1], 10); // base-10: leading zeros are not octal
    if (Number.isFinite(n) && n > max) max = n;
  }
  return max + 1;
}

function pad(n) {
  return String(n).padStart(ID_WIDTH, '0');
}

function main() {
  const a = parseArgs(process.argv);
  if (a.help || !a.dir) {
    process.stderr.write(
      'usage: node next-plan-id.cjs --dir <folder> [--subject "<title>"] [--id-only] [--ext md]\n',
    );
    process.exit(a.help ? 0 : 2);
  }
  const id = pad(nextId(a.dir, a.ext));
  if (a.idOnly || !a.subject) {
    process.stdout.write(id + '\n');
  } else {
    process.stdout.write(`${slugify(a.subject)}_${id}.${a.ext}\n`);
  }
}

main();
