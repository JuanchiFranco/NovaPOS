import type { Cliente, Prisma, PrismaClient } from '@prisma/client'
import type { ClienteCreateInput, ClienteListParams } from '@shared/types/requests'
import { contienePalabras } from '@shared/texto'
import { registrarAuditoria } from '../auditoria/audit-logger'

const porNombre = new Intl.Collator('es', { sensitivity: 'base' })

/** Todas las palabras deben estar en el nombre, o los dígitos en el teléfono (con o sin espacios). */
function coincide(cliente: Cliente, busqueda: string): boolean {
  if (contienePalabras(cliente.nombre, busqueda)) return true

  if (!/^[\d\s()+-]+$/.test(busqueda)) return false
  const digitos = busqueda.replace(/\D/g, '')
  return digitos.length > 0 && (cliente.telefono ?? '').replace(/\D/g, '').includes(digitos)
}

export class ClientesRepository {
  constructor(private readonly prisma: PrismaClient) {}

  /**
   * La búsqueda y el orden se resuelven aquí: SQLite no ignora las tildes y deja "Óscar" después de la Z.
   * La libreta de clientes de un negocio cabe de sobra en memoria.
   */
  async findMany(params: ClienteListParams) {
    const page = params.page ?? 1
    const pageSize = params.pageSize ?? 20
    const busqueda = params.search?.trim()

    const todos = await this.prisma.cliente.findMany({
      where: params.estado ? { activo: params.estado === 'activos' } : {}
    })
    const hallados = busqueda ? todos.filter((c) => coincide(c, busqueda)) : todos
    hallados.sort((a, b) => porNombre.compare(a.nombre, b.nombre))

    return { data: hallados.slice((page - 1) * pageSize, page * pageSize), total: hallados.length, page, pageSize }
  }

  findById(id: number) {
    return this.prisma.cliente.findUnique({ where: { id } })
  }

  async create(input: ClienteCreateInput) {
    const cliente = await this.prisma.cliente.create({ data: input })
    await registrarAuditoria(this.prisma, 'cliente', cliente.id, 'CREATE', { nombre: cliente.nombre })
    return cliente
  }

  async update(id: number, input: Prisma.ClienteUpdateInput) {
    const cliente = await this.prisma.cliente.update({ where: { id }, data: input })
    await registrarAuditoria(this.prisma, 'cliente', cliente.id, 'UPDATE', { nombre: cliente.nombre })
    return cliente
  }

  /** Baja lógica: nunca se elimina físicamente si tiene ventas asociadas. */
  async remove(id: number): Promise<{ desactivado: boolean }> {
    const ventasCount = await this.prisma.venta.count({ where: { clienteId: id } })
    if (ventasCount > 0) {
      await this.prisma.cliente.update({ where: { id }, data: { activo: false } })
      await registrarAuditoria(this.prisma, 'cliente', id, 'UPDATE', { accion: 'desactivado' })
      return { desactivado: true }
    }
    const cliente = await this.prisma.cliente.delete({ where: { id } })
    await registrarAuditoria(this.prisma, 'cliente', id, 'DELETE', { nombre: cliente.nombre })
    return { desactivado: false }
  }
}
