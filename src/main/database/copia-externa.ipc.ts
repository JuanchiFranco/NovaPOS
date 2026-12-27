import { dialog } from 'electron'
import { join } from 'path'
import { IPC } from '@shared/constants/ipc-channels'
import { handle } from '../shared/ipc-handler'
import { setSessionUser } from '../modules/auth/session'
import { createBackup, importarRespaldo, restoreBackup } from './backup.service'
import { elegirCarpetaExterna, estadoCopiaExterna } from './copia-externa'
import { getBackupsDir } from './paths'

/** Pide un archivo de respaldo guardado fuera del equipo. Devuelve null si se cierra la ventana. */
export async function pedirArchivoDeRespaldo(): Promise<string | null> {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    title: 'Elegir una copia de seguridad de TramaPOS',
    filters: [{ name: 'Copia de TramaPOS', extensions: ['db'] }],
    properties: ['openFile']
  })
  return canceled ? null : (filePaths[0] ?? null)
}

export function registerCopiaExternaIpc(): void {
  handle(IPC.copiaExterna.estado, () => estadoCopiaExterna(), 'sistema.backups')

  handle(IPC.copiaExterna.elegirCarpeta, async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog({
      title: 'Elegir dónde guardar las copias de seguridad',
      properties: ['openDirectory', 'createDirectory']
    })
    if (canceled || !filePaths[0]) return null
    const respaldo = await createBackup()
    return elegirCarpetaExterna(filePaths[0], join(getBackupsDir(), respaldo.fileName))
  }, 'sistema.backups')

  handle(IPC.copiaExterna.restaurarArchivo, async () => {
    const ruta = await pedirArchivoDeRespaldo()
    if (!ruta) return false
    await restoreBackup(importarRespaldo(ruta))
    setSessionUser(null)
    return true
  }, 'sistema.backups')
}
