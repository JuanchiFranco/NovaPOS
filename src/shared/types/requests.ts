import type {
  MetodoPago,
  MetodoPagoCompra,
  ReporteAgrupacion,
  ReporteComprasAgrupacion,
  ReporteFormato,
  TipoMovimiento
} from './dto'

export interface ClienteListParams {
  search?: string
  /** Sin indicar, incluye activos e inactivos. */
  estado?: 'activos' | 'inactivos'
  page?: number
  pageSize?: number
}

export interface ClienteCreateInput {
  nombre: string
  telefono?: string
  direccion?: string
}

export type ClienteUpdateInput = Partial<ClienteCreateInput> & { activo?: boolean }

export interface ProductoListParams {
  search?: string
  categoriaId?: number
  soloBajoStock?: boolean
  /** Sin indicar, incluye activos e inactivos. */
  estado?: 'activos' | 'inactivos'
  page?: number
  pageSize?: number
}

export interface ProductoCreateInput {
  codigo: string
  nombre: string
  categoriaId?: number | null
  categoriaNombre?: string
  precioCompra: number
  precioVenta: number
  precioMayorista?: number | null
  stock: number
  stockMinimo: number
  descripcion?: string
}

export type ProductoUpdateInput = Partial<ProductoCreateInput> & { activo?: boolean }

export interface ItemVentaInput {
  productoId: number
  cantidad: number
  precioUnitario: number
  descuento?: number
}

export interface VentaCreateInput {
  /** Identifica el carrito: si llega dos veces, se registra una sola venta. */
  claveVenta?: string
  clienteId?: number | null
  items: ItemVentaInput[]
  descuentoGlobal?: number
  metodoPago: MetodoPago
  montoEfectivo?: number
  montoTarjeta?: number
  montoTransferencia?: number
  notas?: string
  usuarioId?: number | null
}

export interface VentaListParams {
  desde?: string
  hasta?: string
  clienteId?: number
  page?: number
  pageSize?: number
}

export interface FacturaListParams {
  desde?: string
  hasta?: string
  clienteId?: number
  numero?: string
  productoNombre?: string
  metodoPago?: MetodoPago
  page?: number
  pageSize?: number
}

export interface ConfiguracionUpdateInput {
  nombreComercial: string
  eslogan?: string
  mensajePie?: string
  nit?: string
  direccion?: string
  telefono?: string
  correo?: string
  porcentajeIva: number
  moneda: string
  simboloMoneda: string
  prefijoFactura: string
  numeroInicialFactura: number
}

export interface MovimientoInventarioListParams {
  productoId?: number
  tipo?: string
  desde?: string
  hasta?: string
  page?: number
  pageSize?: number
}

export interface AjusteInventarioInput {
  productoId: number
  tipo: TipoMovimiento
  cantidad: number
  motivo: string
}

export interface ItemCompraInput {
  descripcion: string
  cantidad: number
  valorUnitario: number
}

export interface FacturaCompraCreateInput {
  proveedorNombre: string
  numeroFactura?: string
  fecha?: string
  metodoPago?: MetodoPagoCompra
  notas?: string
  items: ItemCompraInput[]
}

export interface FacturaCompraListParams {
  proveedorNombre?: string
  desde?: string
  hasta?: string
  page?: number
  pageSize?: number
}

export interface ReporteVentasParams {
  desde?: string
  hasta?: string
  agrupacion: ReporteAgrupacion
  clienteId?: number
  productoId?: number
  categoriaId?: number
  metodoPago?: MetodoPago
}

export interface ReporteComprasParams {
  desde?: string
  hasta?: string
  agrupacion: ReporteComprasAgrupacion
  proveedorNombre?: string
}

export interface ReporteExportInput<T> {
  params: T
  formato: ReporteFormato
}

export interface LoginInput {
  usuario: string
  password: string
}

export interface UsuarioCreateInput {
  nombre: string
  usuario: string
  password: string
  rolId: number
}

export type UsuarioUpdateInput = Partial<Omit<UsuarioCreateInput, 'password'>> & {
  activo?: boolean
  password?: string
}

export interface RolCreateInput {
  nombre: string
  descripcion?: string
  permisos: string[]
}

export type RolUpdateInput = Partial<RolCreateInput>

export interface CambiarPasswordInput {
  actual: string
  nueva: string
}

export interface AuditoriaListParams {
  entidad?: string
  accion?: string
  usuarioId?: number
  desde?: string
  hasta?: string
  page?: number
  pageSize?: number
}
