import { FocusEvent, useEffect, useRef } from 'react'

/** Apoyo para formularios en modal con el pie fijo (ver PieFormulario). */
export function usePieFijo(preguntaDescarte: boolean) {
  const pie = useRef<HTMLDivElement>(null)
  const ultimoCampo = useRef<HTMLElement | null>(null)

  // Al decidir seguir editando, el cursor vuelve al campo donde estaba.
  useEffect(() => {
    if (!preguntaDescarte) ultimoCampo.current?.focus()
  }, [preguntaDescarte])

  // El navegador da por visible un campo tapado por el pie fijo: se desplaza el diálogo lo que falte.
  const alEnfocar = (e: FocusEvent): void => {
    const campo = e.target as HTMLElement
    ultimoCampo.current = campo
    if (!pie.current) return
    const oculto = campo.getBoundingClientRect().bottom + 8 - pie.current.getBoundingClientRect().top
    if (oculto > 0) campo.closest('[role="dialog"]')?.scrollBy({ top: oculto })
  }

  return { pie, alEnfocar }
}
