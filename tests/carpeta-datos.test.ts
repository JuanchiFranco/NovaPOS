import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { resolverCarpetaDeDatos } from '../src/main/database/carpeta-datos'

let appData: string
const anterior = (...ruta: string[]): string => join(appData, 'novapos-desktop', ...ruta)
const nueva = (...ruta: string[]): string => join(appData, 'tramapos-desktop', ...ruta)

function escribir(ruta: string, texto: string): void {
  mkdirSync(join(ruta, '..'), { recursive: true })
  writeFileSync(ruta, texto)
}

beforeEach(() => {
  appData = mkdtempSync(join(tmpdir(), 'carpeta-datos-'))
})
afterEach(() => rmSync(appData, { recursive: true, force: true }))

describe('resolverCarpetaDeDatos', () => {
  it('mueve la base, los respaldos y lo demás de la carpeta anterior a la nueva', () => {
    escribir(anterior('database', 'inventario.db'), 'base vieja')
    escribir(anterior('backups', 'copia.db'), 'respaldo')
    escribir(anterior('Local Storage', 'tema'), 'oscuro')

    expect(resolverCarpetaDeDatos(appData, 'tramapos-desktop')).toBe(nueva())

    expect(readFileSync(nueva('database', 'inventario.db'), 'utf8')).toBe('base vieja')
    expect(readFileSync(nueva('backups', 'copia.db'), 'utf8')).toBe('respaldo')
    expect(readFileSync(nueva('Local Storage', 'tema'), 'utf8')).toBe('oscuro')
    expect(existsSync(anterior('database'))).toBe(false)
  })

  it('migra aunque Electron ya haya creado la carpeta nueva con su caché', () => {
    escribir(anterior('database', 'inventario.db'), 'base vieja')
    escribir(nueva('Cache', 'f_000001'), 'caché')

    expect(resolverCarpetaDeDatos(appData, 'tramapos-desktop')).toBe(nueva())

    expect(readFileSync(nueva('database', 'inventario.db'), 'utf8')).toBe('base vieja')
    expect(readFileSync(nueva('Cache', 'f_000001'), 'utf8')).toBe('caché')
  })

  it('no toca nada si la carpeta nueva ya tiene su base', () => {
    escribir(anterior('database', 'inventario.db'), 'base vieja')
    escribir(nueva('database', 'inventario.db'), 'base nueva')

    expect(resolverCarpetaDeDatos(appData, 'tramapos-desktop')).toBe(nueva())

    expect(readFileSync(nueva('database', 'inventario.db'), 'utf8')).toBe('base nueva')
    expect(readFileSync(anterior('database', 'inventario.db'), 'utf8')).toBe('base vieja')
  })

  it('en una instalación nueva usa la carpeta nueva y no crea la anterior', () => {
    expect(resolverCarpetaDeDatos(appData, 'tramapos-desktop')).toBe(nueva())
    expect(existsSync(anterior())).toBe(false)
  })

  it('si no se puede mover, sigue usando la carpeta anterior para no perder los datos', () => {
    escribir(anterior('database', 'inventario.db'), 'base vieja')
    // Un archivo donde debería ir la carpeta nueva: mkdir y renombrar fallan.
    escribir(nueva(), 'estorbo')

    expect(resolverCarpetaDeDatos(appData, 'tramapos-desktop')).toBe(anterior())
    expect(readFileSync(anterior('database', 'inventario.db'), 'utf8')).toBe('base vieja')
  })
})
