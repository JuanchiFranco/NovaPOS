/** Para buscar sin que importen tildes, eñes ni mayúsculas: "Peña" → "pena". */
export function normalizarTexto(texto: string): string {
  return texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
}

/** Todas las palabras buscadas están en el texto, en cualquier orden. */
export function contienePalabras(texto: string, busqueda: string): boolean {
  const donde = normalizarTexto(texto)
  return normalizarTexto(busqueda)
    .split(/\s+/)
    .every((palabra) => donde.includes(palabra))
}
