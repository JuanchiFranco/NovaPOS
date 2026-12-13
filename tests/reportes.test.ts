import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PrismaClient } from '@prisma/client'
import { borrarCarpeta, crearPrisma } from './base-temporal'
import { ensureDatabaseSchema } from '../src/main/database/migrate'
import { VentasRepository } from '../src/main/modules/ventas/ventas.repository'
import { VentasService } from '../src/main/modules/ventas/ventas.service'
import { FacturasRepository } from '../src/main/modules/facturas/facturas.repository'
import { AuditoriaRepository } from '../src/main/modules/auditoria/auditoria.repository'
import { ReportesRepository } from '../src/main/modules/reportes/reportes.repository'
import { ReportesService } from '../src/main/modules/reportes/reportes.service'
import { DashboardRepository } from '../src/main/modules/dashboard/dashboard.repository'
import { claveDiaLocal } from '@shared/fechas'
import { iniciarSesionComo } from './sesion'
import { TODOS_LOS_PERMISOS } from '@shared/constants/permisos'

vi.mock('../src/main/database/paths', async () => (await import('./base-temporal')).rutas)
vi.mock('../src/main/shared/logger', async () => (await import('./base-temporal')).loggerMudo)

let prisma: PrismaClient
let ventas: VentasService
let reportes: ReportesService
let cafe: number
let pan: number

beforeAll(async () => {
  ensureDatabaseSchema()
  prisma = crearPrisma()
  await iniciarSesionComo(prisma, TODOS_LOS_PERMISOS)
  ventas = new VentasService(new VentasRepository(prisma))
  reportes = new ReportesService(new ReportesRepository(prisma))
})

afterAll(async () => {
  await prisma.$disconnect()
  borrarCarpeta()
})

beforeEach(async () => {
  for (const tabla of ['auditoria', 'movimientos_inventario', 'detalle_factura', 'facturas', 'detalle_venta', 'ventas', 'productos']) {
    await prisma.$executeRawUnsafe(`DELETE FROM ${tabla}`)
  }
  const crear = (codigo: string, precioVenta: number) =>
    prisma.producto.create({ data: { codigo, nombre: codigo, precioVenta, stock: 100 } })
  cafe = (await crear('CAFE', 3000)).id
  pan = (await crear('PAN', 1000)).id
})

/** Vende 1 café (3000) y 1 pan (1000, con 200 de descuento de línea) y fija la fecha de la venta. */
async function vender(fecha: Date, descuentoGlobal = 0) {
  const venta = await ventas.create({
    items: [
      { productoId: cafe, cantidad: 1, precioUnitario: 3000, descuento: 0 },
      { productoId: pan, cantidad: 1, precioUnitario: 1000, descuento: 200 }
    ],
    descuentoGlobal,
    metodoPago: 'EFECTIVO'
  })
  await prisma.venta.update({ where: { id: venta.id }, data: { createdAt: fecha } })
  await prisma.factura.update({ where: { ventaId: venta.id }, data: { fechaEmision: fecha } })
  return venta
}

describe('reporte de ventas', () => {
  const noche = new Date(2026, 2, 15, 20, 0)

  it('descuenta el descuento global, igual que la venta', async () => {
    const venta = await vender(noche, 380)
    const reporte = await reportes.reporteVentas({ agrupacion: 'dia' })

    expect(venta.total).toBe(3420)
    expect(reporte.totales).toMatchObject({ subtotal: 4000, descuento: 580, total: 3420 })
    expect(reporte.filas[0]).toMatchObject({ subtotal: 4000, descuento: 580, total: 3420 })
  })

  it('reparte el descuento global en proporción, también al filtrar por producto', async () => {
    await vender(noche, 380)
    const porProducto = await reportes.reporteVentas({ agrupacion: 'producto' })
    const soloPan = await reportes.reporteVentas({ agrupacion: 'producto', productoId: pan })

    expect(porProducto.filas.map((f) => [f.etiqueta, f.total])).toEqual([
      ['CAFE', 2700],
      ['PAN', 720]
    ])
    expect(soloPan.totales.total).toBe(720)
  })

  it('"desde" y "hasta" el mismo día incluyen una venta de la noche', async () => {
    await vender(noche)
    await vender(new Date(2026, 2, 14, 20, 0))
    const filtro = { desde: '2026-03-15', hasta: '2026-03-15' }

    const reporte = await reportes.reporteVentas({ agrupacion: 'dia', ...filtro })
    expect(reporte.totales.cantidadVentas).toBe(1)
    expect(reporte.filas.map((f) => f.clave)).toEqual(['2026-03-15'])
    expect((await new FacturasRepository(prisma).findMany(filtro)).total).toBe(1)
    expect((await new VentasRepository(prisma).findMany(filtro)).total).toBe(1)
  })

  it('el filtro de auditoría usa el mismo día local', async () => {
    await prisma.auditoria.create({ data: { entidad: 'venta', entidadId: 1, accion: 'CREATE', createdAt: noche } })
    const resultado = await new AuditoriaRepository(prisma).findMany({ desde: '2026-03-15', hasta: '2026-03-15' })
    expect(resultado.total).toBe(1)
  })
})

describe('dashboard', () => {
  it('"más vendidos" no cuenta las ventas anuladas', async () => {
    await vender(new Date())
    const anulada = await vender(new Date())
    await ventas.anular(anulada.id)

    const top = await new DashboardRepository(prisma).productosMasVendidos(5)
    expect(top.map((p) => p.cantidad)).toEqual([1, 1])
  })

  it('agrupa las ventas por día local', async () => {
    const ayerNoche = new Date()
    ayerNoche.setDate(ayerNoche.getDate() - 1)
    ayerNoche.setHours(20, 0, 0, 0)
    await vender(ayerNoche)
    await vender(ayerNoche)

    const porDia = await new DashboardRepository(prisma).ventasPorDia(14)
    expect(porDia.filter((d) => d.total > 0)).toEqual([{ fecha: claveDiaLocal(ayerNoche), total: 7600 }])
  })

  it('la gráfica incluye todos los días del periodo, también los que no tuvieron ventas', async () => {
    const haceDias = (dias: number): Date => {
      const fecha = new Date()
      fecha.setDate(fecha.getDate() - dias)
      fecha.setHours(10, 0, 0, 0)
      return fecha
    }
    await vender(haceDias(13))
    await vender(haceDias(14)) // fuera del periodo

    const porDia = await new DashboardRepository(prisma).ventasPorDia(14)
    expect(porDia).toHaveLength(14)
    expect(porDia[0]).toEqual({ fecha: claveDiaLocal(haceDias(13)), total: 3800 })
    expect(porDia[13]).toEqual({ fecha: claveDiaLocal(haceDias(0)), total: 0 })
  })
})
