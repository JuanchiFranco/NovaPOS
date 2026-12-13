import type { Prisma, PrismaClient } from '@prisma/client'
import type { ReporteComprasParams, ReporteVentasParams } from '@shared/types/requests'
import { rangoFechas } from '@shared/fechas'

const detalleVentaInclude = {
  // Se necesitan todas las líneas de la venta (no solo las filtradas) para repartir el descuento global.
  venta: { include: { cliente: true, detalle: { select: { subtotal: true } } } },
  producto: { include: { categoria: true } }
} satisfies Prisma.DetalleVentaInclude

export type DetalleVentaConRelaciones = Prisma.DetalleVentaGetPayload<{ include: typeof detalleVentaInclude }>

export class ReportesRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findDetalleVentas(params: ReporteVentasParams): Promise<DetalleVentaConRelaciones[]> {
    const ventaWhere: Prisma.VentaWhereInput = {
      estado: 'COMPLETADA',
      ...(params.clienteId ? { clienteId: params.clienteId } : {}),
      ...(params.metodoPago ? { metodoPago: params.metodoPago } : {}),
      ...(params.desde || params.hasta ? { createdAt: rangoFechas(params.desde, params.hasta) } : {})
    }

    return this.prisma.detalleVenta.findMany({
      where: {
        venta: ventaWhere,
        ...(params.productoId ? { productoId: params.productoId } : {}),
        ...(params.categoriaId ? { producto: { categoriaId: params.categoriaId } } : {})
      },
      include: detalleVentaInclude,
      orderBy: { venta: { createdAt: 'asc' } }
    })
  }

  findFacturasCompra(params: ReporteComprasParams) {
    return this.prisma.facturaCompra.findMany({
      where: {
        ...(params.proveedorNombre ? { proveedorNombre: { contains: params.proveedorNombre } } : {}),
        ...(params.desde || params.hasta ? { fecha: rangoFechas(params.desde, params.hasta) } : {})
      },
      orderBy: { fecha: 'asc' }
    })
  }
}
