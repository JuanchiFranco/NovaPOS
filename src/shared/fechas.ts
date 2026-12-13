/**
 * Manejo de fechas en la hora local del equipo.
 *
 * Los campos `<input type="date">` entregan "yyyy-mm-dd", y `new Date("yyyy-mm-dd")` lo interpreta
 * como medianoche UTC: en Colombia (UTC-5) eso es el día anterior a las 7 p. m. Por lo mismo,
 * `toISOString().slice(0, 10)` devuelve el día siguiente a partir de esa hora. Toda conversión
 * entre texto de fecha y `Date` debe pasar por estas funciones.
 */

const SOLO_FECHA = /^(\d{4})-(\d{2})-(\d{2})$/

/** "yyyy-mm-dd" → medianoche local de ese día. Cualquier otro formato ISO se respeta tal cual. */
export function parseFecha(valor: string): Date {
  const partes = SOLO_FECHA.exec(valor)
  if (!partes) return new Date(valor)
  return new Date(Number(partes[1]), Number(partes[2]) - 1, Number(partes[3]))
}

/** Último milisegundo del día indicado; una fecha con hora se respeta tal cual. */
function finDelDia(valor: string): Date {
  const fecha = parseFecha(valor)
  if (SOLO_FECHA.test(valor)) fecha.setHours(23, 59, 59, 999)
  return fecha
}

/** Condición de Prisma para un filtro "desde / hasta" que incluye ambos días completos. */
export function rangoFechas(desde?: string, hasta?: string): { gte?: Date; lte?: Date } | undefined {
  if (!desde && !hasta) return undefined
  return {
    ...(desde ? { gte: parseFecha(desde) } : {}),
    ...(hasta ? { lte: finDelDia(hasta) } : {})
  }
}

/** Día calendario local de una fecha, como "yyyy-mm-dd". */
export function claveDiaLocal(fecha: Date): string {
  const mes = String(fecha.getMonth() + 1).padStart(2, '0')
  const dia = String(fecha.getDate()).padStart(2, '0')
  return `${fecha.getFullYear()}-${mes}-${dia}`
}
