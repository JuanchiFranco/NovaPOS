# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

TramaPOS es un producto para distintos tipos de pequeños negocios, no para uno en particular. Lo usan en un computador con teclado y ratón:

- **Vendedor:** cobra en el negocio y consulta facturas, productos y clientes.
- **Administrador (dueño o encargado):** maneja productos, inventario, compras, reportes, usuarios, permisos y copias de seguridad.

## Product Purpose

Aplicación de escritorio para registrar ventas y controlar el inventario de un pequeño negocio. Cumple su propósito cuando se vende rápido, un vendedor nuevo aprende a cobrar con poca capacitación y el dueño puede confiar en las cifras.

## Positioning

Punto de venta que funciona sin internet, con los datos en el equipo del negocio, y que combina cobro rápido y fácil de aprender con control para el dueño.

## Operating Context

- Venta en el negocio: buscar productos, armar el carrito, elegir precio al detal o al por mayor, cobrar (efectivo, tarjeta, transferencia o mixto) y generar la factura.
- Factura con código QR y de barras, impresión y exportación a PDF.
- Administración: inventario, compras a proveedores, reportes exportables (PDF, Excel, CSV), auditoría y copias de seguridad.

## Capabilities and Constraints

- Electron, React y TailwindCSS, con base SQLite local. Funciona sin conexión.
- Interfaz en español; moneda configurable, pesos colombianos (COP) por defecto. Los precios incluyen IVA.
- Cada negocio configura su nombre, logo y datos de factura.
- Permisos por rol, validados en el proceso principal: la interfaz oculta lo que el usuario no puede hacer.
- Se maneja con teclado y ratón.
- Sin definir: tamaño mínimo de pantalla a garantizar (la ventana admite desde 1024×640) y uso de lector de código de barras.

## Brand Commitments

- Nombre del producto: TramaPOS.
- Ícono: `resources/icon.png`.
- Dentro de la app se muestra la identidad del negocio que la usa (nombre y logo).

## Evidence on Hand

- Manual de usuario: `docs/Manual-Usuario-TramaPOS.pdf`.
- No hay testimonios, cifras de uso ni casos de clientes: no inventarlos.

## Product Principles

1. **Cobrar sin demora:** la venta usa el menor número de pasos posible.
2. **Se entiende a la primera:** un vendedor nuevo encuentra lo que necesita sin capacitación.
3. **Funciona sin internet:** ninguna tarea depende de la red.
4. **El dueño manda:** cada quien ve y hace solo lo que su rol permite, y las cifras cuadran entre pantallas.
