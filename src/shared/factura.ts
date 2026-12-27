/** Número que se imprime en la factura. Lo que no se puede repetir es el prefijo junto con el consecutivo. */
export const numeroDeFactura = (prefijo: string, consecutivo: number): string =>
  `${prefijo}-${String(consecutivo).padStart(6, '0')}`
