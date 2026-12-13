import { BrowserWindow, dialog } from 'electron'
import { writeFileSync } from 'fs'
import { IPC } from '@shared/constants/ipc-channels'
import { handle } from '../../shared/ipc-handler'
import { AppError } from '../../shared/errors'
import { logger } from '../../shared/logger'
import type { FacturasService } from './facturas.service'
import type { ConfiguracionService } from '../configuracion/configuracion.service'
import type { FacturaListParams } from '@shared/types/requests'
import { createFacturaPrintWindow } from './print-window'

export function registerFacturasIpc(service: FacturasService, configuracionService: ConfiguracionService): void {
  handle(IPC.facturas.list, (params: FacturaListParams) => service.list(params ?? {}), ['facturas.ver'])
  handle(IPC.facturas.getById, (id: number) => service.getById(id), ['facturas.ver', 'ventas.crear'])
  handle(IPC.facturas.getByVentaId, (ventaId: number) => service.getByVentaId(ventaId), ['facturas.ver', 'ventas.crear'])

  handle(IPC.facturas.exportPdf, async (id: number) => {
    const factura = await service.getById(id)
    const result = await dialog.showSaveDialog({
      title: 'Exportar factura a PDF',
      defaultPath: `${factura.numero}.pdf`,
      filters: [{ name: 'PDF', extensions: ['pdf'] }]
    })
    if (result.canceled || !result.filePath) return null

    let win: BrowserWindow | null = null
    try {
      win = await createFacturaPrintWindow(id)
      const pdfBuffer = await win.webContents.printToPDF({
        printBackground: true,
        pageSize: 'A4',
        margins: { marginType: 'none' }
      })
      writeFileSync(result.filePath, pdfBuffer)
      logger.info('Factura exportada a PDF', { id, path: result.filePath })
      return result.filePath
    } catch (error) {
      logger.error('Error exportando factura a PDF', error)
      throw new AppError('No se pudo exportar la factura a PDF.')
    } finally {
      win?.destroy()
    }
  }, ['facturas.ver', 'ventas.crear'])

  handle(IPC.facturas.print, async (id: number) => {
    let win: BrowserWindow | null = null
    try {
      const config = await configuracionService.get()
      win = await createFacturaPrintWindow(id, { visible: true })
      return await new Promise<boolean>((resolve, reject) => {
        // Si hay una impresora predeterminada configurada, se imprime directo sin mostrar el diálogo del sistema.
        win!.webContents.print(
          config.impresoraPredeterminada
            ? { silent: true, printBackground: true, deviceName: config.impresoraPredeterminada }
            : { silent: false, printBackground: true },
          (success, motivo) => {
            // Cerrar el diálogo sin imprimir no es un error.
            if (success) resolve(true)
            else if (/cancel/i.test(motivo)) resolve(false)
            else reject(new Error(motivo))
          }
        )
      })
    } catch (error) {
      // Electron describe los fallos de impresión en inglés; el detalle queda en el log.
      logger.error('Error imprimiendo factura', error)
      throw new AppError('No se pudo imprimir la factura. Revisa la impresora en Configuración.')
    } finally {
      win?.destroy()
    }
  }, ['facturas.ver', 'ventas.crear'])
}
