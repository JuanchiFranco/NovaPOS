import { useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { numeroDeFactura } from '@shared/factura'
import { useConfiguracion } from '../../modules/configuracion/hooks/useConfiguracion'
import { usePermiso } from '../hooks/usePermiso'
import { numeracionPorRevisar, numeracionRevisada } from '../lib/numeracion'

/**
 * Al restaurar una copia la numeración también retrocede, y las facturas entregadas después de esa copia
 * ya no están en la base: solo quien tiene los papeles puede saber qué número sigue.
 */
export function AvisoNumeracion(): JSX.Element | null {
  const [visible, setVisible] = useState(numeracionPorRevisar)
  const puedeCorregir = usePermiso('configuracion.editar')
  const { data: config } = useConfiguracion()
  if (!visible || !config) return null

  return (
    <div role="alert" className="flex items-center gap-2 border-b border-red-300 bg-red-50 px-6 py-2 text-sm text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-200">
      <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />
      <p className="flex-1">
        Se restauró una copia y la próxima factura será la{' '}
        <b>{numeroDeFactura(config.prefijoFactura, config.siguienteNumeroFactura)}</b>. Antes de vender, mira la última factura
        que entregaste: si tiene ese número o uno mayor,{' '}
        {puedeCorregir ? (
          <>
            escribe el que sigue en{' '}
            <Link to="/configuracion?pestana=general" className="font-medium underline underline-offset-2">
              Número inicial de factura
            </Link>
            .
          </>
        ) : (
          'avisa a quien administra TramaPOS.'
        )}
      </p>
      {puedeCorregir && (
        <button
          type="button"
          className="shrink-0 font-medium underline underline-offset-2"
          onClick={() => {
            numeracionRevisada()
            setVisible(false)
          }}
        >
          Ya la revisé
        </button>
      )}
    </div>
  )
}
