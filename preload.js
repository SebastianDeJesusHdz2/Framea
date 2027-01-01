const { contextBridge, ipcRenderer, webUtils } = require('electron')

contextBridge.exposeInMainWorld('mediaTools', {
  open: file => ipcRenderer.invoke('media:open',webUtils.getPathForFile(file)),
  convert: () => ipcRenderer.invoke('media:convert'),
  frames: () => ipcRenderer.invoke('media:frames'),
  cancel: () => ipcRenderer.send('media:cancel'),
  progress: callback => ipcRenderer.on('media:progress',(_,seconds) => callback(seconds))
})
contextBridge.exposeInMainWorld('desktop',{
 call:(k,d)=>ipcRenderer.invoke('desktop:call',k,d),
 on:cb=>ipcRenderer.on('desktop:event',(_,k,d)=>cb(k,d)),
 files:list=>Array.from(list,f=>webUtils.getPathForFile(f))
})
