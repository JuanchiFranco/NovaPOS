import { useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { CheckCircle2, Download, Printer, ShoppingCart } from 'lucide-react'
import type { FacturaDTO, MetodoPago } from '@shared/types/dto'
import { PageHeader } from '../../../shared/components/PageHeader'
import { Card } from '../../../shared/components/Card'
import { Button } from '../../../shared/components/Button'
import { Modal } from '../../../shared/components/Modal'
import { useCartStore } from '../../../shared/store/cart.store'
import { useConfiguracion } from '../../configuracion/hooks/useConfiguracion'
import { calcularTotales } from '../utils/calcularTotales'
import { validarPago } from '../utils/validarPago'
import { formatCurrency } from '../../../shared/lib/format'
import { ClienteSelector } from '../components/ClienteSelector'
import { TipoPrecioSelector } from '../components/TipoPrecioSelector'
import { ID_BUSCADOR_PRODUCTO, ProductoBuscador } from '../components/ProductoBuscador'
import { CarritoTable } from '../components/CarritoTable'
import { PagoPanel } from '../components/PagoPanel'
import { useCreateVenta } from '../hooks/useVentas'

export default function VentasPage(): JSX.Element {
  const cart = useCartStore()
  const createVenta = useCreateVenta()
  const guardando = useRef(false)
  const { data: config } = useConfiguracion()

  const [descuentoGlobal, setDescuentoGlobal] = useState(0)
  const [metodoPago, setMetodoPago] = useState<MetodoPago>('EFECTIVO')
  const [montoEfectivo, setMontoEfectivo] = useState(0)
  const [montoTarjeta, setMontoTarjeta] = useState(0)
  const [montoTransferencia, setMontoTransferencia] = useState(0)
  const [facturaEmitida, setFacturaEmitida] = useState<FacturaDTO | null>(null)

  const totales = calcularTotales(cart.items, descuentoGlobal, config?.porcentajeIva ?? 0)

  const estadoPago = validarPago({
    items: cart.items,
    descuentoGlobal,
    metodoPago,
    montos: [montoEfectivo, montoTarjeta, montoTransferencia],
    total: totales.total
  })

  const cerrarFactura = (): void => {
    setFacturaEmitida(null)
    // Se vuelve al buscador, listo para la siguiente venta.
    setTimeout(() => document.getElementById(ID_BUSCADOR_PRODUCTO)?.focus())
  }

  const imprimir = async (id: number): Promise<void> => {
    try {
      await window.api.facturas.print(id)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No se pudo imprimir la factura.')
    }
  }

  const exportarPdf = async (id: number): Promise<void> => {
    try {
      if (await window.api.facturas.exportPdf(id)) toast.success('Factura exportada a PDF')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No se pudo exportar la factura.')
    }
  }

  const montoHandlers = {
    montoEfectivo: setMontoEfectivo,
    montoTarjeta: setMontoTarjeta,
    montoTransferencia: setMontoTransferencia
  } as const

  const resetFormulario = (): void => {
    setDescuentoGlobal(0)
    setMetodoPago('EFECTIVO')
    setMontoEfectivo(0)
    setMontoTarjeta(0)
    setMontoTransferencia(0)
  }

  const handleConfirmar = (): void => {
    // El segundo clic de un doble clic puede llegar antes de que la pantalla se actualice: se lee el
    // carrito vigente, no el que se dibujó, y se ignora mientras la venta se guarda.
    const { claveVenta, clienteId, items } = useCartStore.getState()
    if (guardando.current || items.length === 0) return
    guardando.current = true

    createVenta.mutate(
      {
        claveVenta,
        clienteId,
        items: items.map((i) => ({
          productoId: i.productoId,
          cantidad: i.cantidad,
          precioUnitario: i.precioUnitario,
          descuento: i.descuento
        })),
        descuentoGlobal,
        metodoPago,
        montoEfectivo: metodoPago === 'MIXTO' ? montoEfectivo : undefined,
        montoTarjeta: metodoPago === 'MIXTO' ? montoTarjeta : undefined,
        montoTransferencia: metodoPago === 'MIXTO' ? montoTransferencia : undefined
      },
      {
        onSettled: () => {
          guardando.current = false
        },
        onSuccess: async (venta) => {
          resetFormulario()
          try {
            const factura = await window.api.facturas.getByVentaId(venta.id)
            setFacturaEmitida(factura)
          } catch {
            // La venta se registró correctamente aunque no se pudo cargar la factura para el modal.
          }
        }
      }
    )
  }

  return (
    <div className="md:flex md:h-full md:flex-col">
      {/* En ventanas bajas el encabezado cede su espacio al carrito y al pago; sigue disponible para lectores de pantalla. */}
      <div className="[@media(max-height:700px)]:sr-only">
        <PageHeader title="Nueva venta" description="Registra una venta y genera la factura automáticamente." />
      </div>

      {/* En pantallas de trabajo la página no se desplaza: el carrito sí, y el pago queda siempre visible. */}
      <div className="grid grid-cols-1 gap-4 md:min-h-0 md:flex-1 md:grid-cols-[minmax(0,1fr)_16.5rem] md:grid-rows-[minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_20rem] xl:gap-6">
        <div className="flex min-h-0 flex-col gap-4">
          <Card className="flex flex-wrap items-start gap-3 !p-3 xl:!p-4">
            <ClienteSelector />
            <TipoPrecioSelector />
          </Card>

          <Card className="flex min-h-0 flex-1 flex-col !p-3 xl:!p-4">
            <h2 className="sr-only">Productos</h2>
            <ProductoBuscador />
            <div className="mt-3 min-h-0 flex-1 overflow-y-auto">
              <CarritoTable />
            </div>
          </Card>
        </div>

        <Card className="flex min-h-0 flex-col !p-3 xl:!p-4">
          <h2 className="mb-3 flex items-center gap-2 font-medium text-slate-800 dark:text-slate-200">
            <ShoppingCart className="h-4 w-4" /> Pago
          </h2>
          <PagoPanel
            totales={totales}
            estado={estadoPago}
            descuentoGlobal={descuentoGlobal}
            onDescuentoGlobalChange={setDescuentoGlobal}
            metodoPago={metodoPago}
            onMetodoPagoChange={setMetodoPago}
            montoEfectivo={montoEfectivo}
            montoTarjeta={montoTarjeta}
            montoTransferencia={montoTransferencia}
            onMontoChange={(key, value) => montoHandlers[key](value)}
            onConfirmar={handleConfirmar}
            loading={createVenta.isPending}
          />
        </Card>
      </div>

      <Modal open={Boolean(facturaEmitida)} title="Venta registrada" onClose={cerrarFactura} size="sm">
        {facturaEmitida && (
          <div className="space-y-4 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
            <div>
              <p className="text-3xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {formatCurrency(facturaEmitida.total)}
              </p>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Se generó la factura{' '}
                <span className="font-semibold text-slate-800 dark:text-slate-200">{facturaEmitida.numero}</span>
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" onClick={() => void exportarPdf(facturaEmitida.id)}>
                <Download className="h-4 w-4" /> Exportar PDF
              </Button>
              <Button variant="secondary" onClick={() => void imprimir(facturaEmitida.id)}>
                <Printer className="h-4 w-4" /> Imprimir
              </Button>
            </div>
            <Button autoFocus className="w-full" onClick={cerrarFactura}>
              Nueva venta
            </Button>
          </div>
        )}
      </Modal>
    </div>
  )
}
