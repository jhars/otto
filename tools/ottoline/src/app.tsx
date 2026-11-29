/**
 * ottoline TUI shell — one command line with three modes:
 *   - Agent  (default): prompt the selected agent; text/tools stream inline.
 *   - Editor (:edit <file>): full-screen buffer with friendly shortcuts.
 *   - Shell  (!cmd one-off; :sh drop to $SHELL).
 *
 * A single control surface (model picker + effort/max/stream/shell toggles)
 * sits above Cursor and Claude alike via the AgentRouter. File references in
 * responses are collected into a keyboard-selectable "open in Cursor" list.
 */
import path from 'node:path';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Box, Text, useApp, useInput, useStdin } from 'ink';
import type { AgentRouter } from './providers/router.js';
import type { ControlState, Effort, ModelInfo, StreamEvent } from './providers/types.js';
import type { ProjectInfo } from './project.js';
import { detectFileRefs, type FileRef } from './links/detectPaths.js';
import { openInCursor } from './links/cursorLink.js';
import { runCommand } from './shell/runner.js';
import { dropToShell } from './shell/dropToShell.js';
import { Editor } from './editor/buffer.js';
import { copyToClipboard, readClipboard, enableBracketedPaste, disableBracketedPaste, classifyInputChunk } from './clipboard.js';
import { saveSettings } from './config.js';
import { controlBus, sendToShell, shellAttached } from './gui/control.js';
import { discoverOttoProjects, filterProjects, tildePath, type OttoProjectEntry } from './projects.js';
import { ottoHomeFromEngine, resolveOttoEngineEntry } from './project.js';
import type { AttachmentManager } from './attachments/manager.js';
import { markOpened, openProjectInCursor, resolveConnectTarget, type ConnectionSnapshot } from './connection.js';
import {
  connectionStatusLine,
  formatGettingStarted,
  formatOtherProject,
} from './gettingStarted.js';
import {
  type EditState,
  type Position,
  backspace,
  deleteSelection,
  fromString,
  insertChar,
  insertText,
  isEmptyRange,
  moveEnd,
  moveHome,
  moveLeft,
  moveRight,
  order,
  selectedText,
  toString,
} from './editing/textModel.js';

type Entry =
  | { id: number; kind: 'user'; text: string; source?: string }
  | { id: number; kind: 'agent'; text: string; thinking: string }
  | { id: number; kind: 'tool'; toolId: string; name: string; status: 'running' | 'ok' | 'err'; summary?: string }
  | { id: number; kind: 'notice'; text: string }
  | { id: number; kind: 'error'; text: string }
  | { id: number; kind: 'shell'; command: string; output: string; code: number };

export interface AppProps {
  router: AgentRouter;
  project: ProjectInfo;
  initialControls: ControlState;
  /** Cursor-project connection, including the first-screen getting-started guide. */
  initialConnection: ConnectionSnapshot;
  /** Inbound attachment dispatcher (Teams/Bitbucket/mock), when enabled. */
  attachments?: AttachmentManager;
}

const EFFORTS: Effort[] = ['low', 'medium', 'high'];

