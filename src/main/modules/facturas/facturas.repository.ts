import type { Prisma, PrismaClient } from '@prisma/client'
import { rangoFechas } from '@shared/fechas'
import type { FacturaListParams } from '@shared/types/requests'
import { productosFacturadosQueCoinciden } from '../../shared/filtros'

const facturaInclude = {
  cliente: true,
  detalle: true
} satisfies Prisma.FacturaInclude

export type FacturaConDetalle = Prisma.FacturaGetPayload<{ include: typeof facturaInclude }>

export class FacturasRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findMany(params: FacturaListParams) {
    const page = params.page ?? 1
    const pageSize = params.pageSize ?? 20
    const productos = params.productoNombre
      ? await productosFacturadosQueCoinciden(this.prisma, params.productoNombre)
      : null
    const where: Prisma.FacturaWhereInput = {
      ...(params.clienteId ? { clienteId: params.clienteId } : {}),
      ...(params.numero ? { numero: { contains: params.numero } } : {}),
      ...(params.metodoPago ? { metodoPago: params.metodoPago } : {}),
      ...(productos ? { detalle: { some: { productoNombre: { in: productos } } } } : {}),
      ...(params.desde || params.hasta ? { fechaEmision: rangoFechas(params.desde, params.hasta) } : {})
    }

    const [data, total] = await this.prisma.$transaction([
      this.prisma.factura.findMany({
        where,
        include: facturaInclude,
        orderBy: { fechaEmision: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      this.prisma.factura.count({ where })
    ])

    return { data, total, page, pageSize }
  }

  findById(id: number) {
    return this.prisma.factura.findUnique({ where: { id }, include: facturaInclude })
  }

  findByVentaId(ventaId: number) {
    return this.prisma.factura.findUnique({ where: { ventaId }, include: facturaInclude })
  }
}
