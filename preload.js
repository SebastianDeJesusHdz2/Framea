const { contextBridge, ipcRenderer, webUtils } = require('electron')

contextBridge.exposeInMainWorld('mediaTools', {
  open: file => ipcRenderer.invoke('media:open',webUtils.getPathForFile(file)),
  convert: () => ipcRenderer.invoke('media:convert'),
  frames: () => ipcRenderer.invoke('media:frames'),
  cancel: () => ipcRenderer.send('media:cancel'),
  progress: callback => ipcRenderer.on('media:progress',(_,seconds) => callback(seconds))
})