export function App({ router, project, initialControls, initialConnection, attachments }: AppProps): React.ReactElement {
  const { exit } = useApp();
  const { setRawMode } = useStdin();

  const [mode, setMode] = useState<'agent' | 'editor'>('agent');
  const [editorFile, setEditorFile] = useState<string | null>(null);
  const [suspended, setSuspended] = useState(false);

  const [connection, setConnection] = useState<ConnectionSnapshot>(initialConnection);
  const connectionRef = useRef(connection);
  connectionRef.current = connection;
  const [entries, setEntries] = useState<Entry[]>(() => [
    { id: 1, kind: 'notice', text: formatGettingStarted(initialConnection) },
  ]);
  const [input, setInput] = useState<EditState>(() => fromString(''));
  // Prompt selection anchor (null = nothing highlighted). Paired with the
  // cursor in `input`, this is the highlighted range the keyboard can grow.
  const [anchor, setAnchor] = useState<Position | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(connectionStatusLine(initialConnection));
  const [controls, setControls] = useState<ControlState>(initialControls);

  const [models, setModels] = useState<ModelInfo[]>(router.listModels());
  const [selectedModelId, setSelectedModelId] = useState<string | null>(router.selectedModel()?.id ?? null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerIndex, setPickerIndex] = useState(0);

  const [projectPicker, setProjectPicker] = useState<{
    all: OttoProjectEntry[];
    query: string;
    index: number;
  } | null>(null);

  const [linkIndex, setLinkIndex] = useState(-1);
  const history = useRef<string[]>([]);
  const historyPos = useRef<number>(-1);
  const idRef = useRef(2);
  const abortRef = useRef<AbortController | null>(null);

  const nextId = (): number => idRef.current++;

  // The highlighted range on the prompt: the ordered [anchor, cursor] pair,
  // or null when nothing is selected (anchor unset or collapsed onto cursor).
  const promptSelection = useMemo<[Position, Position] | null>(() => {
    if (!anchor) return null;
    const [a, b] = order(anchor, { row: input.row, col: input.col });
    return isEmptyRange(a, b) ? null : [a, b];
  }, [anchor, input.row, input.col]);

  // Move the cursor; with `shift`, grow the highlight from a (possibly new)
  // anchor at the pre-move cursor, otherwise drop any existing highlight.
  // Anchor and cursor are set as independent updates (never nested) so the
  // highlight paints in the same render as the move.
  const moveWithSelection = useCallback(
    (fn: (s: EditState) => EditState, shift: boolean) => {
      if (shift) setAnchor((a) => a ?? { row: input.row, col: input.col });
      else setAnchor(null);
      setInput((s) => fn(s));
    },
    [input.row, input.col],
  );

  // Highlight the whole current line from column 0 to its end — the keyboard
  // "select line" that a text editor gives you with Home then Shift+End.
  const selectCurrentLine = useCallback(() => {
    setAnchor({ row: input.row, col: 0 });
    setInput((s) => moveEnd(s));
  }, [input.row]);

  // Insert/replace at the cursor, first deleting the highlight if present, so
  // typing or pasting over a selection replaces it (standard editor behavior).
  const replaceSelection = useCallback(
    (producer: (s: EditState) => EditState) => {
      setInput((s) => {
        let base = s;
        if (anchor) {
          const [a, b] = order(anchor, { row: s.row, col: s.col });
          if (!isEmptyRange(a, b)) base = deleteSelection(s, a, b);
        }
        return producer(base);
      });
      setAnchor(null);
    },
    [anchor],
  );

  // Collect open-in-Cursor links from the transcript.
  const links = useMemo<FileRef[]>(() => {
    const text = entries
      .map((e) => {
        if (e.kind === 'agent') return e.text;
        if (e.kind === 'shell') return e.output;
        if (e.kind === 'tool') return e.summary ?? '';
        if (e.kind === 'notice' || e.kind === 'error') return e.text;
        return '';
      })
      .join('\n');
    const found = detectFileRefs(text, project.root);
    // de-dupe by rel+line, keep last occurrences
    const map = new Map<string, FileRef>();
    for (const f of found) map.set(`${f.relPath}:${f.line ?? ''}`, f);
    return [...map.values()];
  }, [entries, project.root]);

  const pushEntry = useCallback((e: Entry) => setEntries((prev) => [...prev, e]), []);
  const updateEntry = useCallback(
    (id: number, patch: Partial<Entry>) =>
      setEntries((prev) => prev.map((e) => (e.id === id ? ({ ...e, ...patch } as Entry) : e))),
    [],
  );

  const consumeStream = useCallback(
    async (gen: AsyncGenerator<StreamEvent>, agentId: number) => {
      for await (const ev of gen) {
        switch (ev.type) {
          case 'text':
            setEntries((prev) =>
              prev.map((e) => (e.id === agentId && e.kind === 'agent' ? { ...e, text: e.text + ev.text } : e)),
            );
            break;
          case 'thinking':
            setEntries((prev) =>
              prev.map((e) => (e.id === agentId && e.kind === 'agent' ? { ...e, thinking: e.thinking + ev.text } : e)),
            );
            break;
          case 'tool-start':
            pushEntry({ id: nextId(), kind: 'tool', toolId: ev.id, name: ev.name, status: 'running' });
            break;
          case 'tool-end':
            setEntries((prev) =>
              prev.map((e) =>
                e.kind === 'tool' && e.toolId === ev.id
                  ? { ...e, status: ev.ok ? 'ok' : 'err', summary: ev.summary }
                  : e,
              ),
            );
            break;
          case 'notice':
            pushEntry({ id: nextId(), kind: 'notice', text: ev.text });
            break;
          case 'error':
            pushEntry({ id: nextId(), kind: 'error', text: ev.message });
            break;
          case 'done':
            setStatus(ev.status);
            break;
        }
      }
    },
    [pushEntry],
  );

  /**
   * Run one agent turn and render it in the transcript. Shared by keyboard
   * input (`submitPrompt`) and inbound attachments (Teams/Bitbucket/mock), so
   * every source flows through the identical `router.send` path. `source` tags
   * the user entry with a badge; `contextPaths` are merged into the turn.
   */
  const runTurn = useCallback(
    async (text: string, opts?: { source?: string; contextPaths?: string[] }) => {
      pushEntry({ id: nextId(), kind: 'user', text, source: opts?.source });
      const agentId = nextId();
      pushEntry({ id: agentId, kind: 'agent', text: '', thinking: '' });
      setBusy(true);
      setStatus(opts?.source ? `thinking… (${opts.source})` : 'thinking…');
      const ac = new AbortController();
      abortRef.current = ac;
      try {
        const extra = opts?.contextPaths ?? [];
        const turnControls = extra.length
          ? { ...controls, contextPaths: [...controls.contextPaths, ...extra] }
          : controls;
        const gen = router.send(text, { projectRoot: project.root, controls: turnControls, signal: ac.signal });
        await consumeStream(gen, agentId);
      } catch (e) {
        pushEntry({ id: nextId(), kind: 'error', text: (e as Error).message });
      } finally {
        setBusy(false);
        abortRef.current = null;
      }
    },
    [router, project.root, controls, consumeStream, pushEntry],
  );

  const submitPrompt = useCallback(
    async (text: string) => {
      history.current.push(text);
      historyPos.current = -1;
      await runTurn(text);
    },
    [runTurn],
  );

  // Subscribe the TUI to inbound attachments. The manager owns the ingest-bus
  // subscription, dedupe and serialization; here we just give it a
  // renderer-aware runner so attachment turns appear in the transcript tagged
  // with their source. A ref keeps the latest runTurn without re-attaching.
  const runTurnRef = useRef(runTurn);
  runTurnRef.current = runTurn;
  useEffect(() => {
    if (!attachments) return;
    attachments.attach((turn) =>
      runTurnRef.current(turn.prompt, { source: turn.meta.source, contextPaths: turn.contextPaths }),
    );
    return () => attachments.detach();
  }, [attachments]);

  const runShell = useCallback(
    async (command: string) => {
      setBusy(true);
      setStatus(`running: ${command}`);
      const ac = new AbortController();
      abortRef.current = ac;
      const res = await runCommand(command, project.root, ac.signal);
      pushEntry({ id: nextId(), kind: 'shell', command: res.command, output: res.output.trimEnd(), code: res.code });
      setBusy(false);
      abortRef.current = null;
      setStatus(`exit ${res.code}`);
    },
    [project.root, pushEntry],
  );

  const openLink = useCallback(
    async (ref: FileRef) => {
      setStatus(`opening ${ref.relPath}…`);
      const res = await openInCursor(ref);
      setStatus(res.ok ? `opened ${ref.relPath} in Cursor (${res.method})` : `could not open: ${res.detail ?? 'no cursor'}`);
    },
    [],
  );

  const handleCommand = useCallback(
    async (raw: string) => {
      const [cmd, ...args] = raw.slice(1).trim().split(/\s+/);
      switch (cmd) {
        case 'help':
          pushEntry({ id: nextId(), kind: 'notice', text: HELP_TEXT });
          break;
        case 'shortcuts':
        case 'keys':
          pushEntry({ id: nextId(), kind: 'notice', text: SHORTCUTS_TEXT });
          break;
        case 'guide':
        case 'getting-started':
          pushEntry({ id: nextId(), kind: 'notice', text: formatGettingStarted(connectionRef.current) });
          break;
        case 'connect':
          await connectProjectRef.current(raw);
          break;
        case 'model':
          setModels(router.listModels());
          setPickerIndex(Math.max(0, router.listModels().findIndex((m) => m.id === selectedModelId)));
          setPickerOpen(true);
          break;
        case 'edit': {
          if (!args[0]) {
            setStatus('usage: :edit <file>');
            break;
          }
          setEditorFile(path.resolve(project.root, args[0]));
          setMode('editor');
          break;
        }
        case 'sh':
          await handleDropToShell();
          break;
        case 'allow-shell':
          setControls((c) => ({ ...c, allowShell: !c.allowShell }));
          setStatus('shell access toggled');
          break;
        case 'effort':
          if (args[0] && EFFORTS.includes(args[0] as Effort)) setControls((c) => ({ ...c, effort: args[0] as Effort }));
          else setStatus('usage: :effort low|medium|high');
          break;
        case 'max':
          setControls((c) => ({ ...c, maxMode: !c.maxMode }));
          break;
        case 'stream':
          setControls((c) => ({ ...c, streaming: !c.streaming }));
          break;
        case 'context':
          if (args[0] === 'clear') setControls((c) => ({ ...c, contextPaths: [] }));
          else if (args[0] === 'add' && args[1]) setControls((c) => ({ ...c, contextPaths: [...c.contextPaths, args[1]] }));
          else setStatus('usage: :context add <path> | :context clear');
          break;
        case 'copy': {
          const lastAgent = [...entries].reverse().find((e) => e.kind === 'agent') as Extract<Entry, { kind: 'agent' }> | undefined;
          if (lastAgent) {
            await copyToClipboard(lastAgent.text);
            setStatus('copied last response');
          } else setStatus('nothing to copy');
          break;
        }
        case 'links':
          pushEntry({
            id: nextId(),
            kind: 'notice',
            text: links.length ? links.map((l, i) => `[${i}] ${l.relPath}${l.line ? `:${l.line}` : ''}`).join('\n') : 'no links detected',
          });
          break;
        case 'clear':
          setEntries([]);
          setLinkIndex(-1);
          break;
        case 'quit':
        case 'q':
          cleanupAndExit();
          break;
        default:
          setStatus(`unknown command: :${cmd}`);
      }
    },
    [router, selectedModelId, project.root, entries, links, pushEntry],
  );

  const connectDir = useCallback(
    async (dir: string, sameSession: boolean) => {
      if (!sameSession) {
        setStatus('opening that project in Cursor…');
        const opened = await openProjectInCursor(dir);
        if (connectionRef.current.mode === 'desktop' && shellAttached()) {
          const providerId = router.selectedModel()?.providerId;
          saveSettings(
            { defaultModelId: selectedModelId ?? undefined, preferredProvider: providerId, controls },
            project.root,
          );
          setStatus(`switching this window to ${tildePath(dir)}…`);
          sendToShell({ type: 'switch-project', dir });
          return;
        }
        const snap = connectionRef.current;
        pushEntry({
          id: nextId(),
          kind: 'notice',
          text: formatOtherProject(dir, project.root, snap.ottolineRoot, opened.ok, opened.detail),
        });
        setStatus(opened.ok ? `opened ${dir} in Cursor` : `could not open Cursor: ${opened.detail ?? 'failed'}`);
        return;
      }
      setStatus('opening this project in Cursor…');
      const opened = await openProjectInCursor(dir);
      const next = markOpened(connectionRef.current, opened);
      setConnection(next);
      const guide = { id: nextId(), kind: 'notice' as const, text: formatGettingStarted(next) };
      setEntries((prev) => (prev.length === 1 && prev[0].kind === 'notice' ? [guide] : [...prev, guide]));
      setStatus(opened.ok ? connectionStatusLine(next) : `could not open Cursor: ${opened.detail ?? 'failed'}`);
    },
    [project.root, pushEntry, router, selectedModelId, controls],
  );

  const connectProject = useCallback(
    async (raw: string) => {
      const arg = raw.slice(1).trim().replace(/^connect\b\s*/, '');
      if (arg) {
        const target = resolveConnectTarget(arg, project.root);
        if (target.ok) {
          await connectDir(target.dir, target.sameSession);
          return;
        }
      }
      setStatus('finding Otto projects on this machine…');
      const ottoHome = ottoHomeFromEngine(resolveOttoEngineEntry(project.root));
      const all = await discoverOttoProjects({ sessionRoot: project.root, ottoHome });
      if (!all.length) {
        setStatus('no Otto projects found (no otto.config.json under the search folders)');
        return;
      }
      setProjectPicker({ all, query: arg, index: 0 });
      setStatus(`${all.length} Otto project${all.length === 1 ? '' : 's'} found · type to filter · ↑/↓ · Enter connect · Esc cancel`);
    },
    [project.root, connectDir],
  );
  const connectProjectRef = useRef(connectProject);
  connectProjectRef.current = connectProject;

  const projectMatches = useMemo(
    () => (projectPicker ? filterProjects(projectPicker.all, projectPicker.query) : []),
    [projectPicker],
  );

  const handleDropToShell = useCallback(async () => {
    setSuspended(true);
    await dropToShell(project.root, {
      suspend: () => setRawMode?.(false),
      resume: () => setRawMode?.(true),
    });
    setSuspended(false);
    setStatus('back from shell');
  }, [project.root, setRawMode]);

  const cleanupAndExit = useCallback(() => {
    const providerId = router.selectedModel()?.providerId;
    saveSettings(
      { defaultModelId: selectedModelId ?? undefined, preferredProvider: providerId, controls },
      project.root,
    );
    void router.dispose();
    disableBracketedPaste();
    exit();
  }, [router, selectedModelId, controls, exit, project.root]);

  // Bracketed paste on/off for the session.
  useEffect(() => {
    enableBracketedPaste();
    return () => disableBracketedPaste();
  }, []);

  // GUI control side-channel: agent-mode ⌘ chords from the desktop shell.
  // The editor handles its own actions while mounted; here we handle actions
  // that make sense at the console (copy last response, clear transcript).
  const entriesRef = useRef<Entry[]>(entries);
  entriesRef.current = entries;
  // Latest prompt cursor, read inside the long-lived vkey subscription so the
  // ⌘⇧←/→ line-selection actions anchor at the current caret.
  const inputRef = useRef<EditState>(input);
  inputRef.current = input;
  useEffect(() => {
    const onVkey = (action: string): void => {
      if (action === 'select-to-line-start' || action === 'select-to-line-end') {
        // ⌘⇧← / ⌘⇧→ (macOS): highlight from the caret to the line start / end.
        // Anchor at the current caret (keep an existing anchor so a repeated
        // chord extends the highlight), then jump the caret to the edge.
        const caret = { row: inputRef.current.row, col: inputRef.current.col };
        setAnchor((a) => a ?? caret);
        setInput((s) => (action === 'select-to-line-start' ? moveHome(s) : moveEnd(s)));
        setStatus(action === 'select-to-line-start' ? 'selected to line start' : 'selected to line end');
        return;
      }
      if (action === 'copy-last') {
        const lastAgent = [...entriesRef.current]
          .reverse()
          .find((e) => e.kind === 'agent') as Extract<Entry, { kind: 'agent' }> | undefined;
        if (lastAgent && lastAgent.text) {
          void copyToClipboard(lastAgent.text);
          setStatus('copied last response');
        } else setStatus('nothing to copy');
      } else if (action === 'clear') {
        setEntries([]);
        setLinkIndex(-1);
        setStatus('cleared');
      } else if (action === 'paste') {
        // ⌘V from the desktop shell: pull the system clipboard and drop it into
        // the prompt. The prompt is a single line, so newlines collapse to
        // spaces (same as a bracketed paste typed at the prompt).
        void readClipboard().then((text) => {
          if (!text) return;
          setInput((s) => insertText(s, text.replace(/\n/g, ' ')));
          setAnchor(null);
          setStatus('pasted');
        });
      }
    };
    controlBus.on('vkey', onVkey);
    return () => {
      controlBus.off('vkey', onVkey);
    };
  }, []);

  // ---- key handling (agent mode only; editor + suspended disable this) ----
  useInput(
    (raw, key) => {
      // Project picker (:connect) takes precedence.
      if (projectPicker) {
        if (key.escape || (key.ctrl && raw === 'c')) {
          setProjectPicker(null);
          setStatus('connect cancelled');
          return;
        }
        if (key.upArrow) {
          setProjectPicker((p) => (p ? { ...p, index: Math.max(0, p.index - 1) } : p));
          return;
        }
        if (key.downArrow) {
          setProjectPicker((p) => (p ? { ...p, index: Math.min(Math.max(0, projectMatches.length - 1), p.index + 1) } : p));
          return;
        }
        if (key.return) {
          const chosen = projectMatches[projectPicker.index];
          if (!chosen) return;
          setProjectPicker(null);
          void connectDir(chosen.root, chosen.isSession);
          return;
        }
        if (key.backspace || key.delete) {
          setProjectPicker((p) => (p ? { ...p, query: p.query.slice(0, -1), index: 0 } : p));
          return;
        }
        if (raw && !key.ctrl && !key.meta && !key.tab) {
          const { text } = classifyInputChunk(raw);
          const typed = text.replace(/[\r\n]/g, '');
          if (typed) setProjectPicker((p) => (p ? { ...p, query: p.query + typed, index: 0 } : p));
        }
        return;
      }

      // Model picker.
      if (pickerOpen) {
        if (key.escape) return setPickerOpen(false);
        if (key.upArrow) return setPickerIndex((i) => Math.max(0, i - 1));
        if (key.downArrow) return setPickerIndex((i) => Math.min(models.length - 1, i + 1));
        if (key.return) {
          const chosen = models[pickerIndex];
          if (chosen) {
            router.select(chosen.id);
            setSelectedModelId(chosen.id);
            setStatus(`model: ${chosen.label}`);
          }
          setPickerOpen(false);
        }
        return;
      }

      // Cancel a running turn.
      if (busy) {
        if (key.escape || (key.ctrl && raw === 'c')) {
          abortRef.current?.abort();
          setStatus('cancelling…');
        }
        return;
      }

      // Ctrl+C: copy the highlight if there is one; otherwise clear the prompt
      // line (not busy — the busy branch above aborts the running turn instead).
      if (key.ctrl && raw === 'c') {
        if (promptSelection) {
          void copyToClipboard(selectedText(input, promptSelection[0], promptSelection[1]));
          setAnchor(null);
          setStatus('copied selection');
          return;
        }
        setInput(fromString(''));
        setAnchor(null);
        setLinkIndex(-1);
        historyPos.current = -1;
        return;
      }

      // Ctrl+X: cut the highlight to the clipboard (no-op without a selection).
      if (key.ctrl && raw === 'x') {
        if (promptSelection) {
          const [a, b] = promptSelection;
          void copyToClipboard(selectedText(input, a, b));
          setInput((s) => deleteSelection(s, a, b));
          setAnchor(null);
          setStatus('cut selection');
        }
        return;
      }

      // Ctrl+L: highlight the whole current line from the keyboard.
      if (key.ctrl && raw === 'l') {
        selectCurrentLine();
        setStatus('selected line');
        return;
      }

      // Ctrl+K clears the transcript and drops a fresh empty prompt at the top.
      if (key.ctrl && raw === 'k') {
        setEntries([]);
        setInput(fromString(''));
        setAnchor(null);
        setLinkIndex(-1);
        historyPos.current = -1;
        setStatus('cleared');
        return;
      }

      // Link navigation when the prompt is empty.
      const inputText = toString(input);
      if (key.tab && links.length) {
        setLinkIndex((i) => (i + 1) % links.length);
        return;
      }
      if (key.ctrl && raw === 'o' && linkIndex >= 0 && links[linkIndex]) {
        void openLink(links[linkIndex]);
        return;
      }

      if (key.escape) {
        // First Esc drops the highlight; with nothing selected it clears the line.
        if (promptSelection) {
          setAnchor(null);
          return;
        }
        setInput(fromString(''));
        setLinkIndex(-1);
        return;
      }

      if (key.return) {
        if (!inputText.trim()) {
          if (linkIndex >= 0 && links[linkIndex]) void openLink(links[linkIndex]);
          return;
        }
        setInput(fromString(''));
        setAnchor(null);
        setLinkIndex(-1);
        // Plain `exit` / `quit` leave ottoline and return to the shell (same as :quit).
        const bare = inputText.trim().toLowerCase();
        if (bare === 'exit' || bare === 'quit') {
          cleanupAndExit();
          return;
        }
        if (inputText.startsWith(':')) void handleCommand(inputText);
        else if (inputText.startsWith('!')) void runShell(inputText.slice(1).trim());
        else void submitPrompt(inputText);
        return;
      }

      // Prompt history.
      if (key.upArrow) {
        const h = history.current;
        if (h.length) {
          historyPos.current = historyPos.current < 0 ? h.length - 1 : Math.max(0, historyPos.current - 1);
          setInput(fromString(h[historyPos.current]));
          setAnchor(null);
        }
        return;
      }
      if (key.downArrow) {
        const h = history.current;
        if (historyPos.current >= 0 && historyPos.current < h.length - 1) {
          historyPos.current += 1;
          setInput(fromString(h[historyPos.current]));
        } else {
          historyPos.current = -1;
          setInput(fromString(''));
        }
        setAnchor(null);
        return;
      }

      // Cursor movement. With Shift held, grow the highlight instead of moving
      // plainly (Shift+←/→ select by char, Shift+Ctrl+A/E select to line ends).
      if (key.leftArrow) return moveWithSelection(moveLeft, Boolean(key.shift));
      if (key.rightArrow) return moveWithSelection(moveRight, Boolean(key.shift));
      if (key.ctrl && raw === 'a') return moveWithSelection(moveHome, Boolean(key.shift));
      if (key.ctrl && raw === 'e') return moveWithSelection(moveEnd, Boolean(key.shift));

      // Delete the highlight if present, otherwise delete one char to the LEFT.
      // Terminals send the physical Backspace key as DEL (0x7f), which Ink
      // reports as `key.delete` (not `key.backspace`), so we treat both as a
      // backspace — the behavior a command line is expected to have.
      if (key.backspace || key.delete) {
        if (promptSelection) {
          const [a, b] = promptSelection;
          setInput((s) => deleteSelection(s, a, b));
          setAnchor(null);
          return;
        }
        return setInput((s) => backspace(s));
      }

      if (raw) {
        const { isPaste, text } = classifyInputChunk(raw);
        // Typing/pasting replaces the highlight (standard editor behavior).
        if (isPaste) replaceSelection((s) => insertText(s, text.replace(/\n/g, ' ')));
        else replaceSelection((s) => insertChar(s, text));
      }
    },
    { isActive: mode === 'agent' && !suspended },
  );

  if (suspended) return <Text>{''}</Text>;

  if (mode === 'editor' && editorFile) {
    return (
      <Editor
        filePath={editorFile}
        onExit={(saved) => {
          setMode('agent');
          setEditorFile(null);
          setStatus(saved ? 'saved & closed editor' : 'closed editor');
        }}
      />
    );
  }

  const selected = router.selectedModel();
  const rows = process.stdout.rows ?? 24;
  const maxEntries = Math.max(6, rows - 10);
  const visible = entries.slice(-maxEntries);

  return (
    <Box flexDirection="column">
      <ControlBar project={project} model={selected} controls={controls} busy={busy} connection={connection} />
      <Box flexDirection="column" flexGrow={1}>
        {visible.map((e) => (
          <EntryView key={e.id} entry={e} />
        ))}
      </Box>
      {links.length > 0 && <LinksBar links={links} selected={linkIndex} />}
      {projectPicker ? (
        <ProjectPicker
          matches={projectMatches}
          total={projectPicker.all.length}
          query={projectPicker.query}
          index={projectPicker.index}
          desktop={connection.mode === 'desktop'}
        />
      ) : pickerOpen ? (
        <ModelPicker models={models} index={pickerIndex} />
      ) : (
        <PromptLine input={input} selection={promptSelection} busy={busy} />
      )}
      <Text color="gray">{status}</Text>
      <Text color="gray" dimColor>
        Enter send · :help · :shortcuts · :model · :edit file · !cmd · ←/→ move · Shift+←/→ select · Ctrl+L line · Ctrl+C copy/clear · Ctrl+K clear · Esc cancel
      </Text>
    </Box>
  );
}

