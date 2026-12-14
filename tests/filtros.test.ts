import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { PrismaClient } from '@prisma/client'
import { borrarCarpeta, crearPrisma } from './base-temporal'
import { ensureDatabaseSchema } from '../src/main/database/migrate'
import { ComprasRepository } from '../src/main/modules/compras/compras.repository'
import { ReportesRepository } from '../src/main/modules/reportes/reportes.repository'
import { FacturasRepository } from '../src/main/modules/facturas/facturas.repository'
import { ProductosRepository } from '../src/main/modules/productos/productos.repository'
import { ProductosService } from '../src/main/modules/productos/productos.service'
import { VentasRepository } from '../src/main/modules/ventas/ventas.repository'
import { VentasService } from '../src/main/modules/ventas/ventas.service'
import { iniciarSesionComo } from './sesion'
import { TODOS_LOS_PERMISOS } from '@shared/constants/permisos'

vi.mock('../src/main/database/paths', async () => (await import('./base-temporal')).rutas)
vi.mock('../src/main/shared/logger', async () => (await import('./base-temporal')).loggerMudo)

let prisma: PrismaClient

beforeAll(async () => {
  ensureDatabaseSchema()
  prisma = crearPrisma()
  await iniciarSesionComo(prisma, TODOS_LOS_PERMISOS)

  for (const proveedorNombre of ['Lácteos del Valle', 'Cafés de la Montaña']) {
    await prisma.facturaCompra.create({ data: { proveedorNombre, total: 1000 } })
  }
  const productos = new ProductosService(new ProductosRepository(prisma))
  const ventas = new VentasService(new VentasRepository(prisma))
  for (const [codigo, nombre] of [['CAF', 'Café molido'], ['PAN', 'Pan de maíz']]) {
    const p = await productos.create({ codigo, nombre, precioCompra: 1, precioVenta: 500, stock: 5, stockMinimo: 1 })
    await ventas.create({
      items: [{ productoId: p.id, cantidad: 1, precioUnitario: 500, descuento: 0 }],
      metodoPago: 'EFECTIVO'
    })
  }
})

afterAll(async () => {
  await prisma.$disconnect()
  borrarCarpeta()
})

describe('filtros sin tildes', () => {
  it('encuentra compras y su reporte por proveedor', async () => {
    const compras = await new ComprasRepository(prisma).findMany({ proveedorNombre: 'lacteos' })
    expect(compras.data.map((c) => c.proveedorNombre)).toEqual(['Lácteos del Valle'])
    expect(compras.total).toBe(1)

    const reporte = await new ReportesRepository(prisma).findFacturasCompra({ agrupacion: 'dia', proveedorNombre: 'MONTANA cafes' })
    expect(reporte.map((c) => c.proveedorNombre)).toEqual(['Cafés de la Montaña'])
  })

  it('encuentra facturas por el nombre del producto', async () => {
    const facturas = new FacturasRepository(prisma)
    const halladas = await facturas.findMany({ productoNombre: 'maiz' })
    expect(halladas.total).toBe(1)
    expect(halladas.data[0].detalle[0].productoNombre).toBe('Pan de maíz')
    expect((await facturas.findMany({ productoNombre: 'arroz' })).total).toBe(0)
  })
})
