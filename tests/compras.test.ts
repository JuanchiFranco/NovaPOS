import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { PrismaClient } from '@prisma/client'
import { borrarCarpeta, crearPrisma } from './base-temporal'
import { ensureDatabaseSchema } from '../src/main/database/migrate'
import { ComprasRepository } from '../src/main/modules/compras/compras.repository'
import { ComprasService } from '../src/main/modules/compras/compras.service'
import { facturaCompraSchema } from '@shared/schemas/facturaCompra.schema'
import { iniciarSesionComo } from './sesion'
import { TODOS_LOS_PERMISOS } from '@shared/constants/permisos'

vi.mock('../src/main/database/paths', async () => (await import('./base-temporal')).rutas)
vi.mock('../src/main/shared/logger', async () => (await import('./base-temporal')).loggerMudo)

let prisma: PrismaClient
let compras: ComprasService

beforeAll(async () => {
  ensureDatabaseSchema()
  prisma = crearPrisma()
  await iniciarSesionComo(prisma, TODOS_LOS_PERMISOS)
  compras = new ComprasService(new ComprasRepository(prisma))
})

afterAll(async () => {
  await prisma.$disconnect()
  borrarCarpeta()
})

const items = [{ descripcion: 'Surtido', cantidad: 2, valorUnitario: 500 }]

describe('compras', () => {
  it('entre las de un mismo día muestra primero la última registrada', async () => {
    await compras.create({ proveedorNombre: 'Primera', fecha: '2026-03-10', items })
    await compras.create({ proveedorNombre: 'Segunda', fecha: '2026-03-10', items })
    await compras.create({ proveedorNombre: 'Anterior', fecha: '2026-03-09', items })

    const lista = await compras.list({})
    expect(lista.data.map((c) => c.proveedorNombre)).toEqual(['Segunda', 'Primera', 'Anterior'])
  })

  it('explica en español por qué un ítem no es válido', () => {
    const resultado = facturaCompraSchema.safeParse({
      proveedorNombre: 'Proveedor',
      items: [{ descripcion: 'X', cantidad: 2.5, valorUnitario: -1 }]
    })

    expect(resultado.success ? [] : resultado.error.issues.map((i) => i.message)).toEqual([
      'La cantidad debe ser un número entero',
      'El valor no puede ser negativo'
    ])
  })
})