function ControlBar({
  project,
  model,
  controls,
  busy,
  connection,
}: {
  project: ProjectInfo;
  model: ModelInfo | null;
  controls: ControlState;
  busy: boolean;
  connection: ConnectionSnapshot;
}): React.ReactElement {
  return (
    <Box>
      <Text backgroundColor={busy ? 'yellow' : 'cyan'} color="black">
        {' '}
        ottoline{' '}
      </Text>
      <Text color="white"> {model ? model.label : 'no model (set API key)'} </Text>
      <Text color="gray">
        · effort:{controls.effort} · max:{controls.maxMode ? 'on' : 'off'} · stream:{controls.streaming ? 'on' : 'off'} · shell:
        {controls.allowShell ? 'on' : 'off'} · {project.name}
        {project.configured ? '' : ' (no otto.config.json)'}
      </Text>
      <Text color={connection.properlyConnected ? 'green' : 'yellow'}>
        {connection.mode === 'desktop' ? ' · desktop' : ' · terminal'}
        {connection.properlyConnected ? ' · properly connected' : ' · not connected'}
      </Text>
    </Box>
  );
}

function EntryView({ entry }: { entry: Entry }): React.ReactElement {
  switch (entry.kind) {
    case 'user':
      return (
        <Text>
          <Text color="cyan" bold>{'› '}</Text>
          {entry.source ? <Text color="magenta">{`[${entry.source}] `}</Text> : null}
          {entry.text}
        </Text>
      );
    case 'agent':
      return (
        <Box flexDirection="column">
          {entry.thinking ? <Text color="gray" dimColor>{`  (thinking) ${entry.thinking.slice(-200)}`}</Text> : null}
          <Text>{entry.text || (entry.thinking ? '' : '…')}</Text>
        </Box>
      );
    case 'tool': {
      const icon = entry.status === 'running' ? '⋯' : entry.status === 'ok' ? '✓' : '✗';
      const color = entry.status === 'err' ? 'red' : entry.status === 'ok' ? 'green' : 'yellow';
      return (
        <Text color={color}>
          {`  ${icon} ${entry.name}`}
          {entry.summary ? ` — ${entry.summary}` : ''}
        </Text>
      );
    }
    case 'shell':
      return (
        <Box flexDirection="column">
          <Text color="magenta">{`$ ${entry.command}`}</Text>
          {entry.output ? <Text>{entry.output}</Text> : null}
          <Text color="gray">{`[exit ${entry.code}]`}</Text>
        </Box>
      );
    case 'notice':
      return <Text color="blue">{entry.text}</Text>;
    case 'error':
      return <Text color="red">{`error: ${entry.text}`}</Text>;
  }
}

