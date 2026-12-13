import { Download, Printer } from 'lucide-react'
import type { FacturaDTO } from '@shared/types/dto'
import { Modal } from '../../../shared/components/Modal'
import { Button } from '../../../shared/components/Button'
import { Badge } from '../../../shared/components/Badge'
import { Spinner } from '../../../shared/components/Spinner'
import { ErrorState } from '../../../shared/components/ErrorState'
import { useConfiguracion } from '../../configuracion/hooks/useConfiguracion'
import { useAccionesFactura } from '../hooks/useAccionesFactura'
import { FacturaDocumento } from './FacturaDocumento'

interface FacturaDetalleModalProps {
  factura: FacturaDTO | null
  onClose: () => void
}

export function FacturaDetalleModal({ factura, onClose }: FacturaDetalleModalProps): JSX.Element {
  const { data: config, error, refetch } = useConfiguracion()
  const { enCurso, imprimir, exportarPdf } = useAccionesFactura()

  return (
    <Modal open={Boolean(factura)} title={factura ? `Factura ${factura.numero}` : ''} onClose={onClose} size="xl">
      {!factura || !config ? (
        error ? (
          <ErrorState title="No se pudo cargar la factura" onRetry={() => refetch()} />
        ) : (
          <Spinner />
        )
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-end gap-2">
            {factura.estado === 'ANULADA' && (
              <span className="mr-auto">
                <Badge tone="red">Anulada</Badge>
              </span>
            )}
            <Button
              variant="secondary"
              size="sm"
              loading={enCurso?.accion === 'pdf'}
              disabled={enCurso !== null}
              onClick={() => exportarPdf(factura.id)}
            >
              {enCurso?.accion !== 'pdf' && <Download className="h-4 w-4" />} Exportar PDF
            </Button>
            <Button
              variant="secondary"
              size="sm"
              loading={enCurso?.accion === 'imprimir'}
              disabled={enCurso !== null}
              onClick={() => imprimir(factura.id)}
            >
              {enCurso?.accion !== 'imprimir' && <Printer className="h-4 w-4" />} Imprimir
            </Button>
          </div>
          <div className="max-h-[65vh] overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800">
            <FacturaDocumento factura={factura} config={config} />
          </div>
        </div>
      )}
    </Modal>
  )
}
