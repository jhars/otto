/**
 * Editor mode — a full-screen Ink text buffer.
 *
 * Features: auto-pairing of quotes/brackets, skip-over + empty-pair deletion,
 * newline auto-indent, bracket-match highlight, selection, and copy/cut/paste
 * via the system clipboard. Paste is literal (no auto-pairing).
 */
import fs from 'node:fs';
import path from 'node:path';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Box, Text, useInput, useStdin } from 'ink';
import {
  type EditState,
  type Position,
  backspace,
  deleteSelection,
  fromString,
  insertChar,
  insertText,
  matchingBracket,
  moveDown,
  moveEnd,
  moveHome,
  moveLeft,
  moveRight,
  moveUp,
  newline,
  order,
  selectedText,
  toString,
} from '../editing/textModel.js';
import { classifyInputChunk, copyToClipboard, readClipboard } from '../clipboard.js';
import { controlBus } from '../gui/control.js';

export interface EditorProps {
  filePath: string;
  onExit: (saved: boolean) => void;
  height?: number;
}

/**
 * Replace the selected range with `fn(selectedText)`. Length-preserving
 * transforms (upper/lowercase) keep the selection endpoints valid, so the
 * caller can retain the mark and re-apply.
 */
function transformSelection(
  state: EditState,
  start: Position,
  end: Position,
  fn: (s: string) => string,
): EditState {
  const text = selectedText(state, start, end);
  const deleted = deleteSelection(state, start, end);
  return insertText(deleted, fn(text));
}

