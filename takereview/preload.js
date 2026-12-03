'use strict';
const { contextBridge, ipcRenderer, webUtils } = require('electron');
const on = (ch, fn) => ipcRenderer.on(ch, (_e, d) => fn(d));
contextBridge.exposeInMainWorld('desktop', {
  engine: () => ipcRenderer.invoke('engine:get'),
  restartEngine: () => ipcRenderer.invoke('engine:restart'),
  pickFiles: () => ipcRenderer.invoke('pick:files'),
  pickFolder: () => ipcRenderer.invoke('pick:folder'),
  // Real paths of files dropped on the window (folders included).
  pathsOf: files => [...files].map(f => { try { return webUtils.getPathForFile(f); } catch { return ''; } }).filter(Boolean),
  show: p => ipcRenderer.invoke('file:show', p),
  openFolder: p => ipcRenderer.invoke('folder:open', p),
  info: () => ipcRenderer.invoke('app:info'),
  shellLog: () => ipcRenderer.invoke('shell:log'),
  installPremierePanel: () => ipcRenderer.invoke('premiere:install'),
  focus: () => ipcRenderer.invoke('win:focus'),
  setTheme: dark => ipcRenderer.invoke('theme:set', dark),
  update: () => ipcRenderer.invoke('upd:get'),
  checkUpdate: () => ipcRenderer.invoke('upd:check'),
  installUpdate: () => ipcRenderer.invoke('upd:install'),
  on
});
