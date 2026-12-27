import { copyFile, mkdir, readdir, rename, rm, stat } from 'fs/promises'
import { existsSync, readFileSync, writeFileSync } from 'fs'
import { hostname } from 'os'
import { basename, join, parse, resolve } from 'path'
import type { CopiaExternaDTO } from '@shared/types/dto'
import { getBackupsDir, getCopiaExternaPath } from './paths'
import { logger } from '../shared/logger'

/**
 * Los respaldos viven en el mismo equipo que la base: si se pierde el equipo, se pierden los dos.
 * Aquí se copia cada respaldo nuevo a la carpeta que elija el negocio (memoria USB, otro disco o una
 * carpeta que se sincronice). Que falte la memoria nunca impide vender ni crear el respaldo local.
 */
const MAX_COPIAS = 20
const DIAS_AVISO = 3
/** Solo se limpian archivos con el nombre que pone TramaPOS. */
const ES_COPIA = /^inventario-[\dTZ-]+\.db$/

interface Ajustes {
  carpeta: string | null
  ultimaCopia: string | null
  error: string | null
}

function leer(): Ajustes {
  try {
    const { carpeta = null, ultimaCopia = null, error = null } = JSON.parse(readFileSync(getCopiaExternaPath(), 'utf-8')) as Partial<Ajustes>
    return { carpeta, ultimaCopia, error }
  } catch {
    return { carpeta: null, ultimaCopia: null, error: null }
  }
}

function guardar(ajustes: Ajustes): void {
  writeFileSync(getCopiaExternaPath(), JSON.stringify(ajustes, null, 2))
}

/** Una subcarpeta por equipo, para que dos cajas con la misma memoria no se borren las copias. */
const carpetaDeEsteEquipo = (carpeta: string): string => join(carpeta, `TramaPOS-copias-${hostname()}`)

export function estadoCopiaExterna(): CopiaExternaDTO {
  const { carpeta, ultimaCopia, error } = leer()
  const dias = ultimaCopia ? (Date.now() - new Date(ultimaCopia).getTime()) / 86_400_000 : Infinity
  const unidad = (ruta: string): string => parse(resolve(ruta)).root.toLowerCase()
  return {
    carpeta,
    ultimaCopia,
    error,
    mismaUnidad: carpeta !== null && unidad(carpeta) === unidad(getBackupsDir()),
    pendiente: !carpeta || dias > DIAS_AVISO
  }
}

export async function elegirCarpetaExterna(carpeta: string, respaldo: string): Promise<CopiaExternaDTO> {
  // Si se cambia de carpeta, la copia anterior ya no cuenta: podría estar en una memoria perdida.
  guardar({ carpeta, ultimaCopia: null, error: null })
  await copiarAfuera(respaldo)
  return estadoCopiaExterna()
}

/** Copia un respaldo a la carpeta externa, si hay una. No lanza: deja el motivo para mostrarlo. */
export async function copiarAfuera(respaldo: string): Promise<void> {
  const ajustes = leer()
  if (!ajustes.carpeta) return
  try {
    if (!existsSync(ajustes.carpeta)) throw new Error('No se encuentra la carpeta')
    const destino = carpetaDeEsteEquipo(ajustes.carpeta)
    await mkdir(destino, { recursive: true })

    // Con otro nombre hasta terminar: si se saca la memoria a mitad, no queda una copia incompleta que parezca buena.
    const final = join(destino, basename(respaldo))
    const temporal = `${final}.copiando`
    await copyFile(respaldo, temporal)
    const [original, copia] = await Promise.all([stat(respaldo), stat(temporal)])
    if (original.size !== copia.size) throw new Error('La copia quedó incompleta')
    await rename(temporal, final)
    guardar({ carpeta: ajustes.carpeta, ultimaCopia: new Date().toISOString(), error: null })

    // El nombre lleva la fecha, así que ordenar por nombre es ordenar por antigüedad.
    const copias = (await readdir(destino)).filter((f) => ES_COPIA.test(f)).sort().reverse()
    await Promise.all(copias.slice(MAX_COPIAS).map((f) => rm(join(destino, f), { force: true })))
  } catch (error) {
    logger.error('No se pudo copiar el respaldo afuera', error)
    const actual = leer()
    // Falló la limpieza de copias viejas, pero la nueva ya está guardada.
    if (actual.ultimaCopia !== ajustes.ultimaCopia) return
    guardar({ ...ajustes, error: 'No se pudo guardar la copia. Revisa que la memoria o carpeta esté conectada y tenga espacio.' })
  }
}
