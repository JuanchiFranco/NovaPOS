import { useState } from 'react'
import { Package, X } from 'lucide-react'
import { useDebounce } from '../hooks/useDebounce'
import { useProductos } from '../../modules/productos/hooks/useProductos'

interface ProductoAutocompleteProps {
  productoId: number | null
  productoNombre: string | null
  onChange: (id: number | null, nombre: string | null, stock?: number) => void
  placeholder?: string
}

export function ProductoAutocomplete({
  productoId,
  productoNombre,
  onChange,
  placeholder = 'Buscar producto por nombre o código…'
}: ProductoAutocompleteProps): JSX.Element {
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState(false)
  const [activo, setActivo] = useState(0)
  const debounced = useDebounce(search, 250)
  const { data } = useProductos({ search: debounced, page: 1, pageSize: 6 })
  // Solo se puede elegir con el teclado cuando los resultados corresponden a lo escrito.
  const opciones = debounced === search ? (data?.data ?? []) : []

  const elegir = (id: number, nombre: string, stock: number): void => {
    onChange(id, nombre, stock)
    setSearch('')
    setOpen(false)
  }

  const alPulsar = (e: React.KeyboardEvent<HTMLInputElement>): void => {
    if (e.key === 'Escape') {
      setOpen(false)
    } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && opciones.length > 0) {
      e.preventDefault()
      setOpen(true)
      const paso = e.key === 'ArrowDown' ? 1 : -1
      setActivo((actual) => (actual + paso + opciones.length) % opciones.length)
    } else if (e.key === 'Enter' && open && opciones[activo]) {
      // Dentro de un formulario, Enter elige el producto en vez de enviarlo.
      e.preventDefault()
      elegir(opciones[activo].id, opciones[activo].nombre, opciones[activo].stock)
    }
  }

  if (productoId) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-3 pr-2 dark:border-slate-700 dark:bg-slate-800/60">
        <div className="flex min-w-0 items-center gap-2 text-sm">
          <Package className="h-4 w-4 shrink-0 text-slate-400" />
          <span className="truncate font-medium text-slate-700 dark:text-slate-200" title={productoNombre ?? undefined}>
            {productoNombre}
          </span>
        </div>
        <button
          type="button"
          aria-label="Quitar producto"
          title="Quitar producto"
          onClick={() => onChange(null, null)}
          className="shrink-0 rounded p-1 text-slate-500 hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-400 dark:text-slate-400 dark:hover:bg-slate-700"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    )
  }

  return (
    <div className="relative">
      <input
        className="input-base"
        placeholder={placeholder}
        aria-label="Buscar producto"
        autoComplete="off"
        onKeyDown={alPulsar}
        value={search}
        onChange={(e) => {
          setSearch(e.target.value)
          setOpen(true)
          setActivo(0)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
      />
      {open && search && (
        <div
          className="absolute z-10 mt-1 w-72 min-w-full overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900"
          onMouseDown={(e) => e.preventDefault()}
        >
          {(data?.data.length ?? 0) === 0 ? (
            <p className="px-3 py-2 text-sm text-slate-500 dark:text-slate-400">Sin coincidencias</p>
          ) : (
            data?.data.map((p, i) => (
              <button
                key={p.id}
                type="button"
                className={`block w-full px-3 py-2 text-left text-sm ${i === activo ? 'bg-primary-50 dark:bg-primary-900/30' : ''}`}
                onMouseMove={() => setActivo(i)}
                onClick={() => elegir(p.id, p.nombre, p.stock)}
              >
                <span className="font-medium">{p.nombre}</span>
                <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">
                  {p.codigo} · stock: {p.stock}
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  )
}
