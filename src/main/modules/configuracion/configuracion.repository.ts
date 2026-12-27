import type { Prisma, PrismaClient } from '@prisma/client'
import { numeroDeFactura } from '@shared/factura'
import { ValidationError } from '../../shared/errors'
import { registrarAuditoria } from '../auditoria/audit-logger'

/** Acceso a datos de configuración. Solo existe un registro (id = 1). */
export class ConfiguracionRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async get() {
    const config = await this.prisma.configuracion.findUnique({ where: { id: 1 } })
    if (config) return config
    return this.prisma.configuracion.create({ data: { id: 1 } })
  }

  async update(input: Prisma.ConfiguracionCreateInput) {
    const siguienteNumeroFactura = await this.siguienteNumero(input.numeroInicialFactura, input.prefijoFactura)
    const datos = { ...input, ...(siguienteNumeroFactura ? { siguienteNumeroFactura } : {}) }
    const config = await this.prisma.configuracion.upsert({
      where: { id: 1 },
      create: { id: 1, ...datos },
      update: datos
    })
    await registrarAuditoria(
      this.prisma,
      'configuracion',
      config.id,
      'UPDATE',
      siguienteNumeroFactura ? { prefijoFactura: config.prefijoFactura, siguienteNumeroFactura } : undefined
    )
    return config
  }

  /**
   * Número que tomará la próxima factura, o undefined si no cambia. Puede corregirse hacia atrás
   * mientras no se haya usado, pero nunca repetir un número ya emitido con el mismo prefijo. Cambiar el
   * prefijo empieza otra numeración, desde el número inicial.
   */
  private async siguienteNumero(numeroInicial?: number, prefijoNuevo?: string): Promise<number | undefined> {
    const actual = await this.get()
    if (numeroInicial === undefined) return undefined
    const prefijo = prefijoNuevo ?? actual.prefijoFactura
    if (prefijo === actual.prefijoFactura) {
      if (numeroInicial === actual.siguienteNumeroFactura) return undefined
      const sinCambio = numeroInicial === actual.numeroInicialFactura
      if (sinCambio && numeroInicial < actual.siguienteNumeroFactura) return undefined
    }

    const ultimo = await this.ultimoConsecutivo(prefijo)
    if (numeroInicial <= ultimo) {
      throw new ValidationError(
        `El número inicial debe ser mayor que ${ultimo}, el de la última factura emitida con el prefijo ${prefijo}.`
      )
    }
    return numeroInicial
  }

  private async ultimoConsecutivo(prefijo: string): Promise<number> {
    const facturas = await this.prisma.factura.findMany({
      where: { numero: { contains: `${prefijo}-` } },
      select: { numero: true, consecutivo: true },
      orderBy: { consecutivo: 'desc' }
    })
    // La búsqueda de la base es aproximada (ignora mayúsculas y «A-» también está en «CA-»): aquí se compara exacto.
    return facturas.find((f) => f.numero === numeroDeFactura(prefijo, f.consecutivo))?.consecutivo ?? 0
  }

  async updateLogoPath(logoPath: string) {
    return this.prisma.configuracion.update({ where: { id: 1 }, data: { logoPath } })
  }

  async updateImpresoraPredeterminada(impresoraPredeterminada: string) {
    const config = await this.prisma.configuracion.upsert({
      where: { id: 1 },
      create: { id: 1, impresoraPredeterminada },
      update: { impresoraPredeterminada }
    })
    await registrarAuditoria(this.prisma, 'configuracion', config.id, 'UPDATE', { impresoraPredeterminada })
    return config
  }
}
