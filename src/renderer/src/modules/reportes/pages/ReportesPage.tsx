import { useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { DollarSign, Download, Package, Percent, ShoppingBag, ShoppingCart, type LucideIcon } from 'lucide-react'
import type {
  MetodoPago,
  ReporteAgrupacion,
  ReporteComprasAgrupacion,
  ReporteComprasFilaDTO,
  ReporteFormato,
  ReporteVentasFilaDTO
} from '@shared/types/dto'
import { parseFecha } from '@shared/fechas'
import { PageHeader } from '../../../shared/components/PageHeader'
import { Card } from '../../../shared/components/Card'
import { Select } from '../../../shared/components/Select'
import { Input } from '../../../shared/components/Input'
import { Button } from '../../../shared/components/Button'
import { StatCard } from '../../../shared/components/StatCard'
import { Table, type Column } from '../../../shared/components/Table'
import { ErrorState } from '../../../shared/components/ErrorState'
import { ClienteAutocomplete } from '../../../shared/components/ClienteAutocomplete'
import { ProductoAutocomplete } from '../../../shared/components/ProductoAutocomplete'
import { useDebounce } from '../../../shared/hooks/useDebounce'
import { formatCurrency, formatDate } from '../../../shared/lib/format'
import { METODO_PAGO } from '../../facturas/metodoPago'
import { useCategorias } from '../../productos/hooks/useProductos'
import {
  useExportarReporteCompras,
  useExportarReporteVentas,
  useReporteCompras,
  useReporteVentas
} from '../hooks/useReportes'

type Tab = 'ventas' | 'compras'

const PESTANAS: { id: Tab; etiqueta: string; icono: LucideIcon }[] = [
  { id: 'ventas', etiqueta: 'Ventas', icono: ShoppingCart },
  { id: 'compras', etiqueta: 'Compras', icono: ShoppingBag }
]

const agrupacionesVentas: { value: ReporteAgrupacion; label: string }[] = [
  { value: 'dia', label: 'Día' },
  { value: 'semana', label: 'Semana' },
  { value: 'mes', label: 'Mes' },
  { value: 'anio', label: 'Año' },
  { value: 'cliente', label: 'Cliente' },
  { value: 'producto', label: 'Producto' },
  { value: 'categoria', label: 'Categoría' },
  { value: 'metodoPago', label: 'Método de pago' }
]

const agrupacionesCompras: { value: ReporteComprasAgrupacion; label: string }[] = [
  { value: 'dia', label: 'Día' },
  { value: 'semana', label: 'Semana' },
  { value: 'mes', label: 'Mes' },
  { value: 'anio', label: 'Año' },
  { value: 'proveedor', label: 'Proveedor' }
]

const formatos: { value: ReporteFormato; label: string }[] = [
  { value: 'pdf', label: 'PDF' },
  { value: 'xlsx', label: 'Excel' },
  { value: 'csv', label: 'CSV' }
]

/** Celdas de cifras: alineadas a la derecha y sin partirse, para que se comparen de arriba abajo. */
const CIFRA = 'whitespace-nowrap text-right tabular-nums'

const ETIQUETA_FILTRO = 'text-sm font-medium text-slate-700 dark:text-slate-300'

/** "Todo el período", "Del 1 dic 2026 al 13 dic 2026"… en el mismo sentido que el subtítulo de lo exportado. */
function describirPeriodo(desde: string, hasta: string): string {
  const dia = (valor: string): string => formatDate(parseFecha(valor))
  if (desde && hasta) return `Del ${dia(desde)} al ${dia(hasta)}`
  if (desde) return `Desde el ${dia(desde)}`
  if (hasta) return `Hasta el ${dia(hasta)}`
  return 'Todo el período'
}

export default function ReportesPage(): JSX.Element {
  const [tab, setTab] = useState<Tab>('ventas')
  const botones = useRef<Record<Tab, HTMLButtonElement | null>>({ ventas: null, compras: null })

  // Flechas, Inicio y Fin cambian de pestaña, como en cualquier grupo de pestañas.
  const alPulsar = (e: KeyboardEvent<HTMLButtonElement>): void => {
    const actual = PESTANAS.findIndex((p) => p.id === tab)
    const siguiente =
      e.key === 'ArrowRight'
        ? (actual + 1) % PESTANAS.length
        : e.key === 'ArrowLeft'
          ? (actual - 1 + PESTANAS.length) % PESTANAS.length
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? PESTANAS.length - 1
              : -1
    if (siguiente < 0) return
    e.preventDefault()
    setTab(PESTANAS[siguiente].id)
    botones.current[PESTANAS[siguiente].id]?.focus()
  }

  return (
    <div>
      <PageHeader title="Reportes" description="Analiza tus ventas y compras por período, cliente, producto o método de pago." />

      <div role="tablist" aria-label="Tipo de reporte" className="mb-6 flex gap-2">
        {PESTANAS.map(({ id, etiqueta, icono: Icono }) => (
          <button
            key={id}
            ref={(el) => {
              botones.current[id] = el
            }}
            type="button"
            role="tab"
            id={`pestana-${id}`}
            aria-selected={tab === id}
            aria-controls={`panel-${id}`}
            tabIndex={tab === id ? 0 : -1}
            onClick={() => setTab(id)}
            onKeyDown={alPulsar}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-400 ${
              tab === id
                ? 'bg-primary-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            <Icono className="h-4 w-4" /> {etiqueta}
          </button>
        ))}
      </div>

      {/* Los dos paneles siguen montados: al volver a una pestaña conserva sus filtros. */}
      <div role="tabpanel" id="panel-ventas" aria-labelledby="pestana-ventas" hidden={tab !== 'ventas'}>
        <ReporteVentasPanel />
      </div>
      <div role="tabpanel" id="panel-compras" aria-labelledby="pestana-compras" hidden={tab !== 'compras'}>
        <ReporteComprasPanel />
      </div>
    </div>
  )
}

function Filtro({ etiqueta, children }: { etiqueta: string; children: ReactNode }): JSX.Element {
  return (
    <div role="group" aria-label={etiqueta} className="flex flex-col gap-1">
      <span aria-hidden="true" className={ETIQUETA_FILTRO}>
        {etiqueta}
      </span>
      {children}
    </div>
  )
}

interface BarraResultadosProps {
  resumen: string
  hayFiltros: boolean
  onLimpiar: () => void
  formato: ReporteFormato
  onFormato: (formato: ReporteFormato) => void
  onExportar: () => void
  exportando: boolean
  sinDatos: boolean
}

/** Qué se está viendo y qué se puede hacer con ello: limpiar los filtros o exportarlo. */
function BarraResultados({
  resumen,
  hayFiltros,
  onLimpiar,
  formato,
  onFormato,
  onExportar,
  exportando,
  sinDatos
}: BarraResultadosProps): JSX.Element {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <p role="status" className="min-w-0 text-sm text-slate-600 dark:text-slate-300">
        {resumen}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {hayFiltros && (
          <Button variant="ghost" size="sm" onClick={onLimpiar}>
            Limpiar filtros
          </Button>
        )}
        <select
          aria-label="Formato de exportación"
          className="input-base h-10 w-28"
          value={formato}
          onChange={(e) => onFormato(e.target.value as ReporteFormato)}
        >
          {formatos.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label}
            </option>
          ))}
        </select>
        <Button
          loading={exportando}
          disabled={sinDatos}
          title={sinDatos ? 'No hay datos para exportar con estos filtros' : undefined}
          onClick={onExportar}
        >
          <Download className="h-4 w-4" /> Exportar
        </Button>
      </div>
    </div>
  )
}

