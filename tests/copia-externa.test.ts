import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'fs'
import { hostname } from 'os'
import { join } from 'path'
import type { PrismaClient } from '@prisma/client'
import { borrarCarpeta, carpeta, crearPrisma, rutas } from './base-temporal'
import { ensureDatabaseSchema } from '../src/main/database/migrate'
import { createBackup, importarRespaldo, listBackups, reemplazarBaseDanada } from '../src/main/database/backup.service'
import { elegirCarpetaExterna, estadoCopiaExterna } from '../src/main/database/copia-externa'
import { revisarBase } from '../src/main/database/revisar-base'

const contexto = vi.hoisted(() => ({ prisma: null as unknown }))

vi.mock('../src/main/database/paths', async () => (await import('./base-temporal')).rutas)
vi.mock('../src/main/shared/logger', async () => (await import('./base-temporal')).loggerMudo)
vi.mock('../src/main/database/client', () => ({ getPrismaClient: () => contexto.prisma, disconnectPrisma: async () => {} }))

const usb = join(carpeta, 'usb')
const destino = join(usb, `TramaPOS-copias-${hostname()}`)
const base = rutas.getDatabaseFilePath()
let prisma: PrismaClient

beforeAll(() => {
  ensureDatabaseSchema()
  prisma = crearPrisma()
  contexto.prisma = prisma
})

beforeEach(() => {
  for (const ruta of [usb, rutas.getBackupsDir(), rutas.getCopiaExternaPath()]) rmSync(ruta, { recursive: true, force: true })
})

afterAll(async () => {
  await prisma.$disconnect()
  borrarCarpeta()
})

const activar = async () => {
  mkdirSync(usb, { recursive: true })
  const { fileName } = await createBackup()
  return elegirCarpetaExterna(usb, join(rutas.getBackupsDir(), fileName))
}

describe('copia fuera del equipo', () => {
  it('avisa mientras no se haya elegido una carpeta', () => {
    expect(estadoCopiaExterna()).toMatchObject({ carpeta: null, pendiente: true })
  })

  it('copia el respaldo al elegir la carpeta y cada respaldo siguiente', async () => {
    expect(await activar()).toMatchObject({ carpeta: usb, error: null, pendiente: false })
    const { fileName } = await createBackup()

    expect(readdirSync(destino)).toHaveLength(2)
    expect(readFileSync(join(destino, fileName))).toEqual(readFileSync(join(rutas.getBackupsDir(), fileName)))
  })

  it('sin la memoria conectada crea el respaldo local, guarda el motivo y avisa a los días', async () => {
    await activar()
    rmSync(usb, { recursive: true })
    await createBackup()

    expect(listBackups()).toHaveLength(2)
    expect(estadoCopiaExterna().error).toContain('No se pudo guardar la copia')
    expect(estadoCopiaExterna().pendiente).toBe(false)

    const ajustes = JSON.parse(readFileSync(rutas.getCopiaExternaPath(), 'utf-8'))
    writeFileSync(rutas.getCopiaExternaPath(), JSON.stringify({ ...ajustes, ultimaCopia: new Date(Date.now() - 4 * 86_400_000).toISOString() }))
    expect(estadoCopiaExterna().pendiente).toBe(true)
  })

  it('conserva 20 copias y no toca archivos ajenos', async () => {
    await activar()
    for (let i = 0; i < 25; i++) writeFileSync(join(destino, `inventario-2020-01-${10 + i}T00-00-00-000Z.db`), 'vieja')
    writeFileSync(join(destino, 'mis-fotos.db'), 'ajeno')
    const { fileName } = await createBackup()

    const archivos = readdirSync(destino)
    expect(archivos.filter((f) => f.startsWith('inventario-'))).toHaveLength(20)
    expect(archivos).toEqual(expect.arrayContaining([fileName, 'mis-fotos.db']))
  })

  it('importa una copia válida y rechaza un archivo cualquiera', async () => {
    await activar()
    expect(existsSync(join(rutas.getBackupsDir(), importarRespaldo(join(destino, readdirSync(destino)[0]))))).toBe(true)

    writeFileSync(join(usb, 'otra-cosa.db'), 'no es una base')
    const antes = listBackups().length
    expect(() => importarRespaldo(join(usb, 'otra-cosa.db'))).toThrow('dañado o incompleto')
    expect(listBackups()).toHaveLength(antes)
  })
})

describe('base dañada', () => {
  it('distingue sana, dañada, faltante e instalación nueva, y se recupera sin borrar la dañada', async () => {
    await prisma.cliente.create({ data: { nombre: 'Antes del daño' } })
    const { fileName } = await createBackup()
    expect(revisarBase()).toBe('lista')

    await prisma.$disconnect()
    for (const sufijo of ['-wal', '-shm']) rmSync(base + sufijo, { force: true })
    writeFileSync(base, 'dañado'.repeat(2000))
    expect(revisarBase()).toBe('danada')

    writeFileSync(join(rutas.getBackupsDir(), 'malo.db'), 'tampoco sirve')
    expect(() => reemplazarBaseDanada('malo.db')).toThrow('dañado o incompleto')
    expect(readFileSync(base, 'utf-8')).toContain('dañado')

    reemplazarBaseDanada(fileName)
    expect(revisarBase()).toBe('lista')
    expect(await prisma.cliente.count({ where: { nombre: 'Antes del daño' } })).toBe(1)
    expect(readdirSync(carpeta).filter((f) => f.startsWith('danada-'))).toHaveLength(1)

    await prisma.$disconnect()
    for (const sufijo of ['', '-wal', '-shm']) rmSync(base + sufijo, { force: true })
    expect(revisarBase()).toBe('falta')
    rmSync(rutas.getBackupsDir(), { recursive: true })
    expect(revisarBase()).toBe('lista')
  })
})
