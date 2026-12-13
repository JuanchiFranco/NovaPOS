interface ProductosMasVendidosProps {
  data: { productoId: number; nombre: string; cantidad: number }[]
}

// Barras en HTML y no en la librería de gráficas: los nombres largos se leen completos
// y la cantidad está a la vista sin pasar el ratón.
export function ProductosMasVendidos({ data }: ProductosMasVendidosProps): JSX.Element {
  if (data.length === 0) {
    return <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">Aún no hay ventas registradas.</p>
  }

  const maximo = Math.max(...data.map((p) => p.cantidad), 1)

  return (
    <ol className="space-y-3">
      {data.map((p) => (
        <li key={p.productoId}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 break-words text-slate-700 dark:text-slate-200">{p.nombre}</span>
            <span className="shrink-0 font-medium tabular-nums text-slate-900 dark:text-slate-100">
              {p.cantidad} {p.cantidad === 1 ? 'unidad' : 'unidades'}
            </span>
          </div>
          <div aria-hidden="true" className="mt-1.5 h-2 rounded-full bg-slate-100 dark:bg-slate-800">
            <div className="h-full rounded-full bg-primary-600" style={{ width: `${(p.cantidad / maximo) * 100}%` }} />
          </div>
        </li>
      ))}
    </ol>
  )
}
