import type { MetodoPago } from '@shared/types/dto'
import type { CartItem } from '../../../shared/store/cart.store'

export interface EstadoPago {
  /** Motivo por el que la venta no se puede confirmar a causa de un descuento. */
  errorDescuento: string | null
  /** Solo en pago mixto: lo que falta por cubrir (0 si ya está cubierto). */
  falta: number
  /** Solo en pago mixto: lo que se digitó por encima del total. */
  sobra: number
  puedeConfirmar: boolean
}

/**
 * Anticipa en pantalla las reglas que el proceso main aplica al registrar la venta (ventas.service),
 * para avisar antes de confirmar y no después.
 */
export function validarPago(input: {
  items: CartItem[]
  descuentoGlobal: number
  metodoPago: MetodoPago
  montos: number[]
  total: number
}): EstadoPago {
  const { items, descuentoGlobal, metodoPago, montos, total } = input

  const lineaExcedida = items.find((i) => i.descuento > i.precioUnitario * i.cantidad)
  const subtotalNeto = items.reduce((acc, i) => acc + i.precioUnitario * i.cantidad - i.descuento, 0)
  const errorDescuento = lineaExcedida
    ? `El descuento de "${lineaExcedida.nombre}" supera el valor de la línea.`
    : descuentoGlobal > subtotalNeto
      ? 'El descuento global supera el total de la venta.'
      : null

  const mixto = metodoPago === 'MIXTO'
  const pagado = montos.reduce((acc, m) => acc + m, 0)
  const falta = mixto && pagado + 0.01 < total ? total - pagado : 0
  const sobra = mixto && pagado > total + 0.01 ? pagado - total : 0

  return {
    errorDescuento,
    falta,
    sobra,
    puedeConfirmar: items.length > 0 && !errorDescuento && falta === 0 && (!mixto || pagado > 0)
  }
}
