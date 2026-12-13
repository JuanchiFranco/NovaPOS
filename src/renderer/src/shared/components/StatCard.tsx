import { ReactNode } from 'react'

interface StatCardProps {
  label: string
  value: string
  icon: ReactNode
  hint?: string
  tone?: 'primary' | 'green' | 'amber' | 'red'
}

const toneClasses: Record<NonNullable<StatCardProps['tone']>, string> = {
  primary: 'bg-primary-50 text-primary-600 dark:bg-primary-900/30 dark:text-primary-300',
  green: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-300',
  amber: 'bg-amber-50 text-amber-600 dark:bg-amber-900/30 dark:text-amber-300',
  red: 'bg-red-50 text-red-600 dark:bg-red-900/30 dark:text-red-300'
}

export function StatCard({ label, value, icon, hint, tone = 'primary' }: StatCardProps): JSX.Element {
  // El valor va debajo del título y del icono para disponer de todo el ancho: una cifra no se parte.
  return (
    <div className="card min-w-0 p-4 xl:p-5">
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 text-sm font-medium text-slate-500 dark:text-slate-400">{label}</p>
        <div aria-hidden="true" className={`shrink-0 rounded-lg p-2.5 ${toneClasses[tone]}`}>
          {icon}
        </div>
      </div>
      <p className="-mt-1 whitespace-nowrap text-xl font-semibold tabular-nums text-slate-900 xl:text-2xl dark:text-slate-100">
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{hint}</p>}
    </div>
  )
}
