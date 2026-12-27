import { useState } from 'react'
import { FolderOpen, RotateCcw, Usb } from 'lucide-react'
import { Card } from '../../../shared/components/Card'
import { Button } from '../../../shared/components/Button'
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog'
import { formatDateTime } from '../../../shared/lib/format'
import { useCopiaExterna, useElegirCarpetaExterna, useRestaurarArchivo } from '../hooks/useSistema'

/** Copia de los respaldos en una memoria USB u otra carpeta, y restauración desde ella. */
export function CopiaExternaCard(): JSX.Element | null {
  const { data: copia } = useCopiaExterna()
  const elegir = useElegirCarpetaExterna()
  const restaurar = useRestaurarArchivo()
  const [confirmar, setConfirmar] = useState(false)
  if (!copia) return null

  return (
    <Card className="space-y-3">
      <div>
        <h2 className="flex items-center gap-2 font-medium text-slate-800 dark:text-slate-200">
          <Usb className="h-4 w-4" /> Copia fuera de este computador
        </h2>
        <p className="text-sm text-slate-400">
          Cada respaldo se copia también a la carpeta que elijas. Usa una memoria USB y guárdala fuera del local.
        </p>
      </div>

      <dl className="space-y-1 text-sm text-slate-700 dark:text-slate-300">
        <div>
          <dt className="inline font-medium">Carpeta: </dt>
          <dd className="inline break-all">{copia.carpeta ?? 'sin elegir'}</dd>
        </div>
        <div>
          <dt className="inline font-medium">Última copia: </dt>
          <dd className="inline">{copia.ultimaCopia ? formatDateTime(copia.ultimaCopia) : 'ninguna'}</dd>
        </div>
      </dl>
      {copia.error && <p className="text-sm text-red-600 dark:text-red-400">{copia.error}</p>}
      {copia.mismaUnidad && (
        <p className="text-sm text-amber-700 dark:text-amber-400">
          Esta carpeta está en el mismo disco que TramaPOS. Solo te protege si se sincroniza con internet (por ejemplo, OneDrive).
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" loading={elegir.isPending} onClick={() => elegir.mutate()}>
          <FolderOpen className="h-4 w-4" /> {copia.carpeta ? 'Cambiar carpeta…' : 'Elegir carpeta…'}
        </Button>
        <Button variant="secondary" loading={restaurar.isPending} onClick={() => setConfirmar(true)}>
          <RotateCcw className="h-4 w-4" /> Restaurar desde un archivo…
        </Button>
      </div>

      <ConfirmDialog
        open={confirmar}
        title="Restaurar desde un archivo"
        message="La copia que elijas reemplazará toda la información actual. Antes se guardará un respaldo del estado actual. Tendrás que iniciar sesión de nuevo."
        danger
        confirmLabel="Elegir archivo"
        onCancel={() => setConfirmar(false)}
        onConfirm={() => {
          setConfirmar(false)
          restaurar.mutate()
        }}
      />
    </Card>
  )
}
