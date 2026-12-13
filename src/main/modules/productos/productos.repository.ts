import type { Prisma, PrismaClient } from '@prisma/client'
import type { ProductoCreateInput, ProductoListParams, ProductoUpdateInput } from '@shared/types/requests'
import { registrarAuditoria } from '../auditoria/audit-logger'

export class ProductosRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findMany(params: ProductoListParams) {
    const page = params.page ?? 1
    const pageSize = params.pageSize ?? 20

    let bajoStockIds: number[] | null = null
    if (params.soloBajoStock) {
      const rows = await this.findLowStock()
      bajoStockIds = rows.map((r) => r.id)
    }

    const where: Prisma.ProductoWhereInput = {
      ...(params.search
        ? { OR: [{ nombre: { contains: params.search } }, { codigo: { contains: params.search } }] }
        : {}),
      ...(params.categoriaId ? { categoriaId: params.categoriaId } : {}),
      ...(params.estado ? { activo: params.estado === 'activos' } : {}),
      ...(bajoStockIds ? { id: { in: bajoStockIds } } : {})
    }

    const [data, total] = await this.prisma.$transaction([
      this.prisma.producto.findMany({
        where,
        include: { categoria: true },
        orderBy: { nombre: 'asc' },
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      this.prisma.producto.count({ where })
    ])

    return { data, total, page, pageSize }
  }

  /** Bajo stock requiere comparar dos columnas; se resuelve con SQL crudo por límite de Prisma en SQLite. */
  async findLowStock() {
    return this.prisma.$queryRaw<
      { id: number }[]
    >`SELECT id FROM productos WHERE activo = 1 AND stock <= stockMinimo`
  }

  findById(id: number) {
    return this.prisma.producto.findUnique({ where: { id }, include: { categoria: true } })
  }

  findByCodigo(codigo: string) {
    return this.prisma.producto.findUnique({ where: { codigo } })
  }

  findByIds(ids: number[]) {
    return this.prisma.producto.findMany({ where: { id: { in: ids } } })
  }

  async listCategorias() {
    return this.prisma.categoria.findMany({ orderBy: { nombre: 'asc' } })
  }

  private async resolveCategoriaId(categoriaId?: number | null, categoriaNombre?: string): Promise<number | null> {
    // Una categoría escrita a mano manda sobre la de la lista, que al editar siempre trae la anterior.
    const nombre = categoriaNombre?.trim()
    if (!nombre) return categoriaId ?? null

    const igual = (otro: string): boolean => otro.toLocaleLowerCase('es') === nombre.toLocaleLowerCase('es')
    const existente = (await this.listCategorias()).find((c) => igual(c.nombre))
    return existente?.id ?? (await this.prisma.categoria.create({ data: { nombre } })).id
  }

  async create(input: ProductoCreateInput) {
    const categoriaId = await this.resolveCategoriaId(input.categoriaId, input.categoriaNombre)
    const producto = await this.prisma.producto.create({
      data: {
        codigo: input.codigo,
        nombre: input.nombre,
        categoriaId,
        precioCompra: input.precioCompra,
        precioVenta: input.precioVenta,
        precioMayorista: input.precioMayorista,
        stock: input.stock,
        stockMinimo: input.stockMinimo,
        descripcion: input.descripcion
      },
      include: { categoria: true }
    })
    await registrarAuditoria(this.prisma, 'producto', producto.id, 'CREATE', {
      codigo: producto.codigo,
      nombre: producto.nombre,
      precioCompra: producto.precioCompra,
      precioVenta: producto.precioVenta,
      precioMayorista: producto.precioMayorista,
      stock: producto.stock
    })
    return producto
  }

  async update(id: number, input: ProductoUpdateInput) {
    const categoriaId =
      input.categoriaId !== undefined || input.categoriaNombre !== undefined
        ? await this.resolveCategoriaId(input.categoriaId, input.categoriaNombre)
        : undefined

    const antes = await this.prisma.producto.findUnique({ where: { id } })

    const producto = await this.prisma.producto.update({
      where: { id },
      data: {
        codigo: input.codigo,
        nombre: input.nombre,
        categoriaId,
        precioCompra: input.precioCompra,
        precioVenta: input.precioVenta,
        precioMayorista: input.precioMayorista,
        stock: input.stock,
        stockMinimo: input.stockMinimo,
        descripcion: input.descripcion,
        activo: input.activo
      },
      include: { categoria: true }
    })
    // Se registra el valor anterior y el nuevo de cada campo sensible que cambió (precios, stock, estado).
    const campos = ['codigo', 'nombre', 'precioCompra', 'precioVenta', 'precioMayorista', 'stock', 'stockMinimo', 'activo'] as const
    const cambios: Record<string, { antes: unknown; despues: unknown }> = {}
    if (antes) {
      for (const campo of campos) {
        if (antes[campo] !== producto[campo]) cambios[campo] = { antes: antes[campo], despues: producto[campo] }
      }
    }
    await registrarAuditoria(this.prisma, 'producto', producto.id, 'UPDATE', { nombre: producto.nombre, cambios })
    return producto
  }

  /** Un producto con ventas o movimientos de inventario no se puede borrar sin perder historial: se desactiva. */
  async remove(id: number): Promise<{ desactivado: boolean }> {
    const [ventas, movimientos] = await Promise.all([
      this.prisma.detalleVenta.count({ where: { productoId: id } }),
      this.prisma.movimientoInventario.count({ where: { productoId: id } })
    ])
    if (ventas + movimientos > 0) {
      await this.prisma.producto.update({ where: { id }, data: { activo: false } })
      await registrarAuditoria(this.prisma, 'producto', id, 'UPDATE', { accion: 'desactivado' })
      return { desactivado: true }
    }
    const producto = await this.prisma.producto.delete({ where: { id } })
    await registrarAuditoria(this.prisma, 'producto', id, 'DELETE', { nombre: producto.nombre })
    return { desactivado: false }
  }
}