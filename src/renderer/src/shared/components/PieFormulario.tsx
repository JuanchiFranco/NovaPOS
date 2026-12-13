import { ReactNode, forwardRef } from 'react'
import { Button } from './Button'

interface PieFormularioProps {
  preguntaDescarte: boolean
  /** Ej: "¿Descartar lo que escribiste? La compra no se ha guardado." */
  pregunta: string
  onSeguirEditando: () => void
  onDescartar: () => void
  children: ReactNode
}

/** Pie de un formulario en modal: los botones siguen a la vista aunque el contenido se desplace. */
export const PieFormulario = forwardRef<HTMLDivElement, PieFormularioProps>(
  ({ preguntaDescarte, pregunta, onSeguirEditando, onDescartar, children }, ref) => (
    <div
      ref={ref}
      className="sticky -bottom-6 -mx-6 -mb-6 mt-4 border-t border-slate-200 bg-white px-6 py-4 dark:border-slate-800 dark:bg-slate-900"
    >
      {preguntaDescarte ? (
        <div key="pregunta" role="alert" className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{pregunta}</p>
          <div className="flex gap-2">
            <Button type="button" variant="secondary" autoFocus onClick={onSeguirEditando}>
              Seguir editando
            </Button>
            <Button type="button" variant="danger" onClick={onDescartar}>
              Descartar
            </Button>
          </div>
        </div>
      ) : (
        <div key="pie" className="flex items-center justify-end gap-3">
          {children}
        </div>
      )}
    </div>
  )
)
PieFormulario.displayName = 'PieFormulario'