function LinksBar({ links, selected }: { links: FileRef[]; selected: number }): React.ReactElement {
  return (
    <Box flexDirection="column">
      <Text color="gray">open in Cursor (Tab to select, Ctrl+O / Enter to open):</Text>
      <Box flexWrap="wrap">
        {links.map((l, i) => {
          const label = `[${i}] ${l.relPath}${l.line ? `:${l.line}` : ''}`;
          return (
            <Text key={`${l.relPath}:${l.line ?? ''}`} inverse={i === selected} color="blueBright">
              {label}{'  '}
            </Text>
          );
        })}
      </Box>
    </Box>
  );
}

function ModelPicker({ models, index }: { models: ModelInfo[]; index: number }): React.ReactElement {
  const rows = process.stdout.rows ?? 24;
  const window = Math.max(5, Math.min(models.length, rows - 8));
  const start = Math.max(0, Math.min(index - Math.floor(window / 2), Math.max(0, models.length - window)));
  const shown = models.slice(start, start + window);
  return (
    <Box flexDirection="column" borderStyle="round" borderColor="cyan">
      <Text color="cyan">select a model (↑/↓, Enter, Esc):</Text>
      {shown.map((m, i) => {
        const real = start + i;
        return (
          <Text key={m.id} inverse={real === index}>
            {real === index ? '➤ ' : '  '}
            {m.label}
          </Text>
        );
      })}
    </Box>
  );
}

