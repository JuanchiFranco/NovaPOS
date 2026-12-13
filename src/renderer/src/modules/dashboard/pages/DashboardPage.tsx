import { ReactNode } from 'react'
import { AlertTriangle, CheckCircle2, DollarSign, Receipt, ShoppingBag, Truck } from 'lucide-react'
import type { ProductoDTO } from '@shared/types/dto'
import { PageHeader } from '../../../shared/components/PageHeader'
import { Card } from '../../../shared/components/Card'
import { StatCard } from '../../../shared/components/StatCard'
import { Spinner } from '../../../shared/components/Spinner'
import { Badge } from '../../../shared/components/Badge'
import { EmptyState } from '../../../shared/components/EmptyState'
import { ErrorState } from '../../../shared/components/ErrorState'
import { formatCurrency, formatDate, formatDateTime } from '../../../shared/lib/format'
import { useDashboard } from '../hooks/useDashboard'
import { VentasChart } from '../components/VentasChart'
import { ProductosMasVendidos } from '../components/ProductosMasVendidos'

const SECCION = 'mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400'
const DETALLE = 'text-xs text-slate-500 dark:text-slate-400'

const plural = (n: number, uno: string, varios: string): string => `${n} ${n === 1 ? uno : varios}`

/** Primero lo más urgente: la menor proporción entre lo que queda y lo que se quiere tener. */
const urgencia = (p: ProductoDTO): number => (p.stockMinimo > 0 ? p.stock / p.stockMinimo : 0)

function Titulo({ children, nota }: { children: ReactNode; nota?: string }): JSX.Element {
  return (
    <div className="mb-4 flex items-baseline justify-between gap-3">
      <h2 className="font-medium text-slate-800 dark:text-slate-200">{children}</h2>
      {nota && <span className={`shrink-0 ${DETALLE}`}>{nota}</span>}
    </div>
  )
}

export default function DashboardPage(): JSX.Element {
  const { data, isLoading, error, refetch } = useDashboard()

  if (isLoading) return <Spinner />
  // Si falla una actualización en segundo plano se conservan las últimas cifras cargadas.
  if (!data) {
    return (
      <ErrorState
        title="No se pudo cargar el dashboard"
        description={error instanceof Error ? error.message : undefined}
        onRetry={() => refetch()}
      />
    )
  }

  const bajoStock = [...data.productosBajoStock].sort(
    (a, b) => urgencia(a) - urgencia(b) || a.nombre.localeCompare(b.nombre, 'es')
  )

  return (
    <div>
      <PageHeader title="Dashboard" description="Resumen general del negocio en tiempo real." />

      <section className="mb-6">
        <h2 className={SECCION}>Ventas</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <StatCard
            label="Ventas de hoy"
            value={formatCurrency(data.ventasHoy.total)}
            hint={plural(data.ventasHoy.cantidad, 'venta', 'ventas')}
            icon={<ShoppingBag className="h-5 w-5" />}
          />
          <StatCard
            label="Ventas del mes"
            value={formatCurrency(data.ventasMes.total)}
            hint={plural(data.ventasMes.cantidad, 'venta', 'ventas')}
            icon={<Receipt className="h-5 w-5" />}
            tone="green"
          />
          <StatCard
            label="Total facturado"
            value={formatCurrency(data.totalFacturado)}
            hint="Histórico"
            icon={<DollarSign className="h-5 w-5" />}
            tone="amber"
          />
        </div>
      </section>

      <section className="mb-6">
        <h2 className={SECCION}>Compras e inventario</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <StatCard
            label="Compras del mes"
            value={formatCurrency(data.comprasMes.total)}
            hint={plural(data.comprasMes.cantidad, 'compra', 'compras')}
            icon={<Truck className="h-5 w-5" />}
          />
          <StatCard
            label="Productos con bajo stock"
            value={String(bajoStock.length)}
            hint={bajoStock.length > 0 ? 'Requieren reposición' : 'Todo en orden'}
            icon={bajoStock.length > 0 ? <AlertTriangle className="h-5 w-5" /> : <CheckCircle2 className="h-5 w-5" />}
            tone={bajoStock.length > 0 ? 'red' : 'green'}
          />
        </div>
      </section>

      {/* `min-w-0` deja que las tarjetas se encojan con la ventana; sin él la gráfica desborda la página. */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="min-w-0 xl:col-span-2">
          <Titulo>Ventas últimos 14 días</Titulo>
          <VentasChart data={data.ventasPorDia} />
        </Card>

        <Card className="min-w-0">
          <Titulo nota="Histórico">Productos más vendidos</Titulo>
          <ProductosMasVendidos data={data.productosMasVendidos} />
        </Card>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="min-w-0 xl:col-span-2">
          <Titulo>Últimas ventas</Titulo>
          {data.ultimasVentas.length === 0 ? (
            <EmptyState compact title="Sin ventas todavía" description="Registra tu primera venta desde el módulo Ventas." />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.ultimasVentas.map((venta) => {
                const anulada = venta.estado === 'ANULADA'
                return (
                  <li key={venta.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                        {venta.clienteNombre ?? 'Consumidor final'}
                      </p>
                      <p className={DETALLE}>
                        {formatDateTime(venta.createdAt)} · {venta.facturaNumero}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 tabular-nums">
                      {anulada && <Badge tone="red">Anulada</Badge>}
                      <span
                        className={
                          anulada
                            ? 'text-slate-500 line-through dark:text-slate-400'
                            : 'font-medium text-slate-800 dark:text-slate-100'
                        }
                      >
                        {formatCurrency(venta.total)}
                      </span>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>

        <Card className="min-w-0">
          <Titulo>Alertas de stock bajo</Titulo>
          {bajoStock.length === 0 ? (
            <EmptyState compact title="Todo en orden" description="No hay productos por debajo del stock mínimo." />
          ) : (
            // Con muchos productos la lista se desplaza dentro de la tarjeta en vez de alargar la página.
            <ul className="-mr-2 max-h-[32rem] space-y-3 overflow-y-auto rounded-md pr-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-400" tabIndex={0} aria-label="Productos con bajo stock">
              {bajoStock.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-700 dark:text-slate-200">{p.nombre}</p>
                    <p className={DETALLE}>{p.codigo}</p>
                  </div>
                  <span className="shrink-0 tabular-nums">
                    <Badge tone={p.stock <= 0 ? 'red' : 'amber'}>
                      {p.stock <= 0 ? 'Agotado' : p.stock} / mín. {p.stockMinimo}
                    </Badge>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card className="mt-6">
        <Titulo>Últimas compras a proveedores</Titulo>
        {data.ultimasCompras.length === 0 ? (
          <EmptyState compact title="Sin compras todavía" description="Registra tu primera compra desde el módulo Compras." />
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.ultimasCompras.map((compra) => (
              <li key={compra.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-200">{compra.proveedorNombre}</p>
                  <p className={DETALLE}>
                    {formatDate(compra.fecha)}
                    {compra.numeroFactura && ` · ${compra.numeroFactura}`}
                  </p>
                </div>
                <span className="shrink-0 font-medium tabular-nums text-slate-800 dark:text-slate-100">
                  {formatCurrency(compra.total)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
