import { resolve } from 'node:path';
import { defineConfig, externalizeDepsPlugin } from 'electron-vite';

/**
 * Three build targets:
 *   - main    : Electron main process (spawns the PTY, owns the control socket).
 *   - preload : contextBridge API exposed to the renderer.
 *   - renderer: the xterm.js terminal page.
 *
 * `externalizeDepsPlugin` keeps native/node deps (notably `node-pty`) out of the
 * bundle so they load from node_modules at runtime with the correct ABI.
 */
export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
    build: {
      rollupOptions: {
        input: { index: resolve(__dirname, 'src/main/index.ts') },
      },
    },
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    build: {
      rollupOptions: {
        input: { index: resolve(__dirname, 'src/preload/index.ts') },
      },
    },
  },
  renderer: {
    root: resolve(__dirname, 'src/renderer'),
    build: {
      rollupOptions: {
        input: { index: resolve(__dirname, 'src/renderer/index.html') },
      },
    },
  },
});
