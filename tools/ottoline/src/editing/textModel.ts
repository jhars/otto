/**
 * Pure text-buffer model shared by the prompt input and the editor.
 *
 * Implements the "friendly editor" behaviors: auto-pairing of quotes/brackets,
 * skip-over of a closing char already present, empty-pair deletion on
 * backspace, newline auto-indent, and bracket matching. Paste is inserted
 * literally (no auto-pairing) via `insertText`.
 */

export interface EditState {
  lines: string[];
  row: number;
  col: number;
}

export interface Position {
  row: number;
  col: number;
}

const OPEN_TO_CLOSE: Record<string, string> = { '(': ')', '[': ']', '{': '}' };
const CLOSERS = new Set([')', ']', '}']);
const QUOTES = new Set(['"', "'", '`']);
const OPENERS = new Set(Object.keys(OPEN_TO_CLOSE));

export function fromString(s: string): EditState {
  const lines = s.split('\n');
  const row = lines.length - 1;
  return { lines, row, col: lines[row].length };
}

export function toString(state: EditState): string {
  return state.lines.join('\n');
}

function clone(state: EditState): EditState {
  return { lines: state.lines.slice(), row: state.row, col: state.col };
}

function curLine(state: EditState): string {
  return state.lines[state.row] ?? '';
}

/** Insert a single typed character, applying auto-pairing rules. */
export function insertChar(state: EditState, ch: string): EditState {
  const next = clone(state);
  const line = curLine(next);
  const after = line[next.col];

  // Skip over an auto-inserted closing char / closing quote.
  if ((CLOSERS.has(ch) || QUOTES.has(ch)) && after === ch) {
    next.col += 1;
    return next;
  }

  let inserted = ch;
  let advance = 1;
  if (OPENERS.has(ch)) {
    inserted = ch + OPEN_TO_CLOSE[ch];
  } else if (QUOTES.has(ch)) {
    // Only auto-close a quote when not immediately followed by a word char.
    if (!after || /\s|[)\]}]/.test(after)) inserted = ch + ch;
  }

  next.lines[next.row] = line.slice(0, next.col) + inserted + line.slice(next.col);
  next.col += advance;
  return next;
}

/** Insert literal text (used for paste): newlines create rows; no auto-pairing. */
export function insertText(state: EditState, text: string): EditState {
  const normalized = text.replace(/\r\n?/g, '\n');
  const next = clone(state);
  const line = curLine(next);
  const before = line.slice(0, next.col);
  const trailing = line.slice(next.col);
  const parts = normalized.split('\n');
  if (parts.length === 1) {
    next.lines[next.row] = before + parts[0] + trailing;
    next.col = before.length + parts[0].length;
    return next;
  }
  const newLines = [before + parts[0], ...parts.slice(1, -1), parts[parts.length - 1] + trailing];
  next.lines.splice(next.row, 1, ...newLines);
  next.row = next.row + parts.length - 1;
  next.col = parts[parts.length - 1].length;
  return next;
}

export function backspace(state: EditState): EditState {
  const next = clone(state);
  const line = curLine(next);
  if (next.col > 0) {
    const before = line[next.col - 1];
    const after = line[next.col];
    const emptyPair =
      (OPENERS.has(before) && after === OPEN_TO_CLOSE[before]) ||
      (QUOTES.has(before) && after === before);
    if (emptyPair) {
      next.lines[next.row] = line.slice(0, next.col - 1) + line.slice(next.col + 1);
    } else {
      next.lines[next.row] = line.slice(0, next.col - 1) + line.slice(next.col);
    }
    next.col -= 1;
    return next;
  }
  if (next.row > 0) {
    const prev = next.lines[next.row - 1];
    const merged = prev + line;
    next.lines.splice(next.row - 1, 2, merged);
    next.row -= 1;
    next.col = prev.length;
  }
  return next;
}

export function del(state: EditState): EditState {
  const next = clone(state);
  const line = curLine(next);
  if (next.col < line.length) {
    next.lines[next.row] = line.slice(0, next.col) + line.slice(next.col + 1);
    return next;
  }
  if (next.row < next.lines.length - 1) {
    const merged = line + next.lines[next.row + 1];
    next.lines.splice(next.row, 2, merged);
  }
  return next;
}