export function Editor({ filePath, onExit, height }: EditorProps): React.ReactElement {
  const [state, setState] = useState<EditState>(() => fromString(''));
  const [dirty, setDirty] = useState(false);
  const [anchor, setAnchor] = useState<Position | null>(null);
  const [status, setStatus] = useState('');
  const [pendingExit, setPendingExit] = useState(false);
  // `Ctrl+K` is a chord leader (Sublime-style): the next key picks the action.
  const [chord, setChord] = useState<null | 'k'>(null);
  const chordTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { setRawMode } = useStdin();

  useEffect(() => {
    try {
      const text = fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8') : '';
      setState(fromString(text));
      setStatus(fs.existsSync(filePath) ? 'opened' : 'new file');
    } catch (e) {
      setStatus(`open error: ${(e as Error).message}`);
    }
  }, [filePath]);

  const viewport = height ?? Math.max(6, (process.stdout.rows ?? 24) - 6);
  const match = useMemo(() => matchingBracket(state), [state]);

  const save = useCallback(() => {
    try {
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      fs.writeFileSync(filePath, toString(state));
      setDirty(false);
      setStatus(`saved ${path.basename(filePath)}`);
    } catch (e) {
      setStatus(`save error: ${(e as Error).message}`);
    }
  }, [filePath, state]);

  const edit = useCallback((fn: (s: EditState) => EditState, keepSelection = false) => {
    setState((s) => fn(s));
    setDirty(true);
    if (!keepSelection) setAnchor(null);
    setPendingExit(false);
  }, []);

  const cancelChord = useCallback(() => {
    if (chordTimer.current) {
      clearTimeout(chordTimer.current);
      chordTimer.current = null;
    }
    setChord(null);
  }, []);

  const beginChord = useCallback(() => {
    if (chordTimer.current) clearTimeout(chordTimer.current);
    setChord('k');
    setStatus('Ctrl+K … U = UPPERCASE · L = lowercase · Ctrl+K = cut line · Esc = cancel');
    chordTimer.current = setTimeout(() => {
      chordTimer.current = null;
      setChord(null);
    }, 2000);
  }, []);

  const pasteClipboard = useCallback(() => {
    void readClipboard().then((text) => {
      if (text) edit((s) => insertText(s, text));
      setStatus('pasted');
    });
  }, [edit]);

  const cutLine = useCallback(() => {
    const line = state.lines[state.row] ?? '';
    void copyToClipboard(line);
    edit((s) => {
      const lines = s.lines.slice();
      if (lines.length === 1) lines[0] = '';
      else lines.splice(s.row, 1);
      const row = Math.min(s.row, lines.length - 1);
      return { lines, row, col: 0 };
    });
    setStatus('cut line');
  }, [state, edit]);

  const applyCase = useCallback(
    (fn: (s: string) => string, label: string) => {
      if (!anchor) {
        setStatus('no selection — Ctrl+Space to set a mark, then select text');
        return;
      }
      const [start, end] = order(anchor, { row: state.row, col: state.col });
      if (start.row === end.row && start.col === end.col) {
        setStatus('empty selection');
        return;
      }
      edit((s) => transformSelection(s, start, end, fn), true); // keep the selection
      setStatus(label);
    },
    [anchor, state, edit],
  );

  // Cancel a dangling chord if the editor unmounts.
  useEffect(() => () => {
    if (chordTimer.current) clearTimeout(chordTimer.current);
  }, []);

  // GUI control side-channel: ⌘/⌘⇧ chords from the desktop shell arrive here
  // while the editor is mounted (so routing is automatic — agent mode is not
  // affected). We read the latest handlers via a ref so a long-lived
  // subscription always sees current selection/state.
  const actionsRef = useRef({ save, cutLine, applyCase, pasteClipboard });
  actionsRef.current = { save, cutLine, applyCase, pasteClipboard };
  useEffect(() => {
    const onVkey = (action: string): void => {
      const a = actionsRef.current;
      switch (action) {
        case 'uppercase':
          a.applyCase((s) => s.toUpperCase(), 'uppercased selection');
          break;
        case 'lowercase':
          a.applyCase((s) => s.toLowerCase(), 'lowercased selection');
          break;
        case 'save':
          a.save();
          break;
        case 'cut-line':
          a.cutLine();
          break;
        case 'paste':
          a.pasteClipboard();
          break;
      }
    };
    controlBus.on('vkey', onVkey);
    return () => {
      controlBus.off('vkey', onVkey);
    };
  }, []);

  const moveWithSelection = useCallback(
    (fn: (s: EditState) => EditState, shift: boolean) => {
      setState((s) => {
        if (shift && !anchor) setAnchor({ row: s.row, col: s.col });
        if (!shift) setAnchor(null);
        return fn(s);
      });
      setPendingExit(false);
    },
    [anchor],
  );

  useInput(
    (input, key) => {
      // Resolve a pending Ctrl+K chord first (Sublime-style case transforms).
      if (chord === 'k') {
        cancelChord();
        if (!key.escape && (input === 'u' || input === 'U' || (key.ctrl && input === 'u'))) {
          applyCase((s) => s.toUpperCase(), 'uppercased selection');
          return;
        }
        if (!key.escape && (input === 'l' || input === 'L' || (key.ctrl && input === 'l'))) {
          applyCase((s) => s.toLowerCase(), 'lowercased selection');
          return;
        }
        if (!key.escape && (input === 'k' || (key.ctrl && input === 'k'))) {
          cutLine();
          return;
        }
        setStatus(key.escape ? 'chord cancelled' : 'chord cancelled (unknown key)');
        return;
      }

      // Exit (double-Esc discards when dirty).
      if (key.escape) {
        if (dirty && !pendingExit) {
          setPendingExit(true);
          setStatus('unsaved changes — Ctrl+S to save, Esc again to discard');
          return;
        }
        onExit(false);
        return;
      }

      if (key.ctrl && input === 's') {
        save();
        return;
      }
      if (key.ctrl && input === 'w') {
        // save and exit
        save();
        onExit(true);
        return;
      }

      // Clipboard
      if (key.ctrl && (input === 'c' || input === 'x')) {
        if (anchor) {
          const [start, end] = order(anchor, { row: state.row, col: state.col });
          const text = selectedText(state, start, end);
          void copyToClipboard(text);
          if (input === 'x') edit((s) => deleteSelection(s, start, end));
          setStatus(input === 'x' ? 'cut selection' : 'copied selection');
          setAnchor(null);
        } else {
          setStatus('no selection (Ctrl+Space to set mark)');
        }
        return;
      }
      if (key.ctrl && input === 'k') {
        // Chord leader: next key is U (upper), L (lower), or Ctrl+K (cut line).
        beginChord();
        return;
      }
      if (key.ctrl && input === 'y') {
        pasteClipboard();
        return;
      }
      if (key.ctrl && input === ' ') {
        setAnchor({ row: state.row, col: state.col });
        setStatus('mark set');
        return;
      }
      if (key.ctrl && input === 'a') {
        moveWithSelection(moveHome, Boolean(key.shift));
        return;
      }
      if (key.ctrl && input === 'e') {
        moveWithSelection(moveEnd, Boolean(key.shift));
        return;
      }

      // Movement
      if (key.leftArrow) return moveWithSelection(moveLeft, Boolean(key.shift));
      if (key.rightArrow) return moveWithSelection(moveRight, Boolean(key.shift));
      if (key.upArrow) return moveWithSelection(moveUp, Boolean(key.shift));
      if (key.downArrow) return moveWithSelection(moveDown, Boolean(key.shift));

      // Editing
      if (key.return) return edit(newline);
      // The physical Backspace key arrives as DEL (0x7f), which Ink reports as
      // `key.delete`; treat both as backspace so deleting backward works.
      if (key.backspace || key.delete) return edit(backspace);
      if (key.tab) return edit((s) => insertText(s, '  '));

      if (input) {
        const { isPaste, text } = classifyInputChunk(input);
        if (isPaste) edit((s) => insertText(s, text));
        else edit((s) => insertChar(s, text));
      }
    },
    { isActive: true },
  );

  // Keep raw mode on while editing.
  useEffect(() => {
    setRawMode?.(true);
    return () => {
      /* app restores on unmount */
    };
  }, [setRawMode]);

  // Scroll so the cursor row stays visible.
  const start = Math.max(0, Math.min(state.row - Math.floor(viewport / 2), Math.max(0, state.lines.length - viewport)));
  const visible = state.lines.slice(start, start + viewport);
  const sel = anchor ? order(anchor, { row: state.row, col: state.col }) : null;

  return (
    <Box flexDirection="column">
      <Box>
        <Text backgroundColor="blue" color="white">
          {' '}
          {path.basename(filePath)}
          {dirty ? ' *' : ''} {' '}
        </Text>
        <Text color="gray">
          {'  '}
          {state.row + 1}:{state.col + 1} · Ctrl+S save · Ctrl+W save&exit · Esc exit · Ctrl+Space mark · Ctrl+C/X copy/cut · Ctrl+Y paste · Ctrl+K→U/L upper/lower · Ctrl+K Ctrl+K cut line
        </Text>
      </Box>
      {visible.map((line, i) => {
        const row = start + i;
        return (
          <Text key={row}>
            {renderLine(line, row, state, sel, match)}
          </Text>
        );
      })}
      <Box>
        <Text color="yellow">{status}</Text>
      </Box>
    </Box>
  );
}

function renderLine(
  line: string,
  row: number,
  state: EditState,
  sel: [Position, Position] | null,
  match: Position | null,
): React.ReactNode {
  const chars = line.length ? line.split('') : [''];
  return chars.map((ch, col) => {
    const isCursor = row === state.row && col === state.col;
    const inSelection =
      sel !== null &&
      ((row > sel[0].row || (row === sel[0].row && col >= sel[0].col)) &&
        (row < sel[1].row || (row === sel[1].row && col < sel[1].col)));
    const isMatch = match !== null && match.row === row && match.col === col;
    const display = ch === '' ? ' ' : ch;
    if (isCursor) return <Text key={col} inverse>{display}</Text>;
    if (isMatch) return <Text key={col} color="green" bold>{display}</Text>;
    if (inSelection) return <Text key={col} backgroundColor="gray" color="white">{display}</Text>;
    return <Text key={col}>{display}</Text>;
  });
}