function ProjectPicker({
  matches,
  total,
  query,
  index,
  desktop,
}: {
  matches: OttoProjectEntry[];
  total: number;
  query: string;
  index: number;
  desktop: boolean;
}): React.ReactElement {
  const rows = process.stdout.rows ?? 24;
  const window = Math.max(3, Math.min(matches.length, rows - 12));
  const start = Math.max(0, Math.min(index - Math.floor(window / 2), Math.max(0, matches.length - window)));
  const shown = matches.slice(start, start + window);
  const nameWidth = Math.min(32, Math.max(8, ...matches.map((m) => m.name.length)));
  return (
    <Box flexDirection="column" borderStyle="round" borderColor="cyan">
      <Text color="cyan">
        connect to a local Otto project ({matches.length}/{total}) · ↑/↓ · Enter · Esc
      </Text>
      <Text color="gray">
        {desktop ? 'Enter opens it in Cursor and switches this window to it.' : 'Enter opens it in Cursor.'}
      </Text>
      <Text>
        <Text color="green" bold>{'filter › '}</Text>
        {query}
        <Text inverse>{' '}</Text>
      </Text>
      {shown.length === 0 ? <Text color="yellow">no project matches “{query}”</Text> : null}
      {shown.map((m, i) => {
        const real = start + i;
        const tags = [m.isSession ? 'this window' : '', m.isFramework ? 'otto framework' : '']
          .filter(Boolean)
          .join(', ');
        return (
          <Text key={m.root} inverse={real === index}>
            {real === index ? '➤ ' : '  '}
            {m.name.padEnd(nameWidth)}
            {'  '}
            <Text color={real === index ? undefined : 'gray'}>{tildePath(m.root)}</Text>
            {tags ? <Text color={real === index ? undefined : 'yellow'}>{`  [${tags}]`}</Text> : null}
          </Text>
        );
      })}
    </Box>
  );
}

