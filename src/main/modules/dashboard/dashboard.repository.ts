import type { PrismaClient } from '@prisma/client'
import { claveDiaLocal } from '@shared/fechas'

function startOfDay(date: Date): Date {
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  return d
}

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1)
}

export class DashboardRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async ventasEntreFechas(desde: Date, hasta: Date) {
    return this.prisma.venta.aggregate({
      where: { createdAt: { gte: desde, lte: hasta }, estado: 'COMPLETADA' },
      _sum: { total: true },
      _count: { id: true }
    })
  }

  ventasHoy() {
    const hoy = startOfDay(new Date())
    const finHoy = new Date(hoy.getTime() + 24 * 60 * 60 * 1000 - 1)
    return this.ventasEntreFechas(hoy, finHoy)
  }

  ventasMes() {
    const inicioMes = startOfMonth(new Date())
    return this.ventasEntreFechas(inicioMes, new Date())
  }

  async totalFacturado() {
    const result = await this.prisma.factura.aggregate({
      where: { estado: 'EMITIDA' },
      _sum: { total: true }
    })
    return result._sum.total ?? 0
  }

  async productosMasVendidos(limit: number) {
    const grouped = await this.prisma.detalleVenta.groupBy({
      by: ['productoId'],
      where: { venta: { estado: 'COMPLETADA' } },
      _sum: { cantidad: true },
      orderBy: { _sum: { cantidad: 'desc' } },
      take: limit
    })
    const productos = await this.prisma.producto.findMany({
      where: { id: { in: grouped.map((g) => g.productoId) } }
    })
    const nombreMap = new Map(productos.map((p) => [p.id, p.nombre]))
    return grouped.map((g) => ({
      productoId: g.productoId,
      nombre: nombreMap.get(g.productoId) ?? 'Producto eliminado',
      cantidad: g._sum.cantidad ?? 0
    }))
  }

  ultimasVentas(limit: number) {
    return this.prisma.venta.findMany({
      include: { cliente: true, detalle: { include: { producto: true } }, factura: true },
      orderBy: { createdAt: 'desc' },
      take: limit
    })
  }

  productosBajoStock() {
    return this.prisma.$queryRaw<
      { id: number }[]
    >`SELECT id FROM productos WHERE activo = 1 AND stock <= stockMinimo`
  }

  async productosBajoStockDetalle(ids: number[]) {
    return this.prisma.producto.findMany({ where: { id: { in: ids } }, include: { categoria: true } })
  }

  async comprasMes() {
    const inicioMes = startOfMonth(new Date())
    const result = await this.prisma.facturaCompra.aggregate({
      where: { fecha: { gte: inicioMes, lte: new Date() } },
      _sum: { total: true },
      _count: { id: true }
    })
    return { total: result._sum.total ?? 0, cantidad: result._count.id }
  }

  ultimasCompras(limit: number) {
    return this.prisma.facturaCompra.findMany({
      include: { detalle: true },
      orderBy: [{ fecha: 'desc' }, { id: 'desc' }],
      take: limit
    })
  }

  async ventasPorDia(dias: number): Promise<{ fecha: string; total: number }[]> {
    const hoy = new Date()
    const haceDias = (atras: number): Date => new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - atras)
    const ventas = await this.prisma.venta.findMany({
      where: { createdAt: { gte: haceDias(dias - 1) }, estado: 'COMPLETADA' },
      select: { createdAt: true, total: true }
    })
    // Todos los días del periodo, incluido hoy: un día sin ventas debe verse en cero, no desaparecer.
    const porDia = new Map<string, number>()
    for (let atras = dias - 1; atras >= 0; atras--) porDia.set(claveDiaLocal(haceDias(atras)), 0)
    // Se agrupa aquí y no en SQL para usar la misma hora local que el resto de la app.
    for (const venta of ventas) {
      const fecha = claveDiaLocal(venta.createdAt)
      const acumulado = porDia.get(fecha)
      if (acumulado !== undefined) porDia.set(fecha, acumulado + venta.total)
    }
    return Array.from(porDia, ([fecha, total]) => ({ fecha, total }))
  }
}
