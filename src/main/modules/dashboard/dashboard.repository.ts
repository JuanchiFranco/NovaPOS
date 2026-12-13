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
      orderBy: { fecha: 'desc' },
      take: limit
    })
  }

  async ventasPorDia(dias: number): Promise<{ fecha: string; total: number }[]> {
    const desde = startOfDay(new Date(Date.now() - dias * 24 * 60 * 60 * 1000))
    const ventas = await this.prisma.venta.findMany({
      where: { createdAt: { gte: desde }, estado: 'COMPLETADA' },
      select: { createdAt: true, total: true },
      orderBy: { createdAt: 'asc' }
    })
    // Se agrupa aquí y no en SQL para usar la misma hora local que el resto de la app.
    const porDia = new Map<string, number>()
    for (const venta of ventas) {
      const fecha = claveDiaLocal(venta.createdAt)
      porDia.set(fecha, (porDia.get(fecha) ?? 0) + venta.total)
    }
    return Array.from(porDia, ([fecha, total]) => ({ fecha, total }))
  }
}