function PromptLine({
  input,
  selection,
  busy,
}: {
  input: EditState;
  selection: [Position, Position] | null;
  busy: boolean;
}): React.ReactElement {
  const line = input.lines[0] ?? '';
  // The prompt is a single row, so a selection is just a [startCol, endCol)
  // span on it. Build one <Text> cell per column plus a trailing cell so the
  // cursor can sit past the last character. Kept as a single array of children
  // (always non-empty) to match the editor's renderer and keep Ink repainting.
  const selStart = selection ? selection[0].col : -1;
  const selEnd = selection ? selection[1].col : -1;
  const cells: React.ReactNode[] = [];
  for (let col = 0; col <= line.length; col += 1) {
    const atEnd = col === line.length;
    const ch = atEnd ? ' ' : line[col];
    const isCursor = col === input.col;
    const inSel = selection !== null && col >= selStart && col < selEnd;
    if (isCursor) cells.push(<Text key={col} inverse>{ch}</Text>);
    else if (inSel) cells.push(<Text key={col} backgroundColor="gray" color="white">{ch}</Text>);
    else if (!atEnd) cells.push(<Text key={col}>{ch}</Text>);
  }
  return (
    <Box>
      <Text color={busy ? 'yellow' : 'green'} bold>
        {busy ? '… ' : '› '}
      </Text>
      <Text>{cells}</Text>
    </Box>
  );
}

