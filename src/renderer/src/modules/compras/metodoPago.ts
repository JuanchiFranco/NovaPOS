import type { MetodoPagoCompra } from '@shared/types/dto'

export const METODO_PAGO_COMPRA: Record<MetodoPagoCompra, string> = {
  EFECTIVO: 'Efectivo',
  TARJETA: 'Tarjeta',
  TRANSFERENCIA: 'Transferencia'
}
