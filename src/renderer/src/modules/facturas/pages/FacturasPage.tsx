import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Ban, Copy, Download, Eye, FileText, Loader2 } from 'lucide-react'
import type { FacturaDTO, MetodoPago } from '@shared/types/dto'
import { PageHeader } from '../../../shared/components/PageHeader'
import { Card } from '../../../shared/components/Card'
import { Input } from '../../../shared/components/Input'
import { Select } from '../../../shared/components/Select'
import { Table, type Column } from '../../../shared/components/Table'
import { Pagination } from '../../../shared/components/Pagination'
import { Badge } from '../../../shared/components/Badge'
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog'
import { ClienteAutocomplete } from '../../../shared/components/ClienteAutocomplete'
import { Button } from '../../../shared/components/Button'
import { ErrorState } from '../../../shared/components/ErrorState'
import { useDebounce } from '../../../shared/hooks/useDebounce'
import { formatCurrency, formatDateTime } from '../../../shared/lib/format'
import { useCartStore } from '../../../shared/store/cart.store'
import { useFacturas } from '../hooks/useFacturas'
import { useAnularVenta } from '../../ventas/hooks/useVentas'
import { usePermiso } from '../../../shared/hooks/usePermiso'
import { useAccionesFactura } from '../hooks/useAccionesFactura'
import { FacturaDetalleModal } from '../components/FacturaDetalleModal'
import { METODO_PAGO } from '../metodoPago'

const PAGE_SIZE = 10

const ACCION =
  'rounded-md p-2 focus-visible:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-40'
const ACCION_NEUTRA = `${ACCION} text-slate-500 hover:bg-slate-100 focus-visible:ring-primary-400 dark:text-slate-400 dark:hover:bg-slate-800`

const describir = (f: FacturaDTO): string =>
  `la factura ${f.numero} de ${f.cliente?.nombre ?? 'Consumidor final'} por ${formatCurrency(f.total)}`

