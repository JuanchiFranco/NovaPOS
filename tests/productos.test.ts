import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { PrismaClient } from '@prisma/client'
import { borrarCarpeta, crearPrisma } from './base-temporal'
import { ensureDatabaseSchema } from '../src/main/database/migrate'
import { ProductosRepository } from '../src/main/modules/productos/productos.repository'
import { ProductosService } from '../src/main/modules/productos/productos.service'
import { iniciarSesionComo } from './sesion'
import { TODOS_LOS_PERMISOS } from '@shared/constants/permisos'

vi.mock('../src/main/database/paths', async () => (await import('./base-temporal')).rutas)
vi.mock('../src/main/shared/logger', async () => (await import('./base-temporal')).loggerMudo)

let prisma: PrismaClient
let productos: ProductosService

beforeAll(async () => {
  ensureDatabaseSchema()
  prisma = crearPrisma()
  await iniciarSesionComo(prisma, TODOS_LOS_PERMISOS)
  productos = new ProductosService(new ProductosRepository(prisma))
})

afterAll(async () => {
  await prisma.$disconnect()
  borrarCarpeta()
})

const nuevo = (codigo: string, extra: Record<string, unknown> = {}) =>
  productos.create({
    codigo,
    nombre: `Producto ${codigo}`,
    precioCompra: 100,
    precioVenta: 500,
    precioMayorista: 400,
    stock: 8,
    stockMinimo: 2,
    ...extra
  })

describe('productos', () => {
  it('desactiva en vez de borrar el que tiene movimientos de inventario, y permite reactivarlo', async () => {
    const p = await nuevo('MOV')
    await prisma.movimientoInventario.create({
      data: { productoId: p.id, tipo: 'ENTRADA', cantidad: 1, stockAnterior: 8, stockNuevo: 9 }
    })

    expect(await productos.remove(p.id)).toEqual({ desactivado: true })

    const activos = await productos.list({ estado: 'activos', pageSize: 100 })
    const inactivos = await productos.list({ estado: 'inactivos', pageSize: 100 })
    expect(activos.data.map((x) => x.codigo)).not.toContain('MOV')
    expect(inactivos.data.map((x) => x.codigo)).toContain('MOV')

    const otraVez = await productos.update(p.id, { activo: true })
    expect(otraVez).toMatchObject({ activo: true, precioVenta: 500, precioMayorista: 400, stock: 8 })
  })

  it('borra el que no tiene historial', async () => {
    const p = await nuevo('SOLO')
    expect(await productos.remove(p.id)).toEqual({ desactivado: false })
    expect(await prisma.producto.findUnique({ where: { id: p.id } })).toBeNull()
  })

  it('explica que el código ya está en uso y avisa si es de un inactivo', async () => {
    const p = await nuevo('REP')
    await expect(nuevo('REP')).rejects.toThrow('Ya existe un producto con el código REP: "Producto REP".')

    await productos.update(p.id, { activo: false })
    await expect(nuevo('REP')).rejects.toThrow('Está inactivo')
    await expect(productos.update(p.id, { codigo: 'REP' })).resolves.toMatchObject({ codigo: 'REP' })
  })

  it('usa la categoría escrita aunque venga otra elegida, sin duplicarla por mayúsculas', async () => {
    const p = await nuevo('CAT', { categoriaNombre: 'Abarrotes' })
    const cambiado = await productos.update(p.id, { categoriaId: p.categoriaId, categoriaNombre: 'Bebidas' })
    expect(cambiado.categoriaNombre).toBe('Bebidas')

    await nuevo('CAT2', { categoriaNombre: 'bebidas' })
    expect((await productos.categorias()).map((c) => c.nombre)).toEqual(['Abarrotes', 'Bebidas'])
  })

  it('busca sin tildes ni orden fijo, y pone primero el código escrito completo', async () => {
    await nuevo('XQ1', { nombre: 'Café molido de Nariño' })
    await nuevo('ZZ-XQ', { nombre: 'Azúcar morena' })
    await nuevo('XQ', { nombre: 'Zanahoria' })

    const buscar = async (search: string) => (await productos.list({ search })).data.map((p) => p.nombre)
    expect(await buscar('cafe narino')).toEqual(['Café molido de Nariño'])
    expect(await buscar('NARIÑO café')).toEqual(['Café molido de Nariño'])
    expect(await buscar('xq')).toEqual(['Zanahoria', 'Azúcar morena', 'Café molido de Nariño'])

    const segunda = await productos.list({ search: 'xq', page: 2, pageSize: 2 })
    expect(segunda).toMatchObject({ total: 3, data: [{ codigo: 'XQ1' }] })
  })

  it('borra la descripción que se deja vacía y conserva la que no llega', async () => {
    const p = await nuevo('DESC', { descripcion: 'Con nota' })
    expect((await productos.update(p.id, { nombre: 'Otro nombre' })).descripcion).toBe('Con nota')
    expect((await productos.update(p.id, { descripcion: '' })).descripcion).toBeNull()
  })

  it('acepta los valores tal como salen del formulario, como texto', async () => {
    const comoTexto = { precioCompra: '100', precioVenta: '900', precioMayorista: '', stock: '8', stockMinimo: '2' }
    const p = await nuevo('TXT')
    const cambiado = await productos.update(p.id, comoTexto as unknown as Parameters<typeof productos.update>[1])
    expect(cambiado).toMatchObject({ precioVenta: 900, precioMayorista: null, stock: 8 })
  })

  it('no deja activar ni desactivar a quien solo puede editar', async () => {
    const p = await nuevo('PERM')
    await iniciarSesionComo(prisma, ['productos.editar'])
    await expect(productos.update(p.id, { activo: false })).rejects.toThrow('No tienes permiso')
    await iniciarSesionComo(prisma, TODOS_LOS_PERMISOS)
  })
})
