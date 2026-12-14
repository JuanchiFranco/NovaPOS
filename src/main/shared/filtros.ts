import type { PrismaClient } from '@prisma/client'
import { contienePalabras } from '@shared/texto'

/*
 * SQLite no ignora las tildes: primero se eligen los nombres guardados que coinciden con lo escrito
 * y después se filtra por ellos en la consulta, que así conserva su orden y su paginación.
 */

export async function proveedoresQueCoinciden(prisma: PrismaClient, busqueda: string): Promise<string[]> {
  const grupos = await prisma.facturaCompra.groupBy({ by: ['proveedorNombre'] })
  return grupos.map((g) => g.proveedorNombre).filter((nombre) => contienePalabras(nombre, busqueda))
}

export async function productosFacturadosQueCoinciden(prisma: PrismaClient, busqueda: string): Promise<string[]> {
  const grupos = await prisma.detalleFactura.groupBy({ by: ['productoNombre'] })
  return grupos.map((g) => g.productoNombre).filter((nombre) => contienePalabras(nombre, busqueda))
}