interface TarjetaCifra {
  label: string
  value: string
  icon: LucideIcon
  tone?: 'primary' | 'green' | 'amber' | 'red'
}

function Cifras({ tarjetas, columnas }: { tarjetas: TarjetaCifra[]; columnas: string }): JSX.Element {
  return (
    <div className={`grid gap-4 ${columnas}`}>
      {tarjetas.map(({ label, value, icon: Icono, tone }) => (
        <StatCard key={label} label={label} value={value} icon={<Icono className="h-5 w-5" />} tone={tone} />
      ))}
    </div>
  )
}

function ReporteVentasPanel(): JSX.Element {
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [agrupacion, setAgrupacion] = useState<ReporteAgrupacion>('dia')
  const [clienteId, setClienteId] = useState<number | null>(null)
  const [clienteNombre, setClienteNombre] = useState<string | null>(null)
  const [productoId, setProductoId] = useState<number | null>(null)
  const [productoNombre, setProductoNombre] = useState<string | null>(null)
  const [categoriaId, setCategoriaId] = useState<number | ''>('')
  const [metodoPago, setMetodoPago] = useState<MetodoPago | ''>('')
  const [formato, setFormato] = useState<ReporteFormato>('pdf')

  const { data: categorias = [] } = useCategorias()

  const params = useMemo(
    () => ({
      desde: desde || undefined,
      hasta: hasta || undefined,
      agrupacion,
      clienteId: clienteId ?? undefined,
      productoId: productoId ?? undefined,
      categoriaId: categoriaId === '' ? undefined : categoriaId,
      metodoPago: metodoPago || undefined
    }),
    [desde, hasta, agrupacion, clienteId, productoId, categoriaId, metodoPago]
  )

  const { data, isLoading, isPlaceholderData, error, refetch } = useReporteVentas(params)
  const exportMutation = useExportarReporteVentas()

  const hayFiltros = Boolean(desde || hasta || clienteId || productoId || categoriaId !== '' || metodoPago)
  const limpiarFiltros = (): void => {
    setDesde('')
    setHasta('')
    setClienteId(null)
    setClienteNombre(null)
    setProductoId(null)
    setProductoNombre(null)
    setCategoriaId('')
    setMetodoPago('')
  }

  const columns: Column<ReporteVentasFilaDTO>[] = [
    { header: 'Grupo', key: 'etiqueta', render: (f) => <span className="font-medium">{f.etiqueta}</span> },
    { header: 'N.º ventas', key: 'cantidadVentas', className: CIFRA, render: (f) => f.cantidadVentas },
    { header: 'Unidades', key: 'unidadesVendidas', className: CIFRA, render: (f) => f.unidadesVendidas },
    { header: 'Subtotal', key: 'subtotal', className: CIFRA, render: (f) => formatCurrency(f.subtotal) },
    { header: 'Descuento', key: 'descuento', className: CIFRA, render: (f) => formatCurrency(f.descuento) },
    {
      header: 'Total',
      key: 'total',
      className: CIFRA,
      render: (f) => <span className="font-semibold">{formatCurrency(f.total)}</span>
    }
  ]

  const nombreAgrupacion = agrupacionesVentas.find((a) => a.value === agrupacion)?.label.toLowerCase()
  const sinDatos = !data || data.filas.length === 0

  return (
    <div className="space-y-6">
      <Card>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Input label="Desde" type="date" value={desde} max={hasta || undefined} onChange={(e) => setDesde(e.target.value)} />
          <Input label="Hasta" type="date" value={hasta} min={desde || undefined} onChange={(e) => setHasta(e.target.value)} />
          <Select label="Agrupar por" value={agrupacion} onChange={(e) => setAgrupacion(e.target.value as ReporteAgrupacion)}>
            {agrupacionesVentas.map((a) => (
              <option key={a.value} value={a.value}>
                {a.label}
              </option>
            ))}
          </Select>
          <Select label="Método de pago" value={metodoPago} onChange={(e) => setMetodoPago(e.target.value as MetodoPago | '')}>
            <option value="">Todos</option>
            {Object.entries(METODO_PAGO).map(([valor, nombre]) => (
              <option key={valor} value={valor}>
                {nombre}
              </option>
            ))}
          </Select>
          <Filtro etiqueta="Cliente">
            <ClienteAutocomplete
              clienteId={clienteId}
              clienteNombre={clienteNombre}
              onChange={(id, nombre) => {
                setClienteId(id)
                setClienteNombre(nombre)
              }}
            />
          </Filtro>
          <Filtro etiqueta="Producto">
            <ProductoAutocomplete
              productoId={productoId}
              productoNombre={productoNombre}
              onChange={(id, nombre) => {
                setProductoId(id)
                setProductoNombre(nombre)
              }}
              placeholder="Buscar producto…"
            />
          </Filtro>
          <Select
            label="Categoría"
            value={categoriaId}
            onChange={(e) => setCategoriaId(e.target.value === '' ? '' : Number(e.target.value))}
          >
            <option value="">Todas</option>
            {categorias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </Select>
        </div>
      </Card>

      {error && !data ? (
        <Card>
          <ErrorState
            title="No se pudo generar el reporte de ventas"
            description={error instanceof Error ? error.message : undefined}
            onRetry={() => refetch()}
          />
        </Card>
      ) : (
        <div aria-busy={isLoading || isPlaceholderData} className={`space-y-6 transition-opacity ${isPlaceholderData ? 'opacity-60' : ''}`}>
          <BarraResultados
            resumen={`Ventas por ${nombreAgrupacion} · ${describirPeriodo(desde, hasta)}`}
            hayFiltros={hayFiltros}
            onLimpiar={limpiarFiltros}
            formato={formato}
            onFormato={setFormato}
            onExportar={() => exportMutation.mutate({ params, formato })}
            exportando={exportMutation.isPending}
            sinDatos={sinDatos}
          />

          {data && (
            <Cifras
              columnas="grid-cols-2 xl:grid-cols-4"
              tarjetas={[
                { label: 'Ventas', value: String(data.totales.cantidadVentas), icon: ShoppingCart },
                { label: 'Unidades vendidas', value: String(data.totales.unidadesVendidas), icon: Package, tone: 'green' },
                { label: 'Descuentos', value: formatCurrency(data.totales.descuento), icon: Percent, tone: 'amber' },
                { label: 'Total vendido', value: formatCurrency(data.totales.total), icon: DollarSign }
              ]}
            />
          )}

          <Card>
            <Table
              columns={columns}
              data={data?.filas ?? []}
              rowKey={(f) => f.clave}
              loading={isLoading}
              emptyTitle={hayFiltros ? 'Ninguna venta coincide con estos filtros' : 'Aún no hay ventas registradas'}
              emptyDescription={
                hayFiltros
                  ? 'Cambia o limpia los filtros para ver otras ventas.'
                  : 'El reporte aparecerá aquí cuando registres ventas.'
              }
              emptyIcon={<ShoppingCart className="h-6 w-6" />}
            />
          </Card>
        </div>
      )}
    </div>
  )
}

function ReporteComprasPanel(): JSX.Element {
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [agrupacion, setAgrupacion] = useState<ReporteComprasAgrupacion>('dia')
  const [proveedorNombre, setProveedorNombre] = useState('')
  const [formato, setFormato] = useState<ReporteFormato>('pdf')
  const proveedorBuscado = useDebounce(proveedorNombre.trim(), 300)

  const params = useMemo(
    () => ({ desde: desde || undefined, hasta: hasta || undefined, agrupacion, proveedorNombre: proveedorBuscado || undefined }),
    [desde, hasta, agrupacion, proveedorBuscado]
  )

  const { data, isLoading, isPlaceholderData, error, refetch } = useReporteCompras(params)
  const exportMutation = useExportarReporteCompras()

  const hayFiltros = Boolean(desde || hasta || proveedorNombre)
  const limpiarFiltros = (): void => {
    setDesde('')
    setHasta('')
    setProveedorNombre('')
  }

  const columns: Column<ReporteComprasFilaDTO>[] = [
    { header: 'Grupo', key: 'etiqueta', render: (f) => <span className="font-medium">{f.etiqueta}</span> },
    { header: 'N.º compras', key: 'cantidadCompras', className: CIFRA, render: (f) => f.cantidadCompras },
    {
      header: 'Total',
      key: 'total',
      className: CIFRA,
      render: (f) => <span className="font-semibold">{formatCurrency(f.total)}</span>
    }
  ]

  const nombreAgrupacion = agrupacionesCompras.find((a) => a.value === agrupacion)?.label.toLowerCase()
  const sinDatos = !data || data.filas.length === 0

  return (
    <div className="space-y-6">
      <Card>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Input label="Desde" type="date" value={desde} max={hasta || undefined} onChange={(e) => setDesde(e.target.value)} />
          <Input label="Hasta" type="date" value={hasta} min={desde || undefined} onChange={(e) => setHasta(e.target.value)} />
          <Select
            label="Agrupar por"
            value={agrupacion}
            onChange={(e) => setAgrupacion(e.target.value as ReporteComprasAgrupacion)}
          >
            {agrupacionesCompras.map((a) => (
              <option key={a.value} value={a.value}>
                {a.label}
              </option>
            ))}
          </Select>
          <Input label="Proveedor" placeholder="Buscar por nombre…" value={proveedorNombre} onChange={(e) => setProveedorNombre(e.target.value)} />
        </div>
      </Card>

      {error && !data ? (
        <Card>
          <ErrorState
            title="No se pudo generar el reporte de compras"
            description={error instanceof Error ? error.message : undefined}
            onRetry={() => refetch()}
          />
        </Card>
      ) : (
        <div aria-busy={isLoading || isPlaceholderData} className={`space-y-6 transition-opacity ${isPlaceholderData ? 'opacity-60' : ''}`}>
          <BarraResultados
            resumen={`Compras por ${nombreAgrupacion} · ${describirPeriodo(desde, hasta)}`}
            hayFiltros={hayFiltros}
            onLimpiar={limpiarFiltros}
            formato={formato}
            onFormato={setFormato}
            onExportar={() => exportMutation.mutate({ params, formato })}
            exportando={exportMutation.isPending}
            sinDatos={sinDatos}
          />

          {data && (
            <Cifras
              columnas="grid-cols-2"
              tarjetas={[
                { label: 'Compras', value: String(data.totales.cantidadCompras), icon: ShoppingBag },
                { label: 'Total comprado', value: formatCurrency(data.totales.total), icon: DollarSign }
              ]}
            />
          )}

          <Card>
            <Table
              columns={columns}
              data={data?.filas ?? []}
              rowKey={(f) => f.clave}
              loading={isLoading}
              emptyTitle={hayFiltros ? 'Ninguna compra coincide con estos filtros' : 'Aún no hay compras registradas'}
              emptyDescription={
                hayFiltros
                  ? 'Cambia o limpia los filtros para ver otras compras.'
                  : 'El reporte aparecerá aquí cuando registres compras.'
              }
              emptyIcon={<ShoppingBag className="h-6 w-6" />}
            />
          </Card>
        </div>
      )}
    </div>
  )
}
