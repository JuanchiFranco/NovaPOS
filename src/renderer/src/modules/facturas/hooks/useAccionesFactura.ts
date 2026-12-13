import { useRef, useState } from 'react'
import toast from 'react-hot-toast'

export interface AccionEnCurso {
  id: number
  accion: 'imprimir' | 'pdf'
}

/** Imprimir y exportar una factura avisando si algo falla, sin lanzar la misma operación dos veces. */
export function useAccionesFactura() {
  const [enCurso, setEnCurso] = useState<AccionEnCurso | null>(null)
  const ocupado = useRef(false)

  const ejecutar = async (actual: AccionEnCurso, tarea: () => Promise<void>, fallo: string): Promise<void> => {
    if (ocupado.current) return
    ocupado.current = true
    setEnCurso(actual)
    try {
      await tarea()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : fallo)
    } finally {
      ocupado.current = false
      setEnCurso(null)
    }
  }

  return {
    enCurso,
    imprimir: (id: number) =>
      ejecutar(
        { id, accion: 'imprimir' },
        async () => {
          await window.api.facturas.print(id)
        },
        'No se pudo imprimir la factura.'
      ),
    exportarPdf: (id: number) =>
      ejecutar(
        { id, accion: 'pdf' },
        async () => {
          if (await window.api.facturas.exportPdf(id)) toast.success('Factura exportada a PDF')
        },
        'No se pudo exportar la factura.'
      )
  }
}
