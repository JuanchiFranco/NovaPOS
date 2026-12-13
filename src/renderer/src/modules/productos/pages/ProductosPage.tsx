import { useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, Archive, Package, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react'
import type { ProductoDTO } from '@shared/types/dto'
import type { ProductoFormValues } from '@shared/schemas/producto.schema'
import { usePermiso } from '../../../shared/hooks/usePermiso'
import { PageHeader } from '../../../shared/components/PageHeader'
import { Card } from '../../../shared/components/Card'
import { SearchInput } from '../../../shared/components/SearchInput'
import { Button } from '../../../shared/components/Button'
import { Table, type Column } from '../../../shared/components/Table'
import { Pagination } from '../../../shared/components/Pagination'
import { Modal } from '../../../shared/components/Modal'
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog'
import { Badge } from '../../../shared/components/Badge'
import { ErrorState } from '../../../shared/components/ErrorState'
import { useDebounce } from '../../../shared/hooks/useDebounce'
import { useDescarte } from '../../../shared/hooks/useDescarte'
import { formatCurrency } from '../../../shared/lib/format'
import {
  useCategorias,
  useCreateProducto,
  useProductos,
  useReactivarProducto,
  useRemoveProducto,
  useUpdateProducto
} from '../hooks/useProductos'
import { ProductoForm } from '../components/ProductoForm'

const PAGE_SIZE = 10

const ACCION = 'rounded-md p-2 focus-visible:outline-none focus-visible:ring-2 disabled:opacity-40'
const ACCION_NEUTRA = `${ACCION} text-slate-500 hover:bg-slate-100 focus-visible:ring-primary-400 dark:text-slate-400 dark:hover:bg-slate-800`

const FILTRO =
  'flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-400 disabled:cursor-not-allowed disabled:opacity-40'
const FILTRO_APAGADO =
  'border-slate-300 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'

export default function ProductosPage(): JSX.Element {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [soloBajoStock, setSoloBajoStock] = useState(false)
  const [verInactivos, setVerInactivos] = useState(false)
  const debouncedSearch = useDebounce(search.trim(), 300)

  const puedeEditar = usePermiso('productos.editar')
  const puedeCrear = usePermiso('productos.precios')
  const puedeEliminar = usePermiso('productos.eliminar')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<ProductoDTO | null>(null)
  const [toDelete, setToDelete] = useState<ProductoDTO | null>(null)
  const origen = useRef<HTMLElement | null>(null)

  const params = useMemo(
    () => ({
      search: debouncedSearch,
      page,
      pageSize: PAGE_SIZE,
      soloBajoStock,
      estado: verInactivos ? ('inactivos' as const) : ('activos' as const)
    }),
    [debouncedSearch, page, soloBajoStock, verInactivos]
  )
  const { data, isLoading, isPlaceholderData, error, refetch } = useProductos(params)
  const { data: categorias = [] } = useCategorias()
  const createMutation = useCreateProducto()
  const updateMutation = useUpdateProducto()
  const removeMutation = useRemoveProducto()
  const reactivarMutation = useReactivarProducto()

  // Al quitar lo último de una página se vuelve a la anterior, en vez de mostrar la lista vacía.
  const paginas = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1
  useEffect(() => {
    if (data && !isPlaceholderData && page > paginas) setPage(paginas)
  }, [data, isPlaceholderData, page, paginas])

  const descarte = useDescarte(() => {
    setModalOpen(false)
    // El foco vuelve a donde estaba quien trabaja con el teclado.
    setTimeout(() => origen.current?.focus())
  })

  const abrirFormulario = (producto: ProductoDTO | null): void => {
    origen.current = document.activeElement as HTMLElement | null
    setEditing(producto)
    setModalOpen(true)
  }

  const handleSubmit = (values: ProductoFormValues): void => {
    if (editing) {
      updateMutation.mutate({ id: editing.id, input: values }, { onSuccess: descarte.cerrar })
    } else {
      createMutation.mutate(values, { onSuccess: descarte.cerrar })
    }
  }

  const columns: Column<ProductoDTO>[] = [
    {
      header: 'Código',
      key: 'codigo',
      className: 'whitespace-nowrap',
      render: (p) => <span className="font-mono text-xs">{p.codigo}</span>
    },
    {
      header: 'Nombre',
      key: 'nombre',
      // En ventanas angostas la categoría pasa bajo el nombre y el precio mayorista bajo el detal.
      render: (p) => (
        <>
          <span className="font-medium">{p.nombre}</span>
          <span className="block text-xs text-slate-500 dark:text-slate-400 xl:hidden">{p.categoriaNombre}</span>
        </>
      )
    },
    { header: 'Categoría', key: 'categoria', className: 'hidden xl:table-cell', render: (p) => p.categoriaNombre ?? '—' },
    {
      header: 'Precio detal',
      key: 'precioVenta',
      className: 'whitespace-nowrap text-right tabular-nums',
      render: (p) => (
        <>
          {formatCurrency(p.precioVenta)}
          {p.precioMayorista != null && (
            <span className="block text-xs text-slate-500 dark:text-slate-400 xl:hidden">
              Mayor {formatCurrency(p.precioMayorista)}
            </span>
          )}
        </>
      )
    },
    {
      header: 'Precio mayor',
      key: 'precioMayorista',
      className: 'hidden whitespace-nowrap text-right tabular-nums xl:table-cell',
      render: (p) => (p.precioMayorista != null ? formatCurrency(p.precioMayorista) : '—')
    },
    {
      header: 'Stock',
      key: 'stock',
      className: 'whitespace-nowrap tabular-nums',
      render: (p) => (
        <div className="flex items-center gap-2">
          <span>{p.stock}</span>
          {p.bajoStock && p.activo && (
            <Badge tone="red">
              <AlertTriangle className="mr-1 inline h-3 w-3" /> {p.stock === 0 ? 'Agotado' : 'Bajo'}
            </Badge>
          )}
        </div>
      )
    },
    {
      header: '',
      key: 'acciones',
      className: 'text-right',
      render: (p) => (
        <div className="flex justify-end gap-1">
          {puedeEditar && (
            <button
              type="button"
              onClick={() => abrirFormulario(p)}
              className={ACCION_NEUTRA}
              title="Editar"
              aria-label={`Editar ${p.nombre}`}
            >
              <Pencil className="h-4 w-4" />
            </button>
          )}
          {puedeEliminar && p.activo && (
            <button
              type="button"
              onClick={() => setToDelete(p)}
              className={`${ACCION} text-red-600 hover:bg-red-50 focus-visible:ring-red-400 dark:text-red-400 dark:hover:bg-red-950/40`}
              title="Eliminar"
              aria-label={`Eliminar ${p.nombre}`}
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
          {puedeEliminar && !p.activo && (
            <button
              type="button"
              onClick={() => reactivarMutation.mutate(p.id)}
              disabled={reactivarMutation.isPending}
              className={ACCION_NEUTRA}
              title="Reactivar"
              aria-label={`Reactivar ${p.nombre}`}
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          )}
        </div>
      )
    }
  ]

  const vacio = debouncedSearch
    ? { titulo: `Sin resultados para "${debouncedSearch}"`, detalle: 'Revisa el nombre o el código.' }
    : verInactivos
      ? { titulo: 'No hay productos inactivos', detalle: 'Aquí quedan los que se eliminan pero tienen historial.' }
      : soloBajoStock
        ? { titulo: 'Ningún producto con stock bajo', detalle: 'Todos están por encima de su mínimo.' }
        : {
            titulo: 'No hay productos',
            detalle: puedeCrear ? 'Agrega tu primer producto al catálogo.' : 'Cuando se cree un producto, aparecerá aquí.'
          }

  return (
    <div>
      <PageHeader
        title="Productos"
        description="Controla tu catálogo, precios e inventario."
        actions={puedeCrear ? (
          <Button onClick={() => abrirFormulario(null)}>
            <Plus className="h-4 w-4" /> Nuevo producto
          </Button>
        ) : undefined}
      />

      <Card>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <SearchInput
            aria-label="Buscar por nombre o código"
            placeholder="Buscar por nombre o código…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            className="max-w-md flex-1"
          />
          <button
            type="button"
            aria-pressed={soloBajoStock}
            disabled={verInactivos}
            onClick={() => {
              setSoloBajoStock((v) => !v)
              setPage(1)
            }}
            className={`${FILTRO} ${
              soloBajoStock
                ? 'border-red-300 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300'
                : FILTRO_APAGADO
            }`}
          >
            <AlertTriangle className="h-4 w-4" /> Bajo stock
          </button>
          <button
            type="button"
            aria-pressed={verInactivos}
            onClick={() => {
              setVerInactivos((v) => !v)
              setSoloBajoStock(false)
              setPage(1)
            }}
            className={`${FILTRO} ${
              verInactivos
                ? 'border-primary-300 bg-primary-50 text-primary-700 dark:border-primary-700 dark:bg-primary-900/30 dark:text-primary-300'
                : FILTRO_APAGADO
            }`}
          >
            <Archive className="h-4 w-4" /> Inactivos
          </button>
        </div>

        {error && !data ? (
          <ErrorState
            title="No se pudieron cargar los productos"
            description={error instanceof Error ? error.message : undefined}
            onRetry={() => refetch()}
          />
        ) : (
          <Table
            columns={columns}
            data={data?.data ?? []}
            rowKey={(p) => p.id}
            loading={isLoading}
            emptyTitle={vacio.titulo}
            emptyDescription={vacio.detalle}
            emptyIcon={<Package className="h-6 w-6" />}
          />
        )}

        {data && <Pagination page={page} pageSize={PAGE_SIZE} total={data.total} onPageChange={setPage} />}
      </Card>

      <Modal
        open={modalOpen}
        title={editing ? 'Editar producto' : 'Nuevo producto'}
        onClose={descarte.pedirCierre}
        size="lg"
      >
        <ProductoForm
          initialData={editing}
          categorias={categorias}
          loading={createMutation.isPending || updateMutation.isPending}
          onSubmit={handleSubmit}
          onCancel={descarte.pedirCierre}
          onDirtyChange={descarte.setSucio}
          preguntaDescarte={descarte.preguntando}
          onSeguirEditando={descarte.seguirEditando}
          onDescartar={descarte.cerrar}
        />
      </Modal>

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Eliminar producto"
        message={
          toDelete
            ? `Se eliminará "${toDelete.nombre}" (${toDelete.codigo}). Si ya tiene ventas o movimientos de inventario no se borra: queda inactivo y puedes reactivarlo.`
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
