import { useEffect, useMemo, useRef, useState } from 'react'
import { Eye, Plus, ShoppingBag, Trash2 } from 'lucide-react'
import type { FacturaCompraDTO } from '@shared/types/dto'
import type { FacturaCompraFormValues } from '@shared/schemas/facturaCompra.schema'
import { usePermiso } from '../../../shared/hooks/usePermiso'
import { PageHeader } from '../../../shared/components/PageHeader'
import { Card } from '../../../shared/components/Card'
import { SearchInput } from '../../../shared/components/SearchInput'
import { Button } from '../../../shared/components/Button'
import { Table, type Column } from '../../../shared/components/Table'
import { Pagination } from '../../../shared/components/Pagination'
import { Modal } from '../../../shared/components/Modal'
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog'
import { ErrorState } from '../../../shared/components/ErrorState'
import { formatCurrency, formatDate } from '../../../shared/lib/format'
import { useDebounce } from '../../../shared/hooks/useDebounce'
import { useCompras, useCreateCompra, useRemoveCompra } from '../hooks/useCompras'
import { CompraForm } from '../components/CompraForm'
import { CompraDetalleModal } from '../components/CompraDetalleModal'
import { METODO_PAGO_COMPRA } from '../metodoPago'

const PAGE_SIZE = 10

const ACCION = 'rounded-md p-2 focus-visible:outline-none focus-visible:ring-2'

const describir = (c: FacturaCompraDTO): string =>
  `la compra a "${c.proveedorNombre}" del ${formatDate(c.fecha)}${
    c.numeroFactura ? ` (factura ${c.numeroFactura})` : ''
  }`

