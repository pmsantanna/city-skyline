/* ══════════════════════════════════════════════════════════════════
   CIDADE — processo main
   O filesystem vive aqui. O renderer pede "escolha e escaneie" e
   recebe de volta um modelo de cidade — nunca um caminho arbitrário
   para ler por conta própria.
   ══════════════════════════════════════════════════════════════════ */

const { app, BrowserWindow, ipcMain, dialog } = require('electron')
const path = require('path')
const { scanProject } = require('./scanner')

function createWindow() {
  const win = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 940,
    minHeight: 620,
    backgroundColor: '#0a0a0a',
    title: 'Cidade',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  if (process.env.VITE_DEV_SERVER_URL) {
    win.loadURL(process.env.VITE_DEV_SERVER_URL)
  } else {
    win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  }
}

ipcMain.handle('project:pickAndScan', async (evt) => {
  const win = BrowserWindow.fromWebContents(evt.sender)
  const { canceled, filePaths } = await dialog.showOpenDialog(win, {
    title: 'Escolha a raiz de um projeto Java',
    properties: ['openDirectory'],
  })
  if (canceled || !filePaths[0]) return { ok: false, canceled: true }

  try {
    const city = scanProject(filePaths[0])
    if (!city.stats.classes) {
      return { ok: false, error: 'nenhum .java encontrado nessa pasta' }
    }
    return { ok: true, city }
  } catch (err) {
    return { ok: false, error: err.message }
  }
})

app.whenReady().then(() => {
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
