import type { Prisma, PrismaClient } from '@prisma/client'
import { parseFecha, rangoFechas } from '@shared/fechas'
import type { FacturaCompraListParams } from '@shared/types/requests'
import { registrarAuditoria } from '../auditoria/audit-logger'
import { proveedoresQueCoinciden } from '../../shared/filtros'

const facturaCompraInclude = {
  detalle: true
} satisfies Prisma.FacturaCompraInclude

export type FacturaCompraConDetalle = Prisma.FacturaCompraGetPayload<{ include: typeof facturaCompraInclude }>

export interface CreateFacturaCompraInput {
  proveedorNombre: string
  numeroFactura?: string
  fecha?: string
  metodoPago?: string
  notas?: string
  total: number
  items: { descripcion: string; cantidad: number; valorUnitario: number; subtotal: number }[]
}

export class ComprasRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findMany(params: FacturaCompraListParams) {
    const page = params.page ?? 1
    const pageSize = params.pageSize ?? 20
    const proveedores = params.proveedorNombre
      ? await proveedoresQueCoinciden(this.prisma, params.proveedorNombre)
      : null
    const where: Prisma.FacturaCompraWhereInput = {
      ...(proveedores ? { proveedorNombre: { in: proveedores } } : {}),
      ...(params.desde || params.hasta ? { fecha: rangoFechas(params.desde, params.hasta) } : {})
    }

    const [data, total] = await this.prisma.$transaction([
      this.prisma.facturaCompra.findMany({
        where,
        include: facturaCompraInclude,
        // Las compras del mismo día tienen la misma fecha: la última registrada va primero.
        orderBy: [{ fecha: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      this.prisma.facturaCompra.count({ where })
    ])

    return { data, total, page, pageSize }
  }

  findById(id: number) {
    return this.prisma.facturaCompra.findUnique({ where: { id }, include: facturaCompraInclude })
  }

  async create(input: CreateFacturaCompraInput) {
    const compra = await this.prisma.facturaCompra.create({
      data: {
        proveedorNombre: input.proveedorNombre,
        numeroFactura: input.numeroFactura,
        fecha: input.fecha ? parseFecha(input.fecha) : undefined,
        metodoPago: input.metodoPago,
        total: input.total,
        notas: input.notas,
        detalle: { create: input.items }
      },
      include: facturaCompraInclude
    })
    await registrarAuditoria(this.prisma, 'compra', compra.id, 'CREATE', {
      proveedorNombre: compra.proveedorNombre,
      total: compra.total
    })
    return compra
  }

  async remove(id: number): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.detalleCompra.deleteMany({ where: { facturaCompraId: id } }),
      this.prisma.facturaCompra.delete({ where: { id } })
    ])
    await registrarAuditoria(this.prisma, 'compra', id, 'DELETE')
  }
}
