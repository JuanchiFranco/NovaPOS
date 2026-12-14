import { ButtonHTMLAttributes } from 'react'

interface BotonFiltroProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  presionado: boolean
  tono?: 'primary' | 'red'
}

const ENCENDIDO = {
  primary:
    'border-primary-300 bg-primary-50 text-primary-700 dark:border-primary-700 dark:bg-primary-900/30 dark:text-primary-300',
  red: 'border-red-300 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300'
}

const APAGADO =
  'border-slate-300 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'

/** Filtro de encendido y apagado junto a un buscador. */
export function BotonFiltro({ presionado, tono = 'primary', className = '', ...props }: BotonFiltroProps): JSX.Element {
  return (
    <button
      type="button"
      aria-pressed={presionado}
      className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-400 disabled:cursor-not-allowed disabled:opacity-40 ${presionado ? ENCENDIDO[tono] : APAGADO} ${className}`}
      {...props}
    />
  )
}
