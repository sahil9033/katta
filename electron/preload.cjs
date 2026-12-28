const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('kattaNative', {
  platform: process.platform,
  signInWithGoogle: (clientId) => ipcRenderer.invoke('katta:oauth:google', clientId)
});
