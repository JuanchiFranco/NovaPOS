import type { Prisma, PrismaClient } from '@prisma/client'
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
    const siguienteNumeroFactura = await this.siguienteNumero(input.numeroInicialFactura)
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
      siguienteNumeroFactura ? { siguienteNumeroFactura } : undefined
    )
    return config
  }

  /**
   * Número que tomará la próxima factura, o undefined si no cambia. Puede corregirse hacia atrás
   * mientras no se haya usado, pero nunca repetir un número ya emitido.
   */
  private async siguienteNumero(numeroInicial?: number): Promise<number | undefined> {
    const actual = await this.get()
    if (numeroInicial === undefined || numeroInicial === actual.siguienteNumeroFactura) return undefined
    const sinCambio = numeroInicial === actual.numeroInicialFactura
    if (sinCambio && numeroInicial < actual.siguienteNumeroFactura) return undefined

    const [ultima] = await this.prisma.factura.findMany({ orderBy: { consecutivo: 'desc' }, take: 1 })
    if (ultima && numeroInicial <= ultima.consecutivo) {
      throw new ValidationError(`El número inicial debe ser mayor que ${ultima.consecutivo}, el de la última factura emitida.`)
    }
    return numeroInicial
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
