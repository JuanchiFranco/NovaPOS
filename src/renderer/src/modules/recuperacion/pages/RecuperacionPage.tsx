import { useState } from 'react'
import { AlertTriangle, FolderOpen, RotateCcw } from 'lucide-react'
import type { BackupInfo, EstadoBaseDTO } from '@shared/types/dto'
import { Button } from '../../../shared/components/Button'
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog'
import { formatDateTime } from '../../../shared/lib/format'
import { pedirRevisarNumeracion } from '../../../shared/lib/numeracion'

/** Aparece en lugar del inicio de sesión cuando la base de datos no se puede abrir. */
export default function RecuperacionPage({ base }: { base: EstadoBaseDTO }): JSX.Element {
  const [elegido, setElegido] = useState<BackupInfo | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const recuperable = base.estado !== 'error'

  const recuperar = async (accion: () => Promise<boolean>): Promise<void> => {
    setOcupado(true)
    setError(null)
    try {
      if (await accion()) {
        pedirRevisarNumeracion()
        return window.location.reload()
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo recuperar la información.')
    }
    setElegido(null)
    setOcupado(false)
  }

  return (
    <div className="flex h-full min-h-screen items-center justify-center overflow-y-auto bg-slate-50 p-4 dark:bg-slate-950">
      <main className="card w-full max-w-lg space-y-4 p-6 text-sm text-slate-700 dark:text-slate-300">
        <h1 className="flex items-center gap-2 text-lg font-semibold text-slate-900 dark:text-slate-100">
          <AlertTriangle className="h-5 w-5 text-amber-500" aria-hidden /> No se pudo abrir la información del negocio
        </h1>

        {recuperable ? (
          <>
            <p>
              {base.estado === 'falta' ? 'El archivo con los datos no está.' : 'El archivo con los datos está dañado.'} Puedes
              recuperar una copia de seguridad. Lo registrado después de esa copia no estará y habrá que volver a escribirlo.
              Ten a mano la última factura que entregaste: al entrar habrá que revisar la numeración.
            </p>
            {base.respaldos.length > 0 ? (
              <ul aria-label="Copias de seguridad" className="max-h-64 divide-y divide-slate-200 overflow-y-auto rounded-lg border border-slate-200 dark:divide-slate-700 dark:border-slate-700">
                {base.respaldos.map((r, i) => (
                  <li key={r.fileName} className="flex items-center justify-between gap-3 px-4 py-2">
                    <span>
                      {formatDateTime(r.createdAt)}
                      {i === 0 && <b> · la más reciente</b>}
                    </span>
                    <Button variant="secondary" size="sm" disabled={ocupado} onClick={() => setElegido(r)}>
                      <RotateCcw className="h-3.5 w-3.5" /> Recuperar
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <p>No hay copias en este computador. Busca la de tu memoria USB.</p>
            )}
            <Button
              variant="secondary"
              className="w-full"
              disabled={ocupado}
              onClick={() => void recuperar(() => window.api.recuperacion.restaurarArchivo())}
            >
              <FolderOpen className="h-4 w-4" /> Buscar una copia en una memoria USB…
            </Button>
          </>
        ) : (
          <p>
            Cierra todas las ventanas de TramaPOS y vuelve a abrirlo. Si el mensaje sigue, reinicia el computador y avisa a soporte.
            No borres ni muevas archivos: tus datos pueden estar bien.
          </p>
        )}
        {error && <p role="alert" className="text-red-600 dark:text-red-400">{error}</p>}
      </main>

      <ConfirmDialog
        open={Boolean(elegido)}
        title="Recuperar esta copia"
        message={`TramaPOS volverá a como estaba el ${elegido ? formatDateTime(elegido.createdAt) : ''}. El archivo dañado se conserva aparte.`}
        danger
        confirmLabel="Recuperar"
        loading={ocupado}
        onCancel={() => setElegido(null)}
        onConfirm={() => elegido && void recuperar(() => window.api.recuperacion.restaurar(elegido.fileName))}
      />
    </div>
  )
}
