import { describe, expect, it } from 'vitest'
import { claveDiaLocal, parseFecha, rangoFechas } from '@shared/fechas'
import { diaKeyLabel, formatDateEs } from '../src/main/modules/reportes/reportes.helpers'

describe('fechas en hora local (America/Bogota)', () => {
  it('corre en la zona horaria esperada', () => {
    expect(new Date(2026, 0, 1).getTimezoneOffset()).toBe(300)
  })

  it('"yyyy-mm-dd" es ese día, no el anterior', () => {
    expect(parseFecha('2026-12-13')).toEqual(new Date(2026, 11, 13))
  })

  it('el rango incluye los dos días completos', () => {
    expect(rangoFechas('2026-12-13', '2026-12-13')).toEqual({
      gte: new Date(2026, 11, 13, 0, 0, 0, 0),
      lte: new Date(2026, 11, 13, 23, 59, 59, 999)
    })
    expect(rangoFechas(undefined, undefined)).toBeUndefined()
  })

  it('una venta de la noche pertenece al mismo día', () => {
    const venta = new Date(2026, 11, 13, 20, 0)
    expect(claveDiaLocal(venta)).toBe('2026-12-13')
    expect(diaKeyLabel(venta).key).toBe('2026-12-13')
  })

  it('el encabezado de los reportes exportados muestra el día elegido', () => {
    expect(formatDateEs('2026-12-13')).toContain('13')
  })
})
