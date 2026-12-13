import type { PrismaClient } from '@prisma/client'
import type { Permiso } from '@shared/constants/permisos'
import { setSessionUser } from '../src/main/modules/auth/session'

/** Deja en sesión a un usuario real de la base de prueba, con los permisos indicados. */
export async function iniciarSesionComo(prisma: PrismaClient, permisos: readonly Permiso[]): Promise<void> {
  const rol = await prisma.rol.upsert({ where: { nombre: 'Prueba' }, create: { nombre: 'Prueba', permisos: '[]' }, update: {} })
  const usuario = await prisma.usuario.upsert({
    where: { usuario: 'prueba' },
    create: { usuario: 'prueba', nombre: 'Prueba', passwordHash: 'sin-uso', rolId: rol.id },
    update: {}
  })
  setSessionUser({
    id: usuario.id,
    nombre: usuario.nombre,
    usuario: usuario.usuario,
    activo: true,
    rolId: rol.id,
    rolNombre: rol.nombre,
    esAdministrador: false,
    permisos: [...permisos],
    createdAt: usuario.createdAt.toISOString()
  })
}
