const { contextBridge, ipcRenderer } = require('electron')

/* Uma função. O renderer não escolhe caminhos nem lê arquivos. */
contextBridge.exposeInMainWorld('cidade', {
  pickAndScan: () => ipcRenderer.invoke('project:pickAndScan'),
})
