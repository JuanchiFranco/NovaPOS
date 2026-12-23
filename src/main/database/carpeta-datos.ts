import { existsSync, mkdirSync, readdirSync, renameSync } from 'fs'
import { join } from 'path'

/**
 * Carpeta de datos del usuario que usaban las versiones anteriores a TramaPOS: se llamaba como el
 * paquete (`novapos-desktop`). Al cambiar el nombre, Electron buscaría los datos en otra carpeta y
 * la aplicación arrancaría vacía, sin la base de datos ni los respaldos de quien ya la usaba.
 */
export const CARPETA_DATOS_ANTERIOR = 'novapos-desktop'

const tieneBase = (carpeta: string): boolean => existsSync(join(carpeta, 'database', 'inventario.db'))

/**
 * Devuelve la carpeta de datos que debe usar la aplicación. Si la carpeta nueva todavía no tiene la
 * base de datos pero la anterior sí, mueve todo lo de la anterior (base, respaldos, registros y
 * preferencias) a la nueva. Si no se puede mover (por ejemplo, la versión anterior sigue abierta),
 * sigue usando la anterior: es mejor conservar los datos que arrancar vacío.
 *
 * Se mira si existe la base, no la carpeta: Electron crea la carpeta nueva (caché, etc.) antes de
 * que corra este código.
 */
export function resolverCarpetaDeDatos(appData: string, nombreActual: string, nombreAnterior = CARPETA_DATOS_ANTERIOR): string {
  const nueva = join(appData, nombreActual)
  const anterior = join(appData, nombreAnterior)
  if (nueva === anterior || tieneBase(nueva) || !tieneBase(anterior)) return nueva

  try {
    mkdirSync(nueva, { recursive: true })
    // La base primero: si no se puede mover, no se deja nada a medias en la carpeta nueva.
    const nombres = readdirSync(anterior).sort((a, b) => Number(b === 'database') - Number(a === 'database'))
    for (const nombre of nombres) {
      const destino = join(nueva, nombre)
      if (!existsSync(destino)) renameSync(join(anterior, nombre), destino)
    }
    return nueva
  } catch {
    return tieneBase(nueva) ? nueva : anterior
  }
}