export default function ComprasPage(): JSX.Element {
  const [proveedorNombre, setProveedorNombre] = useState('')
  const [page, setPage] = useState(1)
  const debounced = useDebounce(proveedorNombre, 300)

  const puedeCrear = usePermiso('compras.crear')
  const puedeEliminar = usePermiso('compras.eliminar')
  const [modalOpen, setModalOpen] = useState(false)
  const botonRegistrar = useRef<HTMLButtonElement>(null)
  const [formSucio, setFormSucio] = useState(false)
  const [preguntaDescarte, setPreguntaDescarte] = useState(false)
  const [detalle, setDetalle] = useState<FacturaCompraDTO | null>(null)
  const [toDelete, setToDelete] = useState<FacturaCompraDTO | null>(null)

  const params = useMemo(
    () => ({ proveedorNombre: debounced || undefined, page, pageSize: PAGE_SIZE }),
    [debounced, page]
  )
  const { data, isLoading, isPlaceholderData, error, refetch } = useCompras(params)
  const createMutation = useCreateCompra()
  const removeMutation = useRemoveCompra()

  // Al eliminar lo último de una página se vuelve a la anterior, en vez de mostrar la lista vacía.
  const paginas = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1
  useEffect(() => {
    if (data && !isPlaceholderData && page > paginas) setPage(paginas)
  }, [data, isPlaceholderData, page, paginas])

  const cerrarFormulario = (): void => {
    setModalOpen(false)
    setFormSucio(false)
    setPreguntaDescarte(false)
    // El foco vuelve a donde estaba quien trabaja con el teclado.
    setTimeout(() => botonRegistrar.current?.focus())
  }

  // Escape, clic fuera, la X y Cancelar pasan por aquí: con datos escritos se pregunta antes de perderlos.
  const pedirCierre = (): void => {
    if (preguntaDescarte) setPreguntaDescarte(false)
    else if (formSucio) setPreguntaDescarte(true)
    else cerrarFormulario()
  }

  const handleSubmit = (values: FacturaCompraFormValues): void => {
    createMutation.mutate(values, { onSuccess: cerrarFormulario })
  }

  const columns: Column<FacturaCompraDTO>[] = [
    {
      header: 'Proveedor',
      key: 'proveedor',
      render: (c) => <span className="font-medium">{c.proveedorNombre}</span>
    },
    { header: 'N.º factura', key: 'numeroFactura', className: 'whitespace-nowrap', render: (c) => c.numeroFactura ?? '—' },
    { header: 'Fecha', key: 'fecha', className: 'whitespace-nowrap', render: (c) => formatDate(c.fecha) },
    {
      header: 'Método',
      key: 'metodoPago',
      render: (c) => (c.metodoPago ? METODO_PAGO_COMPRA[c.metodoPago] : '—')
    },
    {
      header: 'Total',
      key: 'total',
      className: 'whitespace-nowrap text-right tabular-nums',
      render: (c) => <span className="font-medium">{formatCurrency(c.total)}</span>
    },
    {
      header: '',
      key: 'acciones',
      className: 'text-right',
      render: (c) => (
        <div className="flex justify-end gap-1">
          <button
            type="button"
            onClick={() => setDetalle(c)}
            className={`${ACCION} text-slate-500 hover:bg-slate-100 focus-visible:ring-primary-400 dark:text-slate-400 dark:hover:bg-slate-800`}
            title="Ver detalle"
            aria-label={`Ver ${describir(c)}`}
          >
            <Eye className="h-4 w-4" />
          </button>
          {puedeEliminar && (
            <button
              type="button"
              onClick={() => setToDelete(c)}
              className={`${ACCION} text-red-600 hover:bg-red-50 focus-visible:ring-red-400 dark:text-red-400 dark:hover:bg-red-950/40`}
              title="Eliminar"
              aria-label={`Eliminar ${describir(c)}`}
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      )
    }
  ]

  return (
    <div>
      <PageHeader
        title="Compras a proveedores"
        description="Registra las facturas de compra recibidas de tus proveedores."
        actions={puedeCrear ? (
          <Button ref={botonRegistrar} onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" /> Registrar compra
          </Button>
        ) : undefined}
      />

      <Card>
        <SearchInput
          aria-label="Buscar por proveedor"
          placeholder="Buscar por proveedor…"
          value={proveedorNombre}
          onChange={(e) => {
            setProveedorNombre(e.target.value)
            setPage(1)
          }}
          className="mb-4 max-w-md"
        />

        {error && !data ? (
          <ErrorState
            title="No se pudieron cargar las compras"
            description={error instanceof Error ? error.message : undefined}
            onRetry={() => refetch()}
          />
        ) : (
          <Table
            columns={columns}
            data={data?.data ?? []}
            rowKey={(c) => c.id}
            loading={isLoading}
            emptyTitle={debounced ? `Sin resultados para "${debounced}"` : 'No hay compras registradas'}
            emptyDescription={
              debounced
                ? 'Revisa el nombre del proveedor o borra la búsqueda.'
                : puedeCrear
                  ? 'Registra tu primera factura de compra a un proveedor.'
                  : 'Cuando se registre una compra, aparecerá aquí.'
            }
            emptyIcon={<ShoppingBag className="h-6 w-6" />}
          />
        )}

        {data && <Pagination page={page} pageSize={PAGE_SIZE} total={data.total} onPageChange={setPage} />}
      </Card>

      <Modal open={modalOpen} title="Registrar compra" onClose={pedirCierre} size="lg">
        <CompraForm
          loading={createMutation.isPending}
          onSubmit={handleSubmit}
          onCancel={pedirCierre}
          onDirtyChange={setFormSucio}
          preguntaDescarte={preguntaDescarte}
          onSeguirEditando={() => setPreguntaDescarte(false)}
          onDescartar={cerrarFormulario}
        />
      </Modal>

      <CompraDetalleModal compra={detalle} onClose={() => setDetalle(null)} />

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Eliminar compra"
        message={
          toDelete
            ? `Se eliminará ${describir(toDelete)} por ${formatCurrency(toDelete.total)}. Esta acción no se puede deshacer.`
            : ''
        }
        confirmLabel="Eliminar"
        danger
        loading={removeMutation.isPending}
        onCancel={() => setToDelete(null)}
        onConfirm={() => {
          if (toDelete) removeMutation.mutate(toDelete.id, { onSuccess: () => setToDelete(null) })
        }}
      />
    </div>
  )
}
