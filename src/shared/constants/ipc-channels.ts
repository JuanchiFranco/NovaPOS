/**
 * Nombres de canales IPC, agrupados por módulo.
 * Única fuente de verdad usada por preload (bridge) y por los handlers del main process.
 */
export const IPC = {
  clientes: {
    list: 'clientes:list',
    getById: 'clientes:getById',
    create: 'clientes:create',
    update: 'clientes:update',
    remove: 'clientes:remove'
  },
  productos: {
    list: 'productos:list',
    getById: 'productos:getById',
    create: 'productos:create',
    update: 'productos:update',
    remove: 'productos:remove',
    lowStock: 'productos:lowStock',
    categorias: 'productos:categorias'
  },
  ventas: {
    list: 'ventas:list',
    getById: 'ventas:getById',
    create: 'ventas:create',
    anular: 'ventas:anular'
  },
  facturas: {
    list: 'facturas:list',
    getById: 'facturas:getById',
    getByVentaId: 'facturas:getByVentaId',
    exportPdf: 'facturas:exportPdf',
    print: 'facturas:print'
  },
  inventario: {
    movimientos: 'inventario:movimientos',
    ajustar: 'inventario:ajustar'
  },
  compras: {
    list: 'compras:list',
    getById: 'compras:getById',
    create: 'compras:create',
    remove: 'compras:remove'
  },
  dashboard: {
    resumen: 'dashboard:resumen'
  },
  configuracion: {
    get: 'configuracion:get',
    update: 'configuracion:update',
    seleccionarLogo: 'configuracion:seleccionarLogo',
    setImpresora: 'configuracion:setImpresora'
  },
  reportes: {
    ventas: 'reportes:ventas',
    compras: 'reportes:compras',
    exportarVentas: 'reportes:exportarVentas',
    exportarCompras: 'reportes:exportarCompras'
  },
  sistema: {
    backupNow: 'sistema:backupNow',
    restoreBackup: 'sistema:restoreBackup',
    listBackups: 'sistema:listBackups',
    listarImpresoras: 'sistema:listarImpresoras'
  },
  copiaExterna: {
    estado: 'copiaExterna:estado',
    elegirCarpeta: 'copiaExterna:elegirCarpeta',
    restaurarArchivo: 'copiaExterna:restaurarArchivo'
  },
  recuperacion: {
    estado: 'recuperacion:estado',
    restaurar: 'recuperacion:restaurar',
    restaurarArchivo: 'recuperacion:restaurarArchivo'
  },
  auth: {
    login: 'auth:login',
    logout: 'auth:logout',
    me: 'auth:me',
    cambiarPassword: 'auth:cambiarPassword'
  },
  usuarios: {
    list: 'usuarios:list',
    create: 'usuarios:create',
    update: 'usuarios:update',
    remove: 'usuarios:remove',
    roles: 'usuarios:roles'
  },
  roles: {
    list: 'roles:list',
    create: 'roles:create',
    update: 'roles:update',
    remove: 'roles:remove'
  },
  auditoria: {
    list: 'auditoria:list',
    entidades: 'auditoria:entidades'
  }
} as const
