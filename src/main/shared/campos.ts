/**
 * Campos de texto que llegan vacíos al actualizar: se guardan como null para que se borren.
 * Los que no llegan no aparecen en el resultado, así que se conservan.
 * Los esquemas convierten '' en undefined, que para Prisma significa "no tocar".
 */
export function camposVaciados<K extends string>(
  input: Partial<Record<K, string | null>>,
  campos: readonly K[]
): Partial<Record<K, null>> {
  const resultado: Partial<Record<K, null>> = {}
  for (const campo of campos) {
    const valor = input[campo]
    if (typeof valor === 'string' && valor.trim() === '') resultado[campo] = null
  }
  return resultado
}