const HELP_TEXT = [
  'commands:',
  '  :guide            getting started: connect a Cursor project, then open the desktop window',
  '  :connect          pick a local Otto project (type to filter) and connect it to Cursor',
  '  :connect <path>   connect a specific folder; in the desktop window, switch to it',
  '  :model            open the unified model picker (Cursor + Claude)',
  '  :edit <file>      open a file in the editor (auto-pairing, copy/paste)',
  '  :sh               drop to an interactive $SHELL',
  '  :allow-shell      toggle whether the Claude agent may run shell commands',
  '  :effort low|medium|high   reasoning effort / thinking budget',
  '  :max              toggle large-context (Cursor max mode)',
  '  :stream           toggle streaming output',
  '  :context add <p> | :context clear   attach files/dirs to the turn',
  '  :copy             copy the last response to the clipboard',
  '  :links            list detected open-in-Cursor links',
  '  :shortcuts        list every keyboard shortcut for the command line',
  '  :clear            clear the transcript',
  '  :quit             exit (or just type "exit" / "quit")',
  'inline:',
  '  !<cmd>            run a one-off shell command',
  '  Tab / Ctrl+O     select / open a file link in Cursor',
  '  Ctrl+C           clear the current prompt line (cancels a running turn when busy)',
  '  Ctrl+K           clear the screen/transcript and start a fresh prompt at the top',
  '  :shortcuts        full keyboard reference (editing, selection, navigation)',
].join('\n');

