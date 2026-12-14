import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { PrismaClient } from '@prisma/client'
import { borrarCarpeta, crearPrisma } from './base-temporal'
import { ensureDatabaseSchema } from '../src/main/database/migrate'
import { ClientesRepository } from '../src/main/modules/clientes/clientes.repository'
import { ClientesService } from '../src/main/modules/clientes/clientes.service'
import { iniciarSesionComo } from './sesion'
import { TODOS_LOS_PERMISOS } from '@shared/constants/permisos'

vi.mock('../src/main/database/paths', async () => (await import('./base-temporal')).rutas)
vi.mock('../src/main/shared/logger', async () => (await import('./base-temporal')).loggerMudo)

let prisma: PrismaClient
let clientes: ClientesService

beforeAll(async () => {
  ensureDatabaseSchema()
  prisma = crearPrisma()
  await iniciarSesionComo(prisma, TODOS_LOS_PERMISOS)
  clientes = new ClientesService(new ClientesRepository(prisma))
  for (const nombre of ['Zoila Vargas', 'Óscar Muñoz', 'Ana Gómez']) await clientes.create({ nombre })
  await clientes.create({ nombre: 'María Fernanda Ríos', telefono: '300 123 4567', direccion: 'Calle 1' })
})

afterAll(async () => {
  await prisma.$disconnect()
  borrarCarpeta()
})

const buscar = async (search?: string) => (await clientes.list({ search })).data.map((c) => c.nombre)

describe('clientes', () => {
  it('busca sin importar tildes, eñes, mayúsculas ni el orden de las palabras', async () => {
    expect(await buscar('maria')).toEqual(['María Fernanda Ríos'])
    expect(await buscar('RIOS maria')).toEqual(['María Fernanda Ríos'])
    expect(await buscar('munoz')).toEqual(['Óscar Muñoz'])
    expect(await buscar('3001234567')).toEqual(['María Fernanda Ríos'])
    expect(await buscar('123-45')).toEqual(['María Fernanda Ríos'])
    expect(await buscar('nadie')).toEqual([])
  })

  it('ordena en español: Óscar no queda después de la Z', async () => {
    expect(await buscar()).toEqual(['Ana Gómez', 'María Fernanda Ríos', 'Óscar Muñoz', 'Zoila Vargas'])
  })

  it('borra el teléfono o la dirección que se dejan vacíos y conserva lo que no llega', async () => {
    const [maria] = (await clientes.list({ search: 'maria' })).data

    const soloNombre = await clientes.update(maria.id, { nombre: 'María Ríos' })
    expect(soloNombre).toMatchObject({ telefono: '300 123 4567', direccion: 'Calle 1' })

    const vaciado = await clientes.update(maria.id, { nombre: 'María Ríos', telefono: '', direccion: '  ' })
    expect(vaciado).toMatchObject({ telefono: null, direccion: null })
  })

  it('borra al que no tiene ventas y separa a los inactivos, que se pueden reactivar', async () => {
    const temporal = await clientes.create({ nombre: 'Temporal' })
    expect(await clientes.remove(temporal.id)).toEqual({ desactivado: false })

    const [ana] = (await clientes.list({ search: 'ana' })).data
    await clientes.update(ana.id, { activo: false })
    expect((await clientes.list({ estado: 'activos' })).data.map((c) => c.nombre)).not.toContain('Ana Gómez')
    expect((await clientes.list({ estado: 'inactivos' })).data.map((c) => c.nombre)).toEqual(['Ana Gómez'])
    await expect(clientes.update(ana.id, { activo: true })).resolves.toMatchObject({ activo: true })
  })

  it('no deja activar ni desactivar a quien solo puede editar', async () => {
    const [zoila] = (await clientes.list({ search: 'zoila' })).data
    await iniciarSesionComo(prisma, ['clientes.editar'])
    await expect(clientes.update(zoila.id, { activo: false })).rejects.toThrow('No tienes permiso')
    await iniciarSesionComo(prisma, TODOS_LOS_PERMISOS)
  })
})
