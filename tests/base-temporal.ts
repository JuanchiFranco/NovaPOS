/** Base SQLite desechable para las pruebas, creada con el mismo init.sql que usa la app. */
import { mkdtempSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join, resolve } from 'path'
import { PrismaClient } from '@prisma/client'

export const carpeta = mkdtempSync(join(tmpdir(), 'tramapos-test-'))

export const rutas = {
  getDatabaseFilePath: (): string => join(carpeta, 'inventario.db'),
  getBackupsDir: (): string => join(carpeta, 'backups'),
  getCopiaExternaPath: (): string => join(carpeta, 'copia-externa.json'),
  getInitSqlPath: (): string => resolve('prisma/init.sql')
}

export const loggerMudo = { logger: { info: () => {}, warn: () => {}, error: () => {} } }

export function crearPrisma(): PrismaClient {
  return new PrismaClient({ datasources: { db: { url: `file:${rutas.getDatabaseFilePath()}` } } })
}

export function borrarCarpeta(): void {
  rmSync(carpeta, { recursive: true, force: true })
}
