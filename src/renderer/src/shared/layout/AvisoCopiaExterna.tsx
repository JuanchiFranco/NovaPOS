import { AlertTriangle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useCopiaExterna } from '../../modules/configuracion/hooks/useSistema'
import { usePermiso } from '../hooks/usePermiso'

/** Avisa a quien puede resolverlo que las copias de seguridad no están saliendo del equipo. */
export function AvisoCopiaExterna(): JSX.Element | null {
  const { data: copia } = useCopiaExterna(usePermiso('sistema.backups'))
  if (!copia?.pendiente) return null
  return (
    <div role="status" className="flex items-center gap-2 border-b border-amber-300 bg-amber-50 px-6 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
      <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />
      <p>
        {copia.carpeta
          ? 'Hace más de 3 días que no se guarda una copia fuera de este computador.'
          : 'Las copias de seguridad están solo en este computador: si se pierde o se daña, se pierde todo.'}{' '}
        <Link to="/configuracion?pestana=sistema" className="font-medium underline underline-offset-2">
          {copia.carpeta ? 'Revisar' : 'Elegir dónde guardarlas'}
        </Link>
      </p>
    </div>
  )
}
