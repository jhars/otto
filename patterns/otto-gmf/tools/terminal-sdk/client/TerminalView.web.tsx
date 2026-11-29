import React, { useEffect, useRef, useCallback } from 'react';
import type { TerminalOutputLine } from './types';

let Terminal: any;
let FitAddon: any;
let xtermLoaded = false;

function injectXtermCSS() {
  if (document.getElementById('xterm-sdk-css')) return;
  const link = document.createElement('link');
  link.id = 'xterm-sdk-css';
  link.rel = 'stylesheet';
  link.href = 'https://cdn.jsdelivr.net/npm/@xterm/xterm@6/css/xterm.min.css';
  document.head.appendChild(link);
}

const loadXterm = async () => {
  if (xtermLoaded) return;
  injectXtermCSS();
  const [xtermMod, fitMod] = await Promise.all([
    import('@xterm/xterm'),
    import('@xterm/addon-fit'),
  ]);
  Terminal = xtermMod.Terminal;
  FitAddon = fitMod.FitAddon;
  xtermLoaded = true;
};

interface TerminalViewProps {
  output: TerminalOutputLine[];
  status: 'disconnected' | 'connecting' | 'connected' | 'running' | 'error';
  onResize?: (cols: number, rows: number) => void;
  height?: number | string;
}

export function TerminalView({ output, status, onResize, height = 400 }: TerminalViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const termRef = useRef<any>(null);
  const fitAddonRef = useRef<any>(null);
  const writtenCountRef = useRef(0);

  const initTerminal = useCallback(async () => {
    if (!containerRef.current || termRef.current) return;

    await loadXterm();

    const fitAddon = new FitAddon();
    fitAddonRef.current = fitAddon;

    const term = new Terminal({
      theme: {
        background: '#0d1117',
        foreground: '#c9d1d9',
        cursor: '#58a6ff',
        selectionBackground: '#264f78',
        black: '#484f58',
        red: '#ff7b72',
        green: '#3fb950',
        yellow: '#d29922',
        blue: '#58a6ff',
        magenta: '#bc8cff',
        cyan: '#39d2c0',
        white: '#b1bac4',
        brightBlack: '#6e7681',
        brightRed: '#ffa198',
        brightGreen: '#56d364',
        brightYellow: '#e3b341',
        brightBlue: '#79c0ff',
        brightMagenta: '#d2a8ff',
        brightCyan: '#56d4dd',
        brightWhite: '#f0f6fc',
      },
      fontFamily: '"Fira Code", "Cascadia Code", "JetBrains Mono", Menlo, Monaco, "Courier New", monospace',
      fontSize: 13,
      lineHeight: 1.4,
      cursorBlink: false,
      disableStdin: true,
      convertEol: true,
      scrollback: 5000,
    });

    term.loadAddon(fitAddon);
    term.open(containerRef.current);
    fitAddon.fit();
    termRef.current = term;

    if (onResize) {
      term.onResize(({ cols, rows }: { cols: number; rows: number }) => {
        onResize(cols, rows);
      });
    }
  }, [onResize]);

  useEffect(() => {
    initTerminal();

    const handleWindowResize = () => {
      fitAddonRef.current?.fit();
    };
    window.addEventListener('resize', handleWindowResize);

    return () => {
      window.removeEventListener('resize', handleWindowResize);
      termRef.current?.dispose();
      termRef.current = null;
      fitAddonRef.current = null;
      writtenCountRef.current = 0;
    };
  }, [initTerminal]);

  useEffect(() => {
    const term = termRef.current;
    if (!term) return;

    const newLines = output.slice(writtenCountRef.current);
    for (const line of newLines) {
      if (line.stream === 'stderr') {
        term.write(`\x1b[31m${line.text}\x1b[0m`);
      } else if (line.stream === 'system') {
        term.write(`\x1b[36m${line.text}\x1b[0m`);
      } else {
        term.write(line.text);
      }
    }
    writtenCountRef.current = output.length;
  }, [output]);

  useEffect(() => {
    if (output.length === 0 && termRef.current) {
      termRef.current.clear();
      writtenCountRef.current = 0;
    }
  }, [output.length]);

  useEffect(() => {
    setTimeout(() => fitAddonRef.current?.fit(), 100);
  }, [height]);

  return (
    <div style={{ position: 'relative', height, width: '100%' }}>
      <div
        ref={containerRef}
        style={{
          height: '100%',
          width: '100%',
          borderRadius: 6,
          overflow: 'hidden',
          border: '1px solid #30363d',
        }}
      />
      {status === 'disconnected' && (
        <div style={{
          position: 'absolute', top: 8, right: 8,
          background: '#da3633', color: '#fff',
          padding: '2px 8px', borderRadius: 4, fontSize: 11,
          fontWeight: 600,
        }}>
          DISCONNECTED
        </div>
      )}
      {status === 'connecting' && (
        <div style={{
          position: 'absolute', top: 8, right: 8,
          background: '#d29922', color: '#000',
          padding: '2px 8px', borderRadius: 4, fontSize: 11,
          fontWeight: 600,
        }}>
          CONNECTING...
        </div>
      )}
    </div>
  );
}
