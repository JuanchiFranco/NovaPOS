import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { PrismaClient } from '@prisma/client'
import { borrarCarpeta, crearPrisma } from './base-temporal'
import { ensureDatabaseSchema } from '../src/main/database/migrate'
import { ConfiguracionRepository } from '../src/main/modules/configuracion/configuracion.repository'
import { ConfiguracionService } from '../src/main/modules/configuracion/configuracion.service'
import { iniciarSesionComo } from './sesion'
import { numeroDeFactura } from '@shared/factura'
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

  it('el número inicial fija la próxima factura y nunca repite uno emitido', async () => {
    const guardar = (numeroInicialFactura: number) => configuracion.update({ ...base, numeroInicialFactura })
    expect((await guardar(500)).siguienteNumeroFactura).toBe(500)
    // Un error de digitación se puede corregir mientras el número no se haya usado.
    expect((await guardar(300)).siguienteNumeroFactura).toBe(300)

    const venta = await prisma.venta.create({ data: { subtotal: 1, iva: 0, total: 1, metodoPago: 'EFECTIVO' } })
    await prisma.factura.create({
      data: { numero: 'FAC-000300', consecutivo: 300, ventaId: venta.id, subtotal: 1, descuento: 0, iva: 0, total: 1, metodoPago: 'EFECTIVO' }
    })
    await prisma.configuracion.update({ where: { id: 1 }, data: { siguienteNumeroFactura: 301 } })

    // Guardar otros datos sin tocar el número no cambia la numeración.
    expect((await guardar(300)).siguienteNumeroFactura).toBe(301)
    await expect(guardar(200)).rejects.toThrow('mayor que 300')
    expect((await guardar(1000)).siguienteNumeroFactura).toBe(1000)
  })

  it('cada prefijo lleva su propia numeración', async () => {
    const guardar = (prefijoFactura: string, numeroInicialFactura: number) =>
      configuracion.update({ ...base, prefijoFactura, numeroInicialFactura })
    const emitir = async (prefijo: string, consecutivo: number) => {
      const venta = await prisma.venta.create({ data: { subtotal: 1, iva: 0, total: 1, metodoPago: 'EFECTIVO' } })
      await prisma.factura.create({
        data: {
          numero: numeroDeFactura(prefijo, consecutivo),
          consecutivo, ventaId: venta.id, subtotal: 1, descuento: 0, iva: 0, total: 1, metodoPago: 'EFECTIVO'
        }
      })
      await prisma.configuracion.update({ where: { id: 1 }, data: { siguienteNumeroFactura: consecutivo + 1 } })
    }

    await guardar('A', 900)
    await emitir('A', 900)
    // Otro prefijo puede empezar desde 1, también si contiene al anterior o solo cambia una mayúscula.
    for (const prefijo of ['NV', 'A-A', 'CA', 'a']) {
      expect(await guardar(prefijo, 1)).toMatchObject({ prefijoFactura: prefijo, siguienteNumeroFactura: 1 })
    }

    // Con el mismo número inicial de antes, cambiar solo el prefijo también empieza de nuevo.
    await emitir('a', 1)
    expect((await guardar('NV', 1)).siguienteNumeroFactura).toBe(1)
    await emitir('NV', 1)

    // Volver a un prefijo usado no repite sus números, ni siquiera si coincide con el siguiente actual.
    await expect(guardar('A', 2)).rejects.toThrow('mayor que 900, el de la última factura emitida con el prefijo A')
    expect(await configuracion.get()).toMatchObject({ prefijoFactura: 'NV', siguienteNumeroFactura: 2 })
    expect((await guardar('A', 901)).siguienteNumeroFactura).toBe(901)
  })
})
