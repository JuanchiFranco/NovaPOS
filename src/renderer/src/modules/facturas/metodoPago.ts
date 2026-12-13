import type { MetodoPago } from '@shared/types/dto'

export const METODO_PAGO: Record<MetodoPago, string> = {
  EFECTIVO: 'Efectivo',
  TARJETA: 'Tarjeta',
  TRANSFERENCIA: 'Transferencia',
  MIXTO: 'Mixto'
}
