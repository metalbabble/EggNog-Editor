const { contextBridge, ipcRenderer, webUtils } = require('electron');

const invoke = (channel) => (...args) => ipcRenderer.invoke(channel, ...args);

contextBridge.exposeInMainWorld('eggnog', {
  platform: process.platform,
  ready: invoke('app:ready'),
  readFile: invoke('file:read'),
  saveFile: invoke('file:save'),
  statFile: invoke('file:stat'),
  pickOpen: invoke('dialog:open'),
  pickSave: invoke('dialog:save'),
  askUnsaved: invoke('dialog:unsaved'),
  askOverwrite: invoke('dialog:overwrite'),
  showError: invoke('dialog:error'),
  setSettings: invoke('settings:set'),
  finishClose: invoke('window:finish-close'),
  setTitle: invoke('window:title'),
  pathForFile: (file) => webUtils.getPathForFile(file),
  onCommand: (fn) => ipcRenderer.on('command', (_e, name, arg) => fn(name, arg)),
  onSettings: (fn) => ipcRenderer.on('settings', (_e, settings) => fn(settings)),
});
