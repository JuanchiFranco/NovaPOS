import { IPC } from '@shared/constants/ipc-channels'
import type { EstadoBaseDTO } from '@shared/types/dto'
import { registerAllIpcHandlers } from '../ipc/register-ipc'
import { AppError } from '../shared/errors'
import { handle } from '../shared/ipc-handler'
import { logger } from '../shared/logger'
import { createBackup, importarRespaldo, listBackups, reemplazarBaseDanada, startAutoBackup } from './backup.service'
import { disconnectPrisma, getPrismaClient } from './client'
import { pedirArchivoDeRespaldo } from './copia-externa.ipc'
import { esDano, revisarBase } from './revisar-base'
import { ensureAuthSeed } from './seed'

let estado: EstadoBaseDTO['estado'] = 'error'
let registrados = false
let recuperando = false

/** Abre la base y deja la aplicación lista. Si no puede, la interfaz muestra la pantalla de recuperación. */
export async function abrirBase(): Promise<void> {
  try {
    estado = revisarBase()
    if (estado !== 'lista') {
      logger.error(`La base de datos no se puede usar: ${estado}`)
      return
    }
    const prisma = getPrismaClient()
    await ensureAuthSeed(prisma)
    if (!registrados) registerAllIpcHandlers(prisma)
    registrados = true

    // Backup de seguridad al iniciar (además del automático periódico).
    try {
      await createBackup(undefined, false)
    } catch (error) {
      // Un respaldo fallido no debe impedir que la app abra.
      logger.error('Falló el backup de inicio', error)
    }
    startAutoBackup()
    logger.info('Aplicación inicializada correctamente')
  } catch (error) {
    estado = esDano(error) ? 'danada' : 'error'
    logger.error('Error crítico al inicializar la aplicación', error)
    await disconnectPrisma().catch(() => undefined)
  }
}

async function recuperar(obtenerRespaldo: () => Promise<string | null>): Promise<boolean> {
  // Sin sesión: nadie puede iniciarla con la base dañada. Por eso solo funciona en ese caso.
  if (estado !== 'danada' && estado !== 'falta') throw new AppError('La información del negocio está bien: no hay nada que recuperar.')
  if (recuperando) throw new AppError('Ya se está recuperando la información.')
  recuperando = true
  try {
    const fileName = await obtenerRespaldo()
    if (!fileName) return false
    reemplazarBaseDanada(fileName)
    await abrirBase()
    if ((estado as EstadoBaseDTO['estado']) !== 'lista') throw new AppError('Esa copia tampoco se pudo abrir. Prueba con otra.')
    return true
  } finally {
    recuperando = false
  }
}

export function registerRecuperacionIpc(): void {
  handle(IPC.recuperacion.estado, (): EstadoBaseDTO => ({ estado, respaldos: estado === 'lista' ? [] : listBackups() }), 'public')
  handle(IPC.recuperacion.restaurar, (fileName: string) => recuperar(async () => fileName), 'public')
  handle(IPC.recuperacion.restaurarArchivo, () =>
    recuperar(async () => {
      const ruta = await pedirArchivoDeRespaldo()
      return ruta ? importarRespaldo(ruta) : null
    }), 'public')
}
