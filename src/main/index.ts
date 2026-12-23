import { app, shell, BrowserWindow } from 'electron'
import { basename, join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { getPrismaClient, disconnectPrisma } from './database/client'
import { startAutoBackup, stopAutoBackup, createBackup } from './database/backup.service'
import { resolverCarpetaDeDatos } from './database/carpeta-datos'
import { ensureAuthSeed } from './database/seed'
import { registerAllIpcHandlers } from './ipc/register-ipc'
import { logger } from './shared/logger'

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

  try {
    const prisma = getPrismaClient()
    await ensureAuthSeed(prisma)
    registerAllIpcHandlers(prisma)

    // Backup de seguridad al iniciar (además del automático periódico).
    try {
      await createBackup()
    } catch (error) {
      // Un respaldo fallido no debe impedir que la app abra.
      logger.error('Falló el backup de inicio', error)
    }
    startAutoBackup()

    logger.info('Aplicación inicializada correctamente')
  } catch (error) {
    logger.error('Error crítico al inicializar la aplicación', error)
  }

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
