import { app, shell, BrowserWindow } from 'electron'
import { basename, join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { disconnectPrisma } from './database/client'
import { stopAutoBackup } from './database/backup.service'
import { resolverCarpetaDeDatos } from './database/carpeta-datos'
import { abrirBase, registerRecuperacionIpc } from './database/arranque'
import { registerCopiaExternaIpc } from './database/copia-externa.ipc'

// El nombre del paquete cambió con la marca: se conservan los datos que la app dejó en la carpeta anterior.
// Con --user-data-dir (pruebas) y en desarrollo la carpeta la fija quien ejecuta, no se toca.
if (!is.dev && !app.commandLine.hasSwitch('user-data-dir')) {
  const actual = basename(app.getPath('userData'))
  app.setPath('userData', resolverCarpetaDeDatos(app.getPath('appData'), actual))
}

function createMainWindow(): void {
  const mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1024,
    minHeight: 640,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#0f172a',
    // En producción el ícono queda embebido en el .exe por electron-builder;
    // en desarrollo hay que indicarlo para que la ventana/taskbar no usen el de Electron por defecto.
    ...(is.dev ? { icon: join(__dirname, '../../resources/icon.png') } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.mjs'),
      sandbox: false
    }
  })

  mainWindow.on('ready-to-show', () => mainWindow.show())

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(async () => {
  electronApp.setAppUserModelId('com.juanfranco.novapos')

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  registerRecuperacionIpc()
  registerCopiaExternaIpc()
  await abrirBase()

  createMainWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('before-quit', async (event) => {
  event.preventDefault()
  stopAutoBackup()
  await disconnectPrisma()
  app.exit(0)
})
