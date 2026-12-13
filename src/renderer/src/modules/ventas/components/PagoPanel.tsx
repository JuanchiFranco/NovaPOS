import { useEffect, useRef } from 'react'
import type { MetodoPago } from '@shared/types/dto'
import { CreditCard, Wallet, Banknote, Shuffle } from 'lucide-react'
import { Button } from '../../../shared/components/Button'
import { formatCurrency } from '../../../shared/lib/format'
import { usePermiso } from '../../../shared/hooks/usePermiso'
import type { TotalesVenta } from '../utils/calcularTotales'
import type { EstadoPago } from '../utils/validarPago'
import { CampoNumero } from './CampoNumero'

type CampoMixto = 'montoEfectivo' | 'montoTarjeta' | 'montoTransferencia'

interface PagoPanelProps {
  totales: TotalesVenta
  estado: EstadoPago
  descuentoGlobal: number
  onDescuentoGlobalChange: (value: number) => void
  metodoPago: MetodoPago
  onMetodoPagoChange: (value: MetodoPago) => void
  montoEfectivo: number
  montoTarjeta: number
  montoTransferencia: number
  onMontoChange: (key: CampoMixto, value: number) => void
  onConfirmar: () => void
  loading: boolean
}

const metodos: { value: MetodoPago; label: string; icon: typeof Wallet }[] = [
  { value: 'EFECTIVO', label: 'Efectivo', icon: Banknote },
  { value: 'TARJETA', label: 'Tarjeta', icon: CreditCard },
  { value: 'TRANSFERENCIA', label: 'Transferencia', icon: Wallet },
  { value: 'MIXTO', label: 'Mixto', icon: Shuffle }
]

export function PagoPanel({
  totales,
  estado,
  descuentoGlobal,
  onDescuentoGlobalChange,
  metodoPago,
  onMetodoPagoChange,
  montoEfectivo,
  montoTarjeta,
  montoTransferencia,
  onMontoChange,
  onConfirmar,
  loading
}: PagoPanelProps): JSX.Element {
  const puedeDescontar = usePermiso('ventas.descuento')

  // En ventanas bajas los montos quedan fuera de la zona visible: se traen al elegir Mixto.
  const zonaMixto = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (metodoPago === 'MIXTO') zonaMixto.current?.scrollIntoView({ block: 'nearest' })
  }, [metodoPago])

  const mixtos: { campo: CampoMixto; label: string; valor: number }[] = [
    { campo: 'montoEfectivo', label: 'Efectivo', valor: montoEfectivo },
    { campo: 'montoTarjeta', label: 'Tarjeta', valor: montoTarjeta },
    { campo: 'montoTransferencia', label: 'Transferencia', valor: montoTransferencia }
  ]

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Las opciones se desplazan si no caben; el total y el botón quedan siempre a la vista. */}
      <div className="-m-1 min-h-0 flex-1 space-y-3 overflow-y-auto p-1">
        {puedeDescontar && (
          <label className="flex items-center justify-between gap-3 text-sm font-medium text-slate-700 dark:text-slate-300">
            Descuento global
            <CampoNumero
              min={0}
              value={descuentoGlobal}
              onChange={onDescuentoGlobalChange}
              className="input-base !w-24 text-right font-normal xl:!w-28"
            />
          </label>
        )}

        <div role="group" aria-label="Método de pago">
          <p className="mb-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">Método de pago</p>
          <div className="grid grid-cols-2 gap-2">
            {metodos.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                aria-pressed={metodoPago === value}
                onClick={() => onMetodoPagoChange(value)}
                className={`flex h-9 items-center justify-center gap-2 rounded-lg border px-2 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-400 ${
                  metodoPago === value
                    ? 'border-primary-500 bg-primary-50 text-primary-700 dark:bg-primary-900/30 dark:text-primary-300'
                    : 'border-slate-300 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="hidden h-4 w-4 xl:block" /> {label}
              </button>
            ))}
          </div>
        </div>

        {metodoPago === 'MIXTO' && (
          <div ref={zonaMixto} className="space-y-2">
            {mixtos.map(({ campo, label, valor }) => (
              <label key={campo} className="flex items-center justify-between gap-3 text-sm text-slate-700 dark:text-slate-300">
                {label}
                <CampoNumero
                  name={campo}
                  autoFocus={campo === 'montoEfectivo'}
                  min={0}
                  value={valor}
                  onChange={(n) => onMontoChange(campo, n)}
                  className="input-base !w-32 text-right"
                />
              </label>
            ))}
          </div>
        )}
      </div>

      <div className="mt-3 border-t border-slate-200 pt-3 dark:border-slate-700">
        <dl className="space-y-1 text-sm tabular-nums text-slate-600 dark:text-slate-300">
          {totales.descuentoTotal > 0 && (
            <>
              <div className="flex justify-between">
                <dt>Subtotal</dt>
                <dd>{formatCurrency(totales.subtotalBruto)}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Descuento</dt>
                <dd>- {formatCurrency(totales.descuentoTotal)}</dd>
              </div>
            </>
          )}
          {totales.iva > 0 && (
            <div className="flex justify-between">
              <dt>IVA incluido</dt>
              <dd>{formatCurrency(totales.iva)}</dd>
            </div>
          )}
          <div className="flex items-baseline justify-between text-slate-900 dark:text-slate-100">
            <dt className="text-base font-semibold">Total</dt>
            <dd className="text-2xl font-semibold">{formatCurrency(totales.total)}</dd>
          </div>
        </dl>

        <div aria-live="polite" className="text-sm font-medium tabular-nums">
          {estado.errorDescuento ? (
            <p className="mt-1 text-red-600 dark:text-red-400">{estado.errorDescuento}</p>
          ) : estado.falta > 0 ? (
            <p className="mt-1 flex justify-between text-amber-700 dark:text-amber-400">
              <span>Falta por pagar</span>
              <span>{formatCurrency(estado.falta)}</span>
            </p>
          ) : estado.sobra > 0 ? (
            <p className="mt-1 flex justify-between text-emerald-700 dark:text-emerald-400">
              <span>Sobra</span>
              <span>{formatCurrency(estado.sobra)}</span>
            </p>
          ) : null}
        </div>

        <Button className="mt-3 w-full" size="lg" loading={loading} disabled={!estado.puedeConfirmar} onClick={onConfirmar}>
          Confirmar venta
        </Button>
      </div>
    </div>
  )
}
