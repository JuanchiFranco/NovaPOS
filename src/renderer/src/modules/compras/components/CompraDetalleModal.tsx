import type { ReactNode } from 'react'
import type { FacturaCompraDTO } from '@shared/types/dto'
import { Modal } from '../../../shared/components/Modal'
import { formatCurrency, formatDate } from '../../../shared/lib/format'
import { METODO_PAGO_COMPRA } from '../metodoPago'

interface CompraDetalleModalProps {
  compra: FacturaCompraDTO | null
  onClose: () => void
}

const ETIQUETA = 'text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400'

function Dato({ nombre, children }: { nombre: string; children: ReactNode }): JSX.Element {
  return (
    <div>
      <dt className={ETIQUETA}>{nombre}</dt>
      <dd className="mt-1 font-medium tabular-nums text-slate-800 dark:text-slate-200">{children}</dd>
    </div>
  )
}

export function CompraDetalleModal({ compra, onClose }: CompraDetalleModalProps): JSX.Element {
  return (
    <Modal open={Boolean(compra)} title={compra ? `Compra a ${compra.proveedorNombre}` : ''} onClose={onClose} size="lg">
      {compra && (
        <div className="space-y-4">
          <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
            <Dato nombre="Fecha">{formatDate(compra.fecha)}</Dato>
            <Dato nombre="N.º factura">{compra.numeroFactura ?? '—'}</Dato>
            <Dato nombre="Método de pago">{compra.metodoPago ? METODO_PAGO_COMPRA[compra.metodoPago] : '—'}</Dato>
            <Dato nombre="Total">{formatCurrency(compra.total)}</Dato>
          </dl>

          <table className="w-full text-left text-sm">
            <thead>
              <tr className={`border-b border-slate-200 dark:border-slate-800 ${ETIQUETA}`}>
                <th className="py-2 pr-3">Descripción</th>
                <th className="py-2 pl-3 text-right">Cant.</th>
                <th className="py-2 pl-3 text-right">Valor unit.</th>
                <th className="py-2 pl-3 text-right">Subtotal</th>
              </tr>
            </thead>
            <tbody className="text-slate-700 dark:text-slate-300">
              {compra.detalle.map((d) => (
                <tr key={d.id} className="border-b border-slate-100 align-top dark:border-slate-800">
                  <td className="break-words py-2 pr-3">{d.descripcion}</td>
                  <td className="py-2 pl-3 text-right tabular-nums">{d.cantidad}</td>
                  <td className="whitespace-nowrap py-2 pl-3 text-right tabular-nums">
                    {formatCurrency(d.valorUnitario)}
                  </td>
                  <td className="whitespace-nowrap py-2 pl-3 text-right font-medium tabular-nums">
                    {formatCurrency(d.subtotal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {compra.notas && (
            <div>
              <p className={ETIQUETA}>Notas</p>
              <p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-600 dark:text-slate-300">
                {compra.notas}
              </p>
            </div>
          )}
        </div>
      )}
    </Modal>
  )
}
