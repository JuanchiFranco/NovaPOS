import Database from 'better-sqlite3'
import { copyFileSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync, unlinkSync } from 'fs'
import { dirname, join, basename } from 'path'
import type { BackupInfo } from '@shared/types/dto'
import { getBackupsDir, getDatabaseFilePath } from './paths'
import { getPrismaClient } from './client'
import { ensureDatabaseSchema } from './migrate'
import { ensureAuthSeed } from './seed'
import { copiarAfuera } from './copia-externa'
import { AppError } from '../shared/errors'
import { logger } from '../shared/logger'

const MAX_BACKUPS = 20
const AUTO_BACKUP_INTERVAL_MS = 1000 * 60 * 60 * 6 // cada 6 horas

let intervalHandle: NodeJS.Timeout | null = null

function timestamp(): string {
  return new Date().toISOString().replace(/[:.]/g, '-')
}

/**
 * La base está en modo WAL: las escrituras recientes viven en el archivo `-wal`, así que copiar
 * solo el `.db` pierde datos. `VACUUM INTO` genera un archivo completo y consistente. Se ejecuta
 * a través de Prisma para no abrir una segunda librería SQLite sobre la base en uso.
 *
 * @param conservar respaldo que la limpieza de antiguos no debe borrar.
 * @param esperarCopia false para no demorar el arranque con una memoria USB lenta.
 */
export async function createBackup(conservar?: string, esperarCopia = true): Promise<BackupInfo> {
  const dbPath = getDatabaseFilePath()
  const backupsDir = getBackupsDir()
  mkdirSync(backupsDir, { recursive: true })

  if (!existsSync(dbPath)) {
    throw new Error('No existe base de datos para respaldar todavía.')
  }

  const fileName = `inventario-${timestamp()}.db`
  const destPath = join(backupsDir, fileName)
  try {
    await getPrismaClient().$executeRaw`VACUUM INTO ${destPath}`
  } catch (error) {
    rmSync(destPath, { force: true })
    throw error
  }
  pruneOldBackups(backupsDir, conservar)

  logger.info('Backup creado', { fileName })
  const copia = copiarAfuera(destPath)
  if (esperarCopia) await copia
  const stats = statSync(destPath)
  return { fileName, createdAt: stats.mtime.toISOString(), sizeBytes: stats.size }
}

function pruneOldBackups(backupsDir: string, conservar?: string): void {
  const files = readdirSync(backupsDir)
    .filter((f) => f.endsWith('.db') && f !== conservar)
    .map((f) => ({ f, mtime: statSync(join(backupsDir, f)).mtimeMs }))
    .sort((a, b) => b.mtime - a.mtime)

  files.slice(MAX_BACKUPS).forEach(({ f }) => unlinkSync(join(backupsDir, f)))
}

export function listBackups(): BackupInfo[] {
  const backupsDir = getBackupsDir()
  if (!existsSync(backupsDir)) return []
  return readdirSync(backupsDir)
    .filter((f) => f.endsWith('.db'))
    .map((f) => {
      const stats = statSync(join(backupsDir, f))
      return { fileName: f, createdAt: stats.mtime.toISOString(), sizeBytes: stats.size }
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
}

/** Rechaza archivos dañados o sin las tablas principales antes de tocar la base actual. */
function validarBackup(backupPath: string): void {
  let db: Database.Database | null = null
  let valido = false
  try {
    db = new Database(backupPath, { fileMustExist: true })
    const tablas = db
      .prepare("SELECT count(*) AS n FROM sqlite_master WHERE type = 'table' AND name IN ('usuarios', 'productos', 'ventas')")
      .get() as { n: number }
    valido = tablas.n === 3 && db.pragma('quick_check', { simple: true }) === 'ok'
  } catch {
    valido = false
  } finally {
    db?.close()
  }
  if (!valido) throw new AppError('El respaldo está dañado o incompleto: no se restauró nada.')
}

export async function restoreBackup(fileName: string): Promise<void> {
  const nombre = basename(fileName)
  const backupPath = join(getBackupsDir(), nombre)
  if (!existsSync(backupPath)) {
    throw new AppError('El archivo de respaldo indicado no existe.')
  }
  validarBackup(backupPath)
  // Se respalda el estado actual antes de sobreescribir, por seguridad.
  await createBackup(nombre)

  const dbPath = getDatabaseFilePath()
  const temporal = `${dbPath}.restaurando`
  copyFileSync(backupPath, temporal)

  // El archivo no se puede cambiar con la base abierta. Prisma se reconecta solo en la siguiente consulta.
  await getPrismaClient().$disconnect()
  // Sin `await` hasta terminar el cambio, para que ninguna consulta se cuele a mitad.
  renameSync(temporal, dbPath)
  rmSync(`${dbPath}-wal`, { force: true })
  rmSync(`${dbPath}-shm`, { force: true })

  // Un respaldo antiguo puede venir de una versión anterior de la app.
  ensureDatabaseSchema()
  await ensureAuthSeed(getPrismaClient())
  logger.info('Base de datos restaurada desde backup', { fileName: nombre })
}

/** Guarda en la carpeta de respaldos un archivo traído de afuera, si es un respaldo válido, y devuelve su nombre. */
export function importarRespaldo(ruta: string): string {
  const nombre = `importado-${timestamp()}.db`
  const destino = join(getBackupsDir(), nombre)
  mkdirSync(getBackupsDir(), { recursive: true })
  copyFileSync(ruta, destino)
  try {
    validarBackup(destino)
  } catch (error) {
    rmSync(destino, { force: true })
    throw error
  }
  return nombre
}

/**
 * Pone un respaldo en lugar de una base que no abre. A diferencia de `restoreBackup`, no puede respaldar
 * antes el estado actual: conserva los archivos dañados con otro nombre, por si se pueden rescatar.
 */
export function reemplazarBaseDanada(fileName: string): void {
  const backupPath = join(getBackupsDir(), basename(fileName))
  if (!existsSync(backupPath)) throw new AppError('El archivo de respaldo indicado no existe.')
  validarBackup(backupPath)

  const dbPath = getDatabaseFilePath()
  mkdirSync(dirname(dbPath), { recursive: true })
  const temporal = `${dbPath}.restaurando`
  copyFileSync(backupPath, temporal)

  const apartados: [string, string][] = []
  try {
    const marca = timestamp()
    for (const sufijo of ['', '-wal', '-shm']) {
      const actual = `${dbPath}${sufijo}`
      if (!existsSync(actual)) continue
      const apartado = join(dirname(dbPath), `danada-${marca}.db${sufijo}`)
      renameSync(actual, apartado)
      apartados.push([actual, apartado])
    }
    renameSync(temporal, dbPath)
  } catch (error) {
    apartados.reverse().forEach(([actual, apartado]) => renameSync(apartado, actual))
    rmSync(temporal, { force: true })
    logger.error('No se pudo reemplazar la base dañada', error)
    throw new AppError('No se pudo reemplazar la información. Cierra las demás ventanas de TramaPOS e inténtalo de nuevo.')
  }
  logger.info('Base dañada reemplazada por un respaldo', { fileName })
}

export function startAutoBackup(): void {
  if (intervalHandle) return
  intervalHandle = setInterval(() => {
    createBackup().catch((error) => logger.error('Falló el backup automático', error))
  }, AUTO_BACKUP_INTERVAL_MS)
}

export function stopAutoBackup(): void {
  if (intervalHandle) {
    clearInterval(intervalHandle)
    intervalHandle = null
  }
}
