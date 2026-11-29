/**
 * Preload: the only bridge between the renderer and the main process.
 * Exposes a minimal, typed `window.ottoline` API over contextBridge.
 */
import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';

const api = {
  pty: {
    onData: (cb: (data: string) => void): void => {
      ipcRenderer.on('pty:data', (_e: IpcRendererEvent, data: string) => cb(data));
    },
    write: (data: string): void => {
      ipcRenderer.send('pty:write', data);
    },
    resize: (cols: number, rows: number): void => {
      ipcRenderer.send('pty:resize', { cols, rows });
    },
  },
  clipboard: {
    read: (): Promise<string> => ipcRenderer.invoke('clipboard:read'),
    write: (text: string): Promise<void> => ipcRenderer.invoke('clipboard:write', text),
  },
  /** Menu/edit actions pushed from the main process (copy/cut). */
  onMenu: (cb: (action: string) => void): void => {
    ipcRenderer.on('menu', (_e: IpcRendererEvent, action: string) => cb(action));
  },
};

export type OttolineApi = typeof api;

contextBridge.exposeInMainWorld('ottoline', api);
