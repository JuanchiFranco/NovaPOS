import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { PrismaClient } from '@prisma/client'
import type { ApiResult } from '@shared/types/dto'
import type { VentaCreateInput } from '@shared/types/requests'
import { PERMISOS_VENDEDOR, normalizarPermisos } from '@shared/constants/permisos'
import { IPC } from '@shared/constants/ipc-channels'
import { borrarCarpeta, crearPrisma } from './base-temporal'
import { iniciarSesionComo } from './sesion'
import { ensureDatabaseSchema } from '../src/main/database/migrate'
import { VentasRepository } from '../src/main/modules/ventas/ventas.repository'
import { VentasService } from '../src/main/modules/ventas/ventas.service'
import { ProductosRepository } from '../src/main/modules/productos/productos.repository'
import { ProductosService } from '../src/main/modules/productos/productos.service'
import { registerProductosIpc } from '../src/main/modules/productos/productos.ipc'

const canales = vi.hoisted(() => new Map<string, (...args: unknown[]) => Promise<unknown>>())

vi.mock('electron', () => ({
  ipcMain: { handle: (canal: string, fn: (...args: unknown[]) => Promise<unknown>) => canales.set(canal, fn) }
}))
vi.mock('../src/main/database/paths', async () => (await import('./base-temporal')).rutas)
vi.mock('../src/main/shared/logger', async () => (await import('./base-temporal')).loggerMudo)

let prisma: PrismaClient
let ventas: VentasService
let productoId: number

beforeAll(async () => {
  ensureDatabaseSchema()
  prisma = crearPrisma()
  ventas = new VentasService(new VentasRepository(prisma))
  registerProductosIpc(new ProductosService(new ProductosRepository(prisma)))
  productoId = (await prisma.producto.create({ data: { codigo: 'P1', nombre: 'P1', precioVenta: 1000, stock: 100 } })).id
})

afterAll(async () => {
  await prisma.$disconnect()
  borrarCarpeta()
})

const venta = (descuentoLinea: number, descuentoGlobal: number): VentaCreateInput => ({
  items: [{ productoId, cantidad: 1, precioUnitario: 1000, descuento: descuentoLinea }],
  descuentoGlobal,
  metodoPago: 'EFECTIVO'
})

const crearProducto = (codigo: string) =>
  canales.get(IPC.productos.create)!(null, { codigo, nombre: 'Nuevo', precioCompra: 0, precioVenta: 1, stock: 1, stockMinimo: 0 }) as Promise<
    ApiResult<unknown>
  >

describe('rol Vendedor', () => {
  beforeAll(() => iniciarSesionComo(prisma, PERMISOS_VENDEDOR))

  it('vende sin descuento', async () => {
    expect((await ventas.create(venta(0, 0))).total).toBe(1000)
  })

  it('no puede aplicar descuentos, ni por línea ni globales, y no se guarda nada', async () => {
    const antes = await prisma.venta.count()

    await expect(ventas.create(venta(1000, 0))).rejects.toThrow('permiso para aplicar descuentos')
    await expect(ventas.create(venta(0, 1))).rejects.toThrow('permiso para aplicar descuentos')
    expect(await prisma.venta.count()).toBe(antes)
  })

  it('no puede crear productos', async () => {
    const resultado = await crearProducto('BARATO')

    expect(resultado.ok).toBe(false)
    expect(await prisma.producto.count({ where: { codigo: 'BARATO' } })).toBe(0)
  })
})

describe('con los permisos concedidos', () => {
  it('"Aplicar descuentos" incluye poder vender y permite descontar', async () => {
    const permisos = normalizarPermisos(['ventas.descuento'])
    expect(permisos).toContain('ventas.crear')

    await iniciarSesionComo(prisma, permisos)
    expect((await ventas.create(venta(100, 50))).total).toBe(850)
  })

  it('el permiso de precios permite crear productos', async () => {
    await iniciarSesionComo(prisma, normalizarPermisos(['productos.precios']))

    expect((await crearProducto('NUEVO')).ok).toBe(true)
  })
})
