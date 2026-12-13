import { describe, expect, it } from 'vitest'
import { validarPago } from '../../src/renderer/src/modules/ventas/utils/validarPago'

const linea = {
  productoId: 1,
  codigo: 'ARZ1',
  nombre: 'Arroz',
  precioUnitario: 1000,
  cantidad: 2,
  descuento: 0,
  stockDisponible: 10
}

const validar = (cambios: Partial<Parameters<typeof validarPago>[0]> = {}): ReturnType<typeof validarPago> =>
  validarPago({
    items: [linea] as Parameters<typeof validarPago>[0]['items'],
    descuentoGlobal: 0,
    metodoPago: 'EFECTIVO',
    montos: [0, 0, 0],
    total: 2000,
    ...cambios
  })

describe('validarPago', () => {
  it('no permite confirmar un carrito vacío', () => {
    expect(validar({ items: [], total: 0 }).puedeConfirmar).toBe(false)
  })

  it('avisa si un descuento de línea o el global superan lo que se vende', () => {
    const deLinea = validar({ items: [{ ...linea, descuento: 2500 }] as never })
    expect(deLinea.errorDescuento).toContain('Arroz')
    expect(deLinea.puedeConfirmar).toBe(false)

    expect(validar({ descuentoGlobal: 2001 }).puedeConfirmar).toBe(false)
    expect(validar({ descuentoGlobal: 2000, total: 0 }).puedeConfirmar).toBe(true)
  })

  it('en pago mixto indica lo que falta o lo que sobra', () => {
    expect(validar({ metodoPago: 'MIXTO', montos: [500, 0, 0] })).toMatchObject({ falta: 1500, puedeConfirmar: false })
    expect(validar({ metodoPago: 'MIXTO', montos: [1000, 1000, 0] })).toMatchObject({ falta: 0, puedeConfirmar: true })
    expect(validar({ metodoPago: 'MIXTO', montos: [2500, 0, 0] })).toMatchObject({ sobra: 500, puedeConfirmar: true })
  })
})
