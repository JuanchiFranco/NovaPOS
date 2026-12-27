import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PrismaClient } from '@prisma/client'
import type { VentaCreateInput } from '@shared/types/requests'
import { TODOS_LOS_PERMISOS } from '@shared/constants/permisos'
import { borrarCarpeta, crearPrisma } from './base-temporal'
import { iniciarSesionComo } from './sesion'
import { ensureDatabaseSchema } from '../src/main/database/migrate'
import { VentasRepository } from '../src/main/modules/ventas/ventas.repository'
import { VentasService } from '../src/main/modules/ventas/ventas.service'

vi.mock('../src/main/database/paths', async () => (await import('./base-temporal')).rutas)
vi.mock('../src/main/shared/logger', async () => (await import('./base-temporal')).loggerMudo)

let prisma: PrismaClient
let ventas: VentasService
let productoId: number

beforeAll(async () => {
  ensureDatabaseSchema()
  prisma = crearPrisma()
  await iniciarSesionComo(prisma, TODOS_LOS_PERMISOS)
  ventas = new VentasService(new VentasRepository(prisma))
  productoId = (await prisma.producto.create({ data: { codigo: 'P1', nombre: 'P1', precioVenta: 1000, stock: 10 } })).id
})

beforeEach(async () => {
  await prisma.producto.update({ where: { id: productoId }, data: { stock: 10 } })
})

afterAll(async () => {
  await prisma.$disconnect()
  borrarCarpeta()
})

const venta = (claveVenta?: string, cantidad = 1): VentaCreateInput => ({
  claveVenta,
  items: [{ productoId, cantidad, precioUnitario: 1000, descuento: 0 }],
  descuentoGlobal: 0,
  metodoPago: 'EFECTIVO'
})
const stock = async (): Promise<number> => (await prisma.producto.findUnique({ where: { id: productoId } }))!.stock

describe('registro de ventas', () => {
  it('descuenta el inventario y anular lo devuelve', async () => {
    const { id } = await ventas.create(venta(undefined, 3))
    expect(await stock()).toBe(7)
    expect((await ventas.anular(id)).estado).toBe('ANULADA')
    expect(await stock()).toBe(10)
  })

  it('el mismo carrito enviado dos veces se registra una sola vez', async () => {
    const antes = await prisma.venta.count()
    const [a, b] = await Promise.all([ventas.create(venta('doble')), ventas.create(venta('doble'))])
    const c = await ventas.create(venta('doble'))

    expect([b.id, c.id]).toEqual([a.id, a.id])
    expect(await prisma.venta.count()).toBe(antes + 1)
    expect(await stock()).toBe(9)
  })

  it('dos carritos iguales pero distintos son dos ventas', async () => {
    const a = await ventas.create(venta('uno'))
    const b = await ventas.create(venta('dos'))
    expect(b.id).not.toBe(a.id)
    expect(await stock()).toBe(8)
  })

  it('una venta rechazada se puede volver a intentar', async () => {
    await expect(ventas.create(venta('reintento', 11))).rejects.toThrow('Stock insuficiente')
    expect((await ventas.create(venta('reintento', 2))).total).toBe(2000)
  })
})
