import { useState } from 'react'
import { User, X } from 'lucide-react'
import { useDebounce } from '../hooks/useDebounce'
import { useClientes } from '../../modules/clientes/hooks/useClientes'

interface ClienteAutocompleteProps {
  clienteId: number | null
  clienteNombre: string | null
  onChange: (id: number | null, nombre: string | null) => void
  placeholder?: string
  /** Para vender; los filtros de historial necesitan también los inactivos. */
  soloActivos?: boolean
}

export function ClienteAutocomplete({
  clienteId,
  clienteNombre,
  onChange,
  placeholder = 'Buscar cliente…',
  soloActivos
}: ClienteAutocompleteProps): JSX.Element {
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState(false)
  const [activo, setActivo] = useState(0)
  const debounced = useDebounce(search, 250)
  const estado = soloActivos ? ('activos' as const) : undefined
  const { data } = useClientes({ search: debounced, page: 1, pageSize: 6, estado })
  // Solo se puede elegir con el teclado cuando los resultados corresponden a lo escrito.
  const opciones = debounced === search ? (data?.data ?? []) : []

  const elegir = (id: number, nombre: string): void => {
    onChange(id, nombre)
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
      e.preventDefault()
      elegir(opciones[activo].id, opciones[activo].nombre)
    }
  }

  if (clienteId) {
    return (
      <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-3 pr-2 dark:border-slate-700 dark:bg-slate-800/60">
        <div className="flex min-w-0 items-center gap-2 text-sm">
          <User className="h-4 w-4 shrink-0 text-slate-400" />
          <span className="truncate font-medium text-slate-700 dark:text-slate-200" title={clienteNombre ?? undefined}>
            {clienteNombre}
          </span>
        </div>
        <button
          type="button"
          aria-label="Quitar cliente"
          title="Quitar cliente"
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
        aria-label="Buscar cliente"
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
          className="absolute z-10 mt-1 w-64 min-w-full overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900"
          // Evita que el input pierda el foco (onBlur) al hacer mousedown sobre un ítem;
          // sin esto, el blur puede cerrar el dropdown antes de que el click llegue a disparar.
          onMouseDown={(e) => e.preventDefault()}
        >
          {(data?.data.length ?? 0) === 0 ? (
            <p className="px-3 py-2 text-sm text-slate-500 dark:text-slate-400">Sin coincidencias</p>
          ) : (
            data?.data.map((c, i) => (
              <button
                key={c.id}
                type="button"
                className={`block w-full px-3 py-2 text-left text-sm ${i === activo ? 'bg-primary-50 dark:bg-primary-900/30' : ''}`}
                onMouseMove={() => setActivo(i)}
                onClick={() => elegir(c.id, c.nombre)}
              >
                <span className="font-medium">{c.nombre}</span>
                {c.telefono && <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">{c.telefono}</span>}
                {!c.activo && <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">Inactivo</span>}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  )
}