export default function FacturasPage(): JSX.Element {
  const navigate = useNavigate()
  const cargarCarrito = useCartStore((s) => s.cargarCarrito)
  const productosEnCarrito = useCartStore((s) => s.items.length)

  const [numero, setNumero] = useState('')
  const [productoNombre, setProductoNombre] = useState('')
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [metodoPago, setMetodoPago] = useState<MetodoPago | ''>('')
  const [clienteId, setClienteId] = useState<number | null>(null)
  const [clienteNombre, setClienteNombre] = useState<string | null>(null)
  const [page, setPage] = useState(1)
  const [detalle, setDetalle] = useState<FacturaDTO | null>(null)
  const [duplicando, setDuplicando] = useState<number | null>(null)
  const [toAnular, setToAnular] = useState<FacturaDTO | null>(null)
  const [toDuplicar, setToDuplicar] = useState<FacturaDTO | null>(null)
  const anularVentaMutation = useAnularVenta()
  const { enCurso, exportarPdf } = useAccionesFactura()
  const puedeAnular = usePermiso('ventas.anular')
  const puedeVender = usePermiso('ventas.crear')
  const puedeDescontar = usePermiso('ventas.descuento')

  const numeroBuscado = useDebounce(numero.trim(), 300)
  const productoBuscado = useDebounce(productoNombre.trim(), 300)

  const params = useMemo(
    () => ({
      numero: numeroBuscado || undefined,
      productoNombre: productoBuscado || undefined,
      desde: desde || undefined,
      hasta: hasta || undefined,
      metodoPago: metodoPago || undefined,
      clienteId: clienteId ?? undefined,
      page,
      pageSize: PAGE_SIZE
    }),
    [numeroBuscado, productoBuscado, desde, hasta, metodoPago, clienteId, page]
  )

  const { data, isLoading, error, refetch } = useFacturas(params)

  const hayFiltros = Boolean(numero || productoNombre || desde || hasta || metodoPago || clienteId)

  const limpiarFiltros = (): void => {
    setNumero('')
    setProductoNombre('')
    setDesde('')
    setHasta('')
    setMetodoPago('')
    setClienteId(null)
    setClienteNombre(null)
    setPage(1)
  }

  // Duplicar reemplaza el carrito: si hay una venta a medias, se pregunta antes de perderla.
  const pedirDuplicar = (factura: FacturaDTO): void => {
    if (productosEnCarrito > 0) setToDuplicar(factura)
    else void handleDuplicar(factura)
  }

  const handleDuplicar = async (factura: FacturaDTO): Promise<void> => {
    setDuplicando(factura.id)
    try {
      const venta = await window.api.ventas.getById(factura.ventaId)
      const productos = await Promise.all(
        venta.detalle.map(async (d) => {
          try {
            return await window.api.productos.getById(d.productoId)
          } catch {
            return null
          }
        })
      )

      const items = venta.detalle
        .map((d, idx) => {
          const producto = productos[idx]
          if (!producto || !producto.activo || producto.stock <= 0) return null
          return {
            productoId: producto.id,
            nombre: producto.nombre,
            codigo: producto.codigo,
            precioDetal: producto.precioVenta,
            precioMayorista: producto.precioMayorista,
            precioUnitario: producto.precioVenta,
            cantidad: Math.min(d.cantidad, producto.stock),
            descuento: puedeDescontar ? d.descuento : 0,
            stockDisponible: producto.stock
          }
        })
        .filter((i): i is NonNullable<typeof i> => i !== null)

      if (items.length === 0) {
        toast.error('Ningún producto de esa venta está disponible actualmente')
        return
      }
      if (items.length < venta.detalle.length) {
        toast('Algunos productos ya no están disponibles y fueron omitidos', { icon: '⚠️' })
      }

      if (!puedeDescontar && venta.descuento > 0) {
        toast('No se copiaron los descuentos: no tienes permiso para aplicarlos', { icon: '⚠️' })
      }

      // Un cliente desactivado después de esa venta no se arrastra a la nueva.
      const cliente = venta.clienteId ? await window.api.clientes.getById(venta.clienteId).catch(() => null) : null
      if (venta.clienteId && !cliente?.activo) {
        toast('El cliente de esa venta está inactivo y no se copió', { icon: '⚠️' })
      }

      cargarCarrito(cliente?.activo ? cliente.id : null, cliente?.activo ? cliente.nombre : null, items)
      navigate('/ventas')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No se pudo duplicar la venta')
    } finally {
      setDuplicando(null)
    }
  }

  const columns: Column<FacturaDTO>[] = [
    {
      header: 'Factura',
      key: 'numero',
      className: 'whitespace-nowrap',
      render: (f) => (
        <>
          <span className="block font-mono text-xs font-medium">{f.numero}</span>
          <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
            {formatDateTime(f.fechaEmision)}
          </span>
        </>
      )
    },
    { header: 'Cliente', key: 'cliente', render: (f) => f.cliente?.nombre ?? 'Consumidor final' },
    // En ventanas angostas el método pasa bajo el total, para que las acciones no queden fuera de la vista.
    { header: 'Método', key: 'metodo', className: 'hidden xl:table-cell', render: (f) => METODO_PAGO[f.metodoPago] },
    {
      header: 'Total',
      key: 'total',
      className: 'whitespace-nowrap text-right tabular-nums',
      render: (f) => (
        <>
          <span
            className={`font-medium ${f.estado === 'ANULADA' ? 'text-slate-500 line-through dark:text-slate-400' : ''}`}
          >
            {formatCurrency(f.total)}
          </span>
          <span className="block text-xs text-slate-500 dark:text-slate-400 xl:hidden">{METODO_PAGO[f.metodoPago]}</span>
        </>
      )
    },
    {
      header: 'Estado',
      key: 'estado',
      render: (f) => (f.estado === 'EMITIDA' ? <Badge tone="green">Emitida</Badge> : <Badge tone="red">Anulada</Badge>)
    },
    {
      header: '',
      key: 'acciones',
      className: 'text-right',
      render: (f) => (
        <div className="flex justify-end gap-1">
          <button
            type="button"
            onClick={() => setDetalle(f)}
            className={ACCION_NEUTRA}
            title="Ver / Imprimir"
            aria-label={`Ver ${describir(f)}`}
          >
            <Eye className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => exportarPdf(f.id)}
            disabled={enCurso !== null}
            className={ACCION_NEUTRA}
            title="Exportar PDF"
            aria-label={`Exportar a PDF ${describir(f)}`}
          >
            {enCurso?.id === f.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
          </button>
          {puedeVender && (
            <button
              type="button"
              onClick={() => pedirDuplicar(f)}
              disabled={duplicando !== null}
              className={ACCION_NEUTRA}
              title="Duplicar venta"
              aria-label={`Duplicar la venta de ${describir(f)}`}
            >
              {duplicando === f.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Copy className="h-4 w-4" />}
            </button>
          )}
          {puedeAnular &&
            (f.estado === 'EMITIDA' ? (
              <button
                type="button"
                onClick={() => setToAnular(f)}
                className={`${ACCION} text-red-600 hover:bg-red-50 focus-visible:ring-red-400 dark:text-red-400 dark:hover:bg-red-950/40`}
                title="Anular venta"
                aria-label={`Anular ${describir(f)}`}
              >
                <Ban className="h-4 w-4" />
              </button>
            ) : (
              // Hueco del botón ausente, para que las demás acciones sigan alineadas entre filas.
              <span className="w-8" aria-hidden="true" />
            ))}
        </div>
      )
    }
  ]

  return (
    <div>
      <PageHeader title="Historial de facturas" description="Consulta, filtra y reimprime tus facturas emitidas." />

      <Card className="mb-4">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <Input
            id="filtro-numero"
            label="Número"
            value={numero}
            onChange={(e) => { setNumero(e.target.value); setPage(1) }}
          />
          <Input
            id="filtro-producto"
            label="Producto"
            value={productoNombre}
            onChange={(e) => { setProductoNombre(e.target.value); setPage(1) }}
          />
          <div className="flex flex-col gap-1">
            <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Cliente</span>
            <ClienteAutocomplete
              clienteId={clienteId}
              clienteNombre={clienteNombre}
              onChange={(id, nombre) => { setClienteId(id); setClienteNombre(nombre); setPage(1) }}
              placeholder="Buscar…"
            />
          </div>
          <Input
            id="filtro-desde"
            label="Desde"
            type="date"
            value={desde}
            max={hasta || undefined}
            onChange={(e) => { setDesde(e.target.value); setPage(1) }}
          />
          <Input
            id="filtro-hasta"
            label="Hasta"
            type="date"
            value={hasta}
            min={desde || undefined}
            onChange={(e) => { setHasta(e.target.value); setPage(1) }}
          />
          <Select
            id="filtro-metodo"
            label="Método de pago"
            value={metodoPago}
            onChange={(e) => { setMetodoPago(e.target.value as MetodoPago | ''); setPage(1) }}
          >
            <option value="">Todos</option>
            {Object.entries(METODO_PAGO).map(([valor, nombre]) => (
              <option key={valor} value={valor}>
                {nombre}
              </option>
            ))}
          </Select>
        </div>
      </Card>

      <Card>
        {hayFiltros && (
          <div className="mb-3 flex items-center justify-between gap-3">
            <p role="status" className="text-sm text-slate-500 dark:text-slate-400">
              {data ? `${data.total} ${data.total === 1 ? 'factura' : 'facturas'} con estos filtros` : ''}
            </p>
            <Button variant="ghost" size="sm" onClick={limpiarFiltros}>
              Limpiar filtros
            </Button>
          </div>
        )}

        {error && !data ? (
          <ErrorState
            title="No se pudieron cargar las facturas"
            description={error instanceof Error ? error.message : undefined}
            onRetry={() => refetch()}
          />
        ) : (
          <Table
            columns={columns}
            data={data?.data ?? []}
            rowKey={(f) => f.id}
            loading={isLoading}
            emptyTitle={hayFiltros ? 'Ninguna factura coincide' : 'No hay facturas'}
            emptyDescription={
              hayFiltros
                ? 'Cambia o limpia los filtros para ver otras facturas.'
                : 'Las facturas aparecerán aquí cuando registres ventas.'
            }
            emptyIcon={<FileText className="h-6 w-6" />}
          />
        )}
        {data && <Pagination page={page} pageSize={PAGE_SIZE} total={data.total} onPageChange={setPage} />}
      </Card>

      <FacturaDetalleModal factura={detalle} onClose={() => setDetalle(null)} />

      <ConfirmDialog
        open={Boolean(toAnular)}
        title="Anular venta"
        message={
          toAnular
            ? `Se anulará ${describir(toAnular)} (emitida el ${formatDateTime(toAnular.fechaEmision)}). Quedará registrada como anulada (no se borra), se devolverá el stock de los productos vendidos, y esta acción no se puede deshacer.`
            : ''
        }
        confirmLabel="Anular venta"
        danger
        loading={anularVentaMutation.isPending}
        onCancel={() => setToAnular(null)}
        onConfirm={() => {
          if (toAnular) anularVentaMutation.mutate(toAnular.ventaId, { onSuccess: () => setToAnular(null) })
        }}
      />

      <ConfirmDialog
        open={Boolean(toDuplicar)}
        title="Reemplazar la venta en curso"
        message={`Hay una venta sin terminar con ${productosEnCarrito} ${
          productosEnCarrito === 1 ? 'producto' : 'productos'
        }. Si duplicas la factura ${toDuplicar?.numero}, se reemplaza.`}
        confirmLabel="Reemplazar"
        onCancel={() => setToDuplicar(null)}
        onConfirm={() => {
          if (toDuplicar) void handleDuplicar(toDuplicar)
          setToDuplicar(null)
        }}
      />
    </div>
  )
}