export function newline(state: EditState): EditState {
  const next = clone(state);
  const line = curLine(next);
  const indent = (line.match(/^\s*/)?.[0]) ?? '';
  const before = line.slice(0, next.col);
  const after = line.slice(next.col);
  next.lines.splice(next.row, 1, before, indent + after);
  next.row += 1;
  next.col = indent.length;
  return next;
}

export function moveLeft(state: EditState): EditState {
  const next = clone(state);
  if (next.col > 0) next.col -= 1;
  else if (next.row > 0) {
    next.row -= 1;
    next.col = curLine(next).length;
  }
  return next;
}

export function moveRight(state: EditState): EditState {
  const next = clone(state);
  const line = curLine(next);
  if (next.col < line.length) next.col += 1;
  else if (next.row < next.lines.length - 1) {
    next.row += 1;
    next.col = 0;
  }
  return next;
}

export function moveUp(state: EditState): EditState {
  const next = clone(state);
  if (next.row > 0) {
    next.row -= 1;
    next.col = Math.min(next.col, curLine(next).length);
  }
  return next;
}

export function moveDown(state: EditState): EditState {
  const next = clone(state);
  if (next.row < next.lines.length - 1) {
    next.row += 1;
    next.col = Math.min(next.col, curLine(next).length);
  }
  return next;
}

export function moveHome(state: EditState): EditState {
  const next = clone(state);
  next.col = 0;
  return next;
}

export function moveEnd(state: EditState): EditState {
  const next = clone(state);
  next.col = curLine(next).length;
  return next;
}

/** Order two positions so the first is at/before the second. */
export function order(a: Position, b: Position): [Position, Position] {
  if (a.row < b.row || (a.row === b.row && a.col <= b.col)) return [a, b];
  return [b, a];
}

/** Whether a selection range is empty (nothing highlighted). */
export function isEmptyRange(start: Position, end: Position): boolean {
  return start.row === end.row && start.col === end.col;
}

/** Extract the text covered by an ordered [start, end) selection range. */
export function selectedText(state: EditState, start: Position, end: Position): string {
  if (start.row === end.row) return (state.lines[start.row] ?? '').slice(start.col, end.col);
  const parts: string[] = [(state.lines[start.row] ?? '').slice(start.col)];
  for (let r = start.row + 1; r < end.row; r += 1) parts.push(state.lines[r] ?? '');
  parts.push((state.lines[end.row] ?? '').slice(0, end.col));
  return parts.join('\n');
}

/** Remove an ordered [start, end) selection range; cursor lands at `start`. */
export function deleteSelection(state: EditState, start: Position, end: Position): EditState {
  const first = (state.lines[start.row] ?? '').slice(0, start.col);
  const last = (state.lines[end.row] ?? '').slice(end.col);
  const lines = state.lines.slice();
  lines.splice(start.row, end.row - start.row + 1, first + last);
  return { lines, row: start.row, col: start.col };
}

/** Find the bracket matching the one at (or just before) the cursor. */
export function matchingBracket(state: EditState): Position | null {
  const line = curLine(state);
  const probe = (idx: number): Position | null => {
    const ch = line[idx];
    if (!ch) return null;
    if (OPENERS.has(ch)) return scan(state, idx, OPEN_TO_CLOSE[ch], ch, 1);
    const openForClose = Object.entries(OPEN_TO_CLOSE).find(([, c]) => c === ch)?.[0];
    if (openForClose) return scan(state, idx, openForClose, ch, -1);
    return null;
  };
  return probe(state.col) ?? probe(state.col - 1);
}

function scan(state: EditState, startIdx: number, target: string, from: string, dir: 1 | -1): Position | null {
  let depth = 0;
  let row = state.row;
  let col = startIdx;
  for (;;) {
    const line = state.lines[row] ?? '';
    const ch = line[col];
    if (ch === from) depth += 1;
    else if (ch === target) {
      depth -= 1;
      if (depth === 0) return { row, col };
    }
    col += dir;
    if (col < 0) {
      row -= 1;
      if (row < 0) return null;
      col = (state.lines[row] ?? '').length - 1;
    } else if (col > line.length - 1 && dir === 1) {
      row += 1;
      if (row > state.lines.length - 1) return null;
      col = 0;
    }
  }
}
