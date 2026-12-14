import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { PrismaClient } from '@prisma/client'
import { borrarCarpeta, crearPrisma } from './base-temporal'
import { ensureDatabaseSchema } from '../src/main/database/migrate'
import { ConfiguracionRepository } from '../src/main/modules/configuracion/configuracion.repository'
import { ConfiguracionService } from '../src/main/modules/configuracion/configuracion.service'
import { iniciarSesionComo } from './sesion'
import { TODOS_LOS_PERMISOS } from '@shared/constants/permisos'

vi.mock('../src/main/database/paths', async () => (await import('./base-temporal')).rutas)
vi.mock('../src/main/shared/logger', async () => (await import('./base-temporal')).loggerMudo)

let prisma: PrismaClient
let configuracion: ConfiguracionService

beforeAll(async () => {
  ensureDatabaseSchema()
  prisma = crearPrisma()
  await iniciarSesionComo(prisma, TODOS_LOS_PERMISOS)
  configuracion = new ConfiguracionService(new ConfiguracionRepository(prisma))
})

afterAll(async () => {
  await prisma.$disconnect()
  borrarCarpeta()
})

const base = {
  nombreComercial: 'Tienda',
  porcentajeIva: 19,
  moneda: 'COP',
  simboloMoneda: '$',
  prefijoFactura: 'FAC',
  numeroInicialFactura: 1
}

describe('configuración', () => {
  it('borra los textos del negocio que se dejan vacíos', async () => {
    const textos = {
      eslogan: 'Siempre cerca',
      mensajePie: 'Gracias',
      nit: '900123',
      direccion: 'Calle 1',
      telefono: '300',
      correo: 'a@b.co'
    }
    expect(await configuracion.update({ ...base, ...textos })).toMatchObject(textos)

    const vacios = { eslogan: '', mensajePie: '', nit: '', direccion: '', telefono: '', correo: '' }
    expect(await configuracion.update({ ...base, ...vacios })).toMatchObject({
      eslogan: null,
      mensajePie: null,
      nit: null,
      direccion: null,
      telefono: null,
      correo: null,
      nombreComercial: 'Tienda'
    })
  })
})
