// Ejecuta Vitest con el Node de Electron: better-sqlite3 está compilado para él, no para el Node del sistema.
import { spawnSync } from 'child_process'
import electron from 'electron'

const resultado = spawnSync(electron, ['node_modules/vitest/vitest.mjs', 'run', ...process.argv.slice(2)], {
  stdio: 'inherit',
  // Zona horaria fija: los errores de fechas solo se ven al oeste de UTC.
  env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', TZ: 'America/Bogota' }
})
process.exit(resultado.status ?? 1)
