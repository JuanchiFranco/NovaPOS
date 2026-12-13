import { useEffect, useRef, useState } from 'react'
import { PackageSearch, Plus } from 'lucide-react'
import toast from 'react-hot-toast'
import type { ProductoDTO } from '@shared/types/dto'
import { useDebounce } from '../../../shared/hooks/useDebounce'
import { useProductos } from '../../productos/hooks/useProductos'
import { useCartStore } from '../../../shared/store/cart.store'
import { formatCurrency } from '../../../shared/lib/format'

export const ID_BUSCADOR_PRODUCTO = 'buscar-producto'

const disponible = (p: ProductoDTO): boolean => p.activo && p.stock > 0

export function ProductoBuscador(): JSX.Element {
  const [search, setSearch] = useState('')
  const [activo, setActivo] = useState<number | null>(null)
  // Enter pulsado antes de que llegaran los resultados (escribir un código rápido y confirmar).
  // Es un ref: el carrito renderiza al instante y un estado seguiría activo al volver a ejecutar el efecto.
  const enterPendiente = useRef(false)
  const debounced = useDebounce(search, 250)
  const { data, isFetching, isPlaceholderData } = useProductos({ search: debounced, page: 1, pageSize: 8 })
  const addProducto = useCartStore((s) => s.addProducto)
  const tipoPrecio = useCartStore((s) => s.tipoPrecio)

  const listo = debounced === search && !isFetching && !isPlaceholderData
  const resultados = listo ? (data?.data ?? []) : []
  const texto = search.trim().toLowerCase()
  const porCodigo = resultados.findIndex((p) => p.codigo.toLowerCase() === texto)
  const porDefecto = porCodigo >= 0 ? porCodigo : resultados.findIndex(disponible)
  const indice = activo ?? porDefecto

  const limpiar = (): void => {
    setSearch('')
    setActivo(null)
    enterPendiente.current = false
  }

  const agregar = (producto: ProductoDTO | undefined): void => {
    if (!producto || !disponible(producto)) return
    const enCarrito = useCartStore.getState().items.find((i) => i.productoId === producto.id)
    if (enCarrito && enCarrito.cantidad >= producto.stock) {
      toast.error(`No hay más unidades de ${producto.nombre} en stock (${producto.stock}).`)
    } else {
      addProducto(producto)
    }
    limpiar()
  }

  useEffect(() => {
    if (!enterPendiente.current || !listo) return
    enterPendiente.current = false
    // Sin haber visto la lista solo se agrega si no hay duda de cuál producto es.
    if (porCodigo >= 0) agregar(resultados[porCodigo])
    else if (resultados.length === 1) agregar(resultados[0])
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo importa el momento en que los resultados quedan listos
  }, [listo])

  const alPulsar = (e: React.KeyboardEvent<HTMLInputElement>): void => {
    if (e.key === 'Escape') {
      limpiar()
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (resultados.length === 0) return
      const paso = e.key === 'ArrowDown' ? 1 : -1
      const siguiente = (Math.max(indice, 0) + paso + resultados.length) % resultados.length
      setActivo(siguiente)
      document.getElementById(`producto-opcion-${siguiente}`)?.scrollIntoView({ block: 'nearest' })
    } else if (e.key === 'Enter' && texto) {
      e.preventDefault()
      if (listo) agregar(resultados[indice])
      else enterPendiente.current = true
    }
  }

  const abierto = search !== ''

  return (
    <div className="relative">
      <PackageSearch className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
      <input
        id={ID_BUSCADOR_PRODUCTO}
        autoFocus
        autoComplete="off"
        role="combobox"
        aria-label="Buscar producto para agregar"
        aria-expanded={abierto}
        aria-controls="resultados-producto"
        aria-activedescendant={abierto && indice >= 0 ? `producto-opcion-${indice}` : undefined}
        className="input-base h-10 pl-9"
        placeholder="Buscar producto por nombre o código y pulsar Enter…"
        value={search}
        onChange={(e) => {
          setSearch(e.target.value)
          setActivo(null)
          enterPendiente.current = false
        }}
        onKeyDown={alPulsar}
      />

      {abierto && (
        <div
          id="resultados-producto"
          role="listbox"
          aria-label="Productos encontrados"
          className="absolute inset-x-0 top-full z-20 mt-1 max-h-[min(18rem,35vh)] overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900"
        >
          {!listo ? (
            <p className="px-3 py-3 text-sm text-slate-500 dark:text-slate-400">Buscando…</p>
          ) : resultados.length === 0 ? (
            <p className="px-3 py-3 text-sm text-slate-500 dark:text-slate-400">Sin resultados</p>
          ) : (
            resultados.map((p, i) => (
              <button
                key={p.id}
                id={`producto-opcion-${i}`}
                type="button"
                role="option"
                tabIndex={-1}
                aria-selected={i === indice}
                disabled={!disponible(p)}
                onMouseMove={() => setActivo(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => agregar(p)}
                className={`flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm disabled:cursor-not-allowed disabled:opacity-50 ${
                  i === indice ? 'bg-primary-50 dark:bg-primary-900/30' : ''
                }`}
              >
                <span className="min-w-0">
                  <span className="font-medium">{p.nombre}</span>
                  <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">
                    {p.codigo} · {!p.activo ? 'Inactivo' : p.stock <= 0 ? 'Sin stock' : `stock ${p.stock}`}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2 font-medium tabular-nums text-primary-700 dark:text-primary-300">
                  {formatCurrency(tipoPrecio === 'MAYORISTA' && p.precioMayorista != null ? p.precioMayorista : p.precioVenta)}
                  <Plus className="h-4 w-4" />
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  )
}
