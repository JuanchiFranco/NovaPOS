import { useEffect, useRef, useState } from 'react'
import { Minus, Plus, Trash2 } from 'lucide-react'
import { useCartStore } from '../../../shared/store/cart.store'
import { formatCurrency } from '../../../shared/lib/format'
import { EmptyState } from '../../../shared/components/EmptyState'
import { usePermiso } from '../../../shared/hooks/usePermiso'
import { CampoNumero } from './CampoNumero'

const BOTON_CANTIDAD =
  'flex h-8 w-7 shrink-0 items-center justify-center rounded-md border border-slate-300 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-400 disabled:opacity-30 xl:w-8 dark:border-slate-700 dark:hover:bg-slate-800'
const CAMPO_TABLA =
  'h-8 rounded-md border bg-white px-2 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100 dark:bg-slate-900 dark:focus:ring-primary-900/40'
const ENCABEZADO = 'sticky top-0 z-10 bg-slate-50 px-1.5 py-2 xl:px-2 font-medium dark:bg-slate-800'

export function CarritoTable(): JSX.Element {
  const { items, incrementar, decrementar, setCantidad, setDescuento, removeItem } = useCartStore()
  const puedeDescontar = usePermiso('ventas.descuento')

  // La línea recién agregada se trae a la vista y se resalta un momento.
  const anteriores = useRef(new Map(items.map((i) => [i.productoId, i.cantidad])))
  const filas = useRef(new Map<number, HTMLTableRowElement>())
  const [resaltada, setResaltada] = useState<number | null>(null)

  useEffect(() => {
    const cambiada = items.find((i) => (anteriores.current.get(i.productoId) ?? 0) < i.cantidad)
    anteriores.current = new Map(items.map((i) => [i.productoId, i.cantidad]))
    if (!cambiada) return
    filas.current.get(cambiada.productoId)?.scrollIntoView({ block: 'nearest' })
    setResaltada(cambiada.productoId)
  }, [items])

  useEffect(() => {
    if (resaltada === null) return
    const espera = setTimeout(() => setResaltada(null), 900)
    return () => clearTimeout(espera)
  }, [resaltada, items])

  if (items.length === 0) {
    return <EmptyState compact title="El carrito está vacío" description="Busca productos arriba para agregarlos a la venta." />
  }

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800">
      <table className="w-full text-left text-sm">
        <thead className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
          <tr>
            <th className={`${ENCABEZADO} rounded-tl-xl pl-3`}>Producto</th>
            <th className={`${ENCABEZADO} hidden text-right xl:table-cell`}>Precio</th>
            <th className={ENCABEZADO}>Cantidad</th>
            {puedeDescontar && (
              <th className={ENCABEZADO}>
                <abbr title="Descuento" className="no-underline xl:hidden">
                  Desc.
                </abbr>
                <span className="hidden xl:inline">Descuento</span>
              </th>
            )}
            <th className={`${ENCABEZADO} text-right`}>Subtotal</th>
            <th className={`${ENCABEZADO} rounded-tr-xl`}>
              <span className="sr-only">Quitar</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {items.map((item) => {
            const bruto = item.precioUnitario * item.cantidad
            const excedido = item.descuento > bruto
            return (
              <tr
                key={item.productoId}
                ref={(fila) => {
                  if (fila) filas.current.set(item.productoId, fila)
                  else filas.current.delete(item.productoId)
                }}
                className={`scroll-mt-9 transition-colors duration-300 ${
                  resaltada === item.productoId ? 'bg-primary-50 dark:bg-primary-900/30' : ''
                }`}
              >
                <td className="py-2 pl-3 pr-2">
                  <p className="font-medium text-slate-700 dark:text-slate-200">{item.nombre}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {item.codigo}
                    <span className="tabular-nums xl:hidden"> · {formatCurrency(item.precioUnitario)}</span>
                    {item.cantidad >= item.stockDisponible && (
                      <span className="text-amber-700 dark:text-amber-400"> · máx. en stock</span>
                    )}
                  </p>
                </td>
                <td className="hidden whitespace-nowrap px-2 py-2 text-right tabular-nums xl:table-cell">
                  {formatCurrency(item.precioUnitario)}
                </td>
                <td className="px-1.5 py-2 xl:px-2">
                  <div className="flex items-center gap-0.5 xl:gap-1">
                    <button
                      type="button"
                      aria-label={`Restar una unidad de ${item.nombre}`}
                      onClick={() => decrementar(item.productoId)}
                      className={BOTON_CANTIDAD}
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <CampoNumero
                      aria-label={`Cantidad de ${item.nombre}`}
                      value={item.cantidad}
                      vacio={null}
                      min={1}
                      max={item.stockDisponible}
                      onChange={(n) => {
                        if (n >= 1) setCantidad(item.productoId, Math.floor(n))
                      }}
                      className={`${CAMPO_TABLA} w-10 border-slate-300 text-center xl:w-12 dark:border-slate-700`}
                    />
                    <button
                      type="button"
                      aria-label={`Sumar una unidad de ${item.nombre}`}
                      onClick={() => incrementar(item.productoId)}
                      disabled={item.cantidad >= item.stockDisponible}
                      className={BOTON_CANTIDAD}
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </td>
                {puedeDescontar && (
                  <td className="px-1.5 py-2 xl:px-2">
                    <CampoNumero
                      aria-label={`Descuento de ${item.nombre}`}
                      aria-invalid={excedido}
                      value={item.descuento}
                      min={0}
                      onChange={(n) => setDescuento(item.productoId, n)}
                      className={`${CAMPO_TABLA} w-16 xl:w-20 ${excedido ? 'border-red-500' : 'border-slate-300 dark:border-slate-700'}`}
                    />
                  </td>
                )}
                <td className="whitespace-nowrap px-1.5 py-2 text-right font-medium xl:px-2 tabular-nums">
                  {formatCurrency(Math.max(0, bruto - item.descuento))}
                </td>
                <td className="py-2 pr-1 text-right xl:pr-2">
                  <button
                    type="button"
                    aria-label={`Quitar ${item.nombre}`}
                    title="Quitar"
                    onClick={() => removeItem(item.productoId)}
                    className="rounded-md p-2 text-red-600 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 dark:text-red-400 dark:hover:bg-red-950/40"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
