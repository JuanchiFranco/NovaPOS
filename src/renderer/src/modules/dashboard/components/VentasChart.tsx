import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { parseFecha } from '@shared/fechas'
import { EmptyState } from '../../../shared/components/EmptyState'
import { formatCurrency, formatCurrencyCompact } from '../../../shared/lib/format'

interface VentasChartProps {
  data: { fecha: string; total: number }[]
}

const diaCorto = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short' })
const diaLargo = new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })
// `parseFecha` y no `new Date`: este último leería "yyyy-mm-dd" como UTC y mostraría el día anterior.
const conFormato = (formato: Intl.DateTimeFormat) => (fecha: string) => formato.format(parseFecha(fecha))

function Detalle({ active, payload }: { active?: boolean; payload?: { payload: { fecha: string; total: number } }[] }) {
  const dia = payload?.[0]?.payload
  if (!active || !dia) return null
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm shadow-lg dark:border-slate-700 dark:bg-slate-800">
      <p className="text-slate-500 first-letter:uppercase dark:text-slate-400">{conFormato(diaLargo)(dia.fecha)}</p>
      <p className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">{formatCurrency(dia.total)}</p>
    </div>
  )
}

export function VentasChart({ data }: VentasChartProps): JSX.Element {
  if (data.every((d) => d.total === 0)) {
    return (
      <EmptyState compact title="Sin ventas en estos días" description="La gráfica aparece con la primera venta." />
    )
  }

  const total = data.reduce((acc, d) => acc + d.total, 0)

  return (
    <div
      role="img"
      aria-label={`Ventas por día de los últimos ${data.length} días. Total del periodo: ${formatCurrency(total)}.`}
      className="text-slate-500 dark:text-slate-400"
    >
      <ResponsiveContainer width="100%" height={260}>
        <AreaChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="ventasGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#2563eb" stopOpacity={0.35} />
              <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} className="stroke-slate-200 dark:stroke-slate-800" />
          <XAxis
            dataKey="fecha"
            tick={{ fontSize: 11, fill: 'currentColor' }}
            tickFormatter={conFormato(diaCorto)}
            tickLine={false}
            axisLine={false}
            minTickGap={12}
          />
          <YAxis
            tick={{ fontSize: 11, fill: 'currentColor' }}
            width={64}
            tickFormatter={(v) => formatCurrencyCompact(Number(v))}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip content={<Detalle />} />
          <Area type="monotone" dataKey="total" stroke="#2563eb" fill="url(#ventasGradient)" strokeWidth={2} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
