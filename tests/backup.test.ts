import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { existsSync, readdirSync, rmSync, statSync, utimesSync, writeFileSync, copyFileSync, mkdirSync } from 'fs'
import { join } from 'path'
import Database from 'better-sqlite3'
import type { PrismaClient } from '@prisma/client'
import { borrarCarpeta, crearPrisma, rutas } from './base-temporal'
import { ensureDatabaseSchema } from '../src/main/database/migrate'
import { createBackup, listBackups, restoreBackup } from '../src/main/database/backup.service'

const contexto = vi.hoisted(() => ({ prisma: null as unknown }))

vi.mock('../src/main/database/paths', async () => (await import('./base-temporal')).rutas)
vi.mock('../src/main/shared/logger', async () => (await import('./base-temporal')).loggerMudo)
vi.mock('../src/main/database/client', () => ({ getPrismaClient: () => contexto.prisma }))

let prisma: PrismaClient

beforeAll(() => {
  ensureDatabaseSchema()
  prisma = crearPrisma()
  contexto.prisma = prisma
})

afterAll(async () => {
  await prisma.$disconnect()
  borrarCarpeta()
})

beforeEach(async () => {
  await prisma.cliente.deleteMany()
  await prisma.facturaCompra.deleteMany()
  rmSync(rutas.getBackupsDir(), { recursive: true, force: true })
})

const rutaDe = (fileName: string): string => join(rutas.getBackupsDir(), fileName)
const crearClientes = async (cantidad: number): Promise<void> => {
  for (let i = 0; i < cantidad; i++) await prisma.cliente.create({ data: { nombre: `Cliente ${i}` } })
}

function contarClientes(ruta: string): number {
  const db = new Database(ruta)
  try {
    return (db.prepare('SELECT count(*) AS n FROM clientes').get() as { n: number }).n
  } finally {
    db.close()
  }
}

describe('respaldos', () => {
  it('incluye las escrituras que todavía están en el WAL', async () => {
    await crearClientes(25)
    expect(statSync(`${rutas.getDatabaseFilePath()}-wal`).size).toBeGreaterThan(0)

    const backup = await createBackup()
    expect(contarClientes(rutaDe(backup.fileName))).toBe(25)
  })

  it('restaura con la app abierta y sigue funcionando', async () => {
    await crearClientes(3)
    const backup = await createBackup()
    await crearClientes(5)

    await restoreBackup(backup.fileName)

    expect(await prisma.cliente.count()).toBe(3)
    await crearClientes(1)
    expect(await prisma.cliente.count()).toBe(4)
    // El estado previo a restaurar quedó guardado.
    expect(listBackups().map((b) => contarClientes(rutaDe(b.fileName))).sort()).toEqual([3, 8])
  })

  it('permite restaurar el respaldo más antiguo aunque ya haya 20', async () => {
    await crearClientes(2)
    const antiguo = await createBackup()
    utimesSync(rutaDe(antiguo.fileName), new Date(2020, 0, 1), new Date(2020, 0, 1))
    for (let i = 0; i < 19; i++) copyFileSync(rutaDe(antiguo.fileName), rutaDe(`relleno-${i}.db`))
    await crearClientes(2)

    await restoreBackup(antiguo.fileName)

    expect(await prisma.cliente.count()).toBe(2)
    expect(existsSync(rutaDe(antiguo.fileName))).toBe(true)
  })

  it('no toca la base si el respaldo está dañado o vacío', async () => {
    await crearClientes(2)
    mkdirSync(rutas.getBackupsDir(), { recursive: true })
    writeFileSync(rutaDe('basura.db'), 'esto no es una base de datos')
    writeFileSync(rutaDe('vacio.db'), '')

    await expect(restoreBackup('basura.db')).rejects.toThrow('dañado o incompleto')
    await expect(restoreBackup('vacio.db')).rejects.toThrow('dañado o incompleto')
    expect(await prisma.cliente.count()).toBe(2)
  })
})

describe('corrección de fechas de compras antiguas', () => {
  const crearCompra = (fecha: Date) => prisma.facturaCompra.create({ data: { proveedorNombre: 'Proveedor', total: 1, fecha } })

  it('mueve al día elegido las guardadas como medianoche UTC, una sola vez y con copia previa', async () => {
    const antigua = await crearCompra(new Date(Date.UTC(2026, 11, 13)))
    const conHora = await crearCompra(new Date(2026, 11, 13, 15, 30))
    const fechaDe = async (id: number) => (await prisma.facturaCompra.findUniqueOrThrow({ where: { id } })).fecha

    ensureDatabaseSchema()
    ensureDatabaseSchema()

    expect(await fechaDe(antigua.id)).toEqual(new Date(2026, 11, 13))
    expect(await fechaDe(conHora.id)).toEqual(new Date(2026, 11, 13, 15, 30))
    expect(readdirSync(rutas.getBackupsDir()).filter((f) => f.startsWith('antes-de-corregir-fechas'))).toHaveLength(1)
  })
})
