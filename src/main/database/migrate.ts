import Database from 'better-sqlite3'
import { existsSync, mkdirSync, readFileSync } from 'fs'
import { dirname, join } from 'path'
import { claveDiaLocal, parseFecha } from '@shared/fechas'
import { getBackupsDir, getDatabaseFilePath, getInitSqlPath } from './paths'

/**
 * Garantiza que el esquema exista antes de que Prisma Client se conecte.
 * Es idempotente: usa CREATE TABLE IF NOT EXISTS, por lo que es seguro
 * ejecutarlo en cada arranque de la aplicación.
 */
export function ensureDatabaseSchema(): string {
  const dbPath = getDatabaseFilePath()
  mkdirSync(dirname(dbPath), { recursive: true })

  const initSqlPath = getInitSqlPath()
  if (!existsSync(initSqlPath)) {
    throw new Error(`No se encontró el script de inicialización de base de datos en: ${initSqlPath}`)
  }

  const sql = readFileSync(initSqlPath, 'utf-8')
  const db = new Database(dbPath)
  try {
    db.pragma('journal_mode = WAL')
    db.pragma('foreign_keys = ON')
    // Debe ejecutarse antes de init.sql: sus sentencias INSERT referencian columnas
    // que en bases de datos ya existentes todavía no existen (SQLite valida las
    // columnas al preparar el statement, sin importar si el WHERE lo vuelve un no-op).
    addMissingColumns(db)
    db.exec(sql)
    corregirFechasDeCompras(db)
  } finally {
    db.close()
  }

  return dbPath
}

/**
 * Hasta la versión 1.2.0 la fecha elegida en una compra se guardaba como medianoche UTC, que en
 * América cae el día anterior. Esas filas se reconocen porque son medianoche UTC exacta; se mueven
 * a la medianoche local del día elegido, guardando antes una copia de la base. Es idempotente.
 */
function corregirFechasDeCompras(db: Database.Database): void {
  const filas = db
    .prepare("SELECT id, fecha FROM facturas_compra WHERE typeof(fecha) = 'integer' AND fecha % 86400000 = 0")
    .all() as { id: number; fecha: number }[]
  const cambios = filas
    .map(({ id, fecha }) => ({ id, antes: fecha, despues: parseFecha(new Date(fecha).toISOString().slice(0, 10)).getTime() }))
    .filter((c) => c.antes !== c.despues)
  if (cambios.length === 0) return

  const backupsDir = getBackupsDir()
  mkdirSync(backupsDir, { recursive: true })
  db.prepare('VACUUM INTO ?').run(join(backupsDir, `antes-de-corregir-fechas-${claveDiaLocal(new Date())}-${Date.now()}.db`))

  const actualizar = db.prepare('UPDATE facturas_compra SET fecha = ? WHERE id = ?')
  db.transaction(() => cambios.forEach((c) => actualizar.run(c.despues, c.id)))()
}

/**
 * Añade columnas nuevas a bases de datos creadas con una versión anterior de init.sql.
 * `CREATE TABLE IF NOT EXISTS` no altera tablas ya existentes, así que las columnas
 * agregadas después del primer arranque deben aplicarse aquí con ALTER TABLE.
 */
function tableExists(db: Database.Database, name: string): boolean {
  return Boolean(db.prepare('SELECT 1 FROM sqlite_master WHERE type = ? AND name = ?').get('table', name))
}

function addMissingColumns(db: Database.Database): void {
  if (tableExists(db, 'configuracion')) {
    const columns = db.prepare('PRAGMA table_info("configuracion")').all() as { name: string }[]
    const columnNames = new Set(columns.map((c) => c.name))

    if (!columnNames.has('eslogan')) {
      db.exec('ALTER TABLE "configuracion" ADD COLUMN "eslogan" TEXT')
    }
    if (!columnNames.has('mensajePie')) {
      db.exec('ALTER TABLE "configuracion" ADD COLUMN "mensajePie" TEXT')
    }
  }

  if (tableExists(db, 'productos')) {
    const columns = db.prepare('PRAGMA table_info("productos")').all() as { name: string }[]
    const columnNames = new Set(columns.map((c) => c.name))

    if (!columnNames.has('precioMayorista')) {
      db.exec('ALTER TABLE "productos" ADD COLUMN "precioMayorista" REAL')
    }
  }
}
