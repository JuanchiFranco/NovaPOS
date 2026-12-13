import { useState } from 'react'

/**
 * Cierre de un formulario en un modal: Escape, clic fuera, la X y Cancelar pasan por
 * `pedirCierre`, que pregunta antes de perder lo escrito.
 */
export function useDescarte(alCerrar: () => void) {
  const [sucio, setSucio] = useState(false)
  const [preguntando, setPreguntando] = useState(false)

  const cerrar = (): void => {
    setSucio(false)
    setPreguntando(false)
    alCerrar()
  }

  const pedirCierre = (): void => {
    if (preguntando) setPreguntando(false)
    else if (sucio) setPreguntando(true)
    else cerrar()
  }

  return { setSucio, preguntando, seguirEditando: () => setPreguntando(false), cerrar, pedirCierre }
}