/**
 * `:shortcuts` — the full keyboard reference for the command line. Covers
 * editing, highlighting/selection, navigation, and the agent-turn controls so
 * the prompt behaves like a familiar text editor.
 */
const SHORTCUTS_TEXT = [
  'command-line keyboard shortcuts:',
  '',
  'navigation:',
  '  ← / →                 move the cursor one character left / right',
  '  Ctrl+A / Ctrl+E       jump to the start / end of the line',
  '  ↑ / ↓                 previous / next prompt from history',
  '',
  'selection (highlight):',
  '  Shift+← / Shift+→     grow the highlight one character at a time',
  '  Shift+Ctrl+A          highlight from the cursor to the start of the line',
  '  Shift+Ctrl+E          highlight from the cursor to the end of the line',
  '  ⌘⇧← / ⌘⇧→            highlight to the line start / end (desktop window only)',
  '  Ctrl+L                highlight the whole current line',
  '  Esc                   drop the highlight (then clears the line if nothing is selected)',
  '',
  'editing:',
  '  type / paste          replaces the highlight if one is active',
  '  Backspace / Delete    delete the highlight, or one character when nothing is selected',
  '  Ctrl+C                copy the highlight (or clear the line when nothing is selected)',
  '  Ctrl+X                cut the highlight to the clipboard',
  '  auto-pairs            " \' ` ( ) [ ] { } — typing a closer skips an existing one',
  '',
  'turn / console:',
  '  Enter                 send the prompt to the selected agent',
  '  !<cmd> then Enter      run a one-off shell command',
  '  Tab / Ctrl+O          select / open a detected file link in Cursor',
  '  Ctrl+K                clear the transcript and start fresh',
  '  Esc (while running)   cancel the running turn',
  '  :help                 list all : commands',
].join('\n');
