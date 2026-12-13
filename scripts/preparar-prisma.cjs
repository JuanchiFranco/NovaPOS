// Con pnpm, el cliente que genera Prisma queda dentro de node_modules/.pnpm. electron-builder.yml
// lo toma de node_modules/.prisma/client, así que se copia allí antes de empaquetar: sin esto el
// instalador sale sin cliente de base de datos y la app no abre.
const { cpSync, existsSync, realpathSync, rmSync } = require('fs')
const { dirname, join, resolve } = require('path')

module.exports = async function prepararPrisma() {
  const raiz = resolve(__dirname, '..')
  const paquete = dirname(require.resolve('@prisma/client/package.json', { paths: [raiz] }))
  const generado = join(paquete, '..', '..', '.prisma', 'client')
  const destino = join(raiz, 'node_modules', '.prisma', 'client')

  if (!existsSync(join(generado, 'default.js'))) {
    throw new Error('Falta el cliente de Prisma. Ejecuta "pnpm prisma:generate" y vuelve a intentarlo.')
  }
  // Con npm o yarn ya está en su sitio.
  if (existsSync(destino) && realpathSync(destino) === realpathSync(generado)) return

  rmSync(destino, { recursive: true, force: true })
  cpSync(generado, destino, { recursive: true })
}
