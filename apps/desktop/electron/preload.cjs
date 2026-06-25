const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('cognilearnDesktop', {
  init: () => ipcRenderer.invoke('desktop:init'),
  startLesson: () => ipcRenderer.invoke('lesson:start'),
  advancePhase: () => ipcRenderer.invoke('lesson:advance'),
});
