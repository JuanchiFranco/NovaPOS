import Database from 'better-sqlite3'
import { existsSync, statSync } from 'fs'
import { listBackups } from './backup.service'
import { getDatabaseFilePath } from './paths'

export const esDano = (error: unknown): boolean =>
  /^SQLITE_(CORRUPT|NOTADB)/.test(String((error as { code?: unknown } | null)?.code ?? '')) ||
  /malformed|not a database/i.test(error instanceof Error ? error.message : '')

/** Revisa la base antes de usarla. Que falte solo es normal en una instalación nueva, que no tiene respaldos. */
export function revisarBase(): 'lista' | 'danada' | 'falta' {
  const dbPath = getDatabaseFilePath()
  if (!existsSync(dbPath) || statSync(dbPath).size === 0) return listBackups().length > 0 ? 'falta' : 'lista'

  let db: Database.Database | null = null
  try {
    db = new Database(dbPath, { fileMustExist: true })
    return db.pragma('quick_check', { simple: true }) === 'ok' ? 'lista' : 'danada'
  } catch (error) {
    if (esDano(error)) return 'danada'
    throw error
  } finally {
    db?.close()
  }
}
