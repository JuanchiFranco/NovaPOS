import { Store, Boxes } from 'lucide-react'
import { useCartStore, type TipoPrecio } from '../../../shared/store/cart.store'

const opciones: { value: TipoPrecio; label: string; icon: typeof Store }[] = [
  { value: 'DETAL', label: 'Al detal', icon: Store },
  { value: 'MAYORISTA', label: 'Al por mayor', icon: Boxes }
]

export function TipoPrecioSelector(): JSX.Element {
  const { tipoPrecio, setTipoPrecio } = useCartStore()

  return (
    <>
      <div role="group" aria-label="Tipo de venta">
        <p className="mb-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">Tipo de venta</p>
        <div className="flex gap-2">
          {opciones.map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              aria-pressed={tipoPrecio === value}
              onClick={() => setTipoPrecio(value)}
              className={`flex h-[38px] items-center gap-2 whitespace-nowrap rounded-lg border px-3 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-400 ${
                tipoPrecio === value
                  ? 'border-primary-500 bg-primary-50 text-primary-700 dark:bg-primary-900/30 dark:text-primary-300'
                  : 'border-slate-300 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="hidden h-4 w-4 xl:block" /> {label}
            </button>
          ))}
        </div>
      </div>
      {tipoPrecio === 'MAYORISTA' && (
        <p className="basis-full text-xs text-slate-500 dark:text-slate-400">
          Se usará el precio al por mayor de cada producto (si no tiene uno definido, se usará el precio al detal).
        </p>
      )}
    </>
  )
}
