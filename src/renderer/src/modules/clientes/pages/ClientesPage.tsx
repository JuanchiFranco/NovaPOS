import { useEffect, useMemo, useRef, useState } from 'react'
import { Archive, Pencil, Plus, RotateCcw, Trash2, UserX } from 'lucide-react'
import type { ClienteDTO } from '@shared/types/dto'
import type { ClienteFormValues } from '@shared/schemas/cliente.schema'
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
import { BotonFiltro } from '../../../shared/components/BotonFiltro'
import { useDebounce } from '../../../shared/hooks/useDebounce'
import { useDescarte } from '../../../shared/hooks/useDescarte'
import { useCartStore } from '../../../shared/store/cart.store'
import {
  useClientes,
  useCreateCliente,
  useReactivarCliente,
  useRemoveCliente,
  useUpdateCliente
} from '../hooks/useClientes'
import { ClienteForm } from '../components/ClienteForm'

const PAGE_SIZE = 10

const ACCION = 'rounded-md p-2 focus-visible:outline-none focus-visible:ring-2 disabled:opacity-40'
const ACCION_NEUTRA = `${ACCION} text-slate-500 hover:bg-slate-100 focus-visible:ring-primary-400 dark:text-slate-400 dark:hover:bg-slate-800`

/** La venta en curso guarda una copia del cliente: se actualiza si cambia o desaparece aquí. */
function sincronizarCarrito(id: number, nombre: string | null): void {
  const carrito = useCartStore.getState()
  if (carrito.clienteId === id) carrito.setCliente(nombre === null ? null : id, nombre)
}

export default function ClientesPage(): JSX.Element {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [verInactivos, setVerInactivos] = useState(false)
  const debouncedSearch = useDebounce(search.trim(), 300)

  const puedeEditar = usePermiso('clientes.editar')
  const puedeEliminar = usePermiso('clientes.eliminar')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<ClienteDTO | null>(null)
  const [toDelete, setToDelete] = useState<ClienteDTO | null>(null)
  const origen = useRef<HTMLElement | null>(null)

  const params = useMemo(
    () => ({
      search: debouncedSearch,
      page,
      pageSize: PAGE_SIZE,
      estado: verInactivos ? ('inactivos' as const) : ('activos' as const)
    }),
    [debouncedSearch, page, verInactivos]
  )
  const { data, isLoading, isPlaceholderData, error, refetch } = useClientes(params)
  const createMutation = useCreateCliente()
  const updateMutation = useUpdateCliente()
  const removeMutation = useRemoveCliente()
  const reactivarMutation = useReactivarCliente()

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

  const abrirFormulario = (cliente: ClienteDTO | null): void => {
    origen.current = document.activeElement as HTMLElement | null
    setEditing(cliente)
    setModalOpen(true)
  }

  const handleSubmit = (values: ClienteFormValues): void => {
    if (editing) {
      updateMutation.mutate(
        { id: editing.id, input: values },
        {
          onSuccess: (cliente) => {
            sincronizarCarrito(cliente.id, cliente.nombre)
            descarte.cerrar()
          }
        }
      )
    } else {
      createMutation.mutate(values, { onSuccess: descarte.cerrar })
    }
  }

  const columns: Column<ClienteDTO>[] = [
    { header: 'Nombre', key: 'nombre', render: (c) => <span className="font-medium">{c.nombre}</span> },
    { header: 'Teléfono', key: 'telefono', className: 'whitespace-nowrap tabular-nums', render: (c) => c.telefono ?? '—' },
    { header: 'Dirección', key: 'direccion', render: (c) => c.direccion ?? '—' },
    {
      header: '',
      key: 'acciones',
      className: 'text-right',
      render: (c) => (
        <div className="flex justify-end gap-1">
          {puedeEditar && (
            <button
              type="button"
              onClick={() => abrirFormulario(c)}
              className={ACCION_NEUTRA}
              title="Editar"
              aria-label={`Editar ${c.nombre}`}
            >
              <Pencil className="h-4 w-4" />
            </button>
          )}
          {puedeEliminar && c.activo && (
            <button
              type="button"
              onClick={() => setToDelete(c)}
              className={`${ACCION} text-red-600 hover:bg-red-50 focus-visible:ring-red-400 dark:text-red-400 dark:hover:bg-red-950/40`}
              title="Eliminar"
              aria-label={`Eliminar ${c.nombre}`}
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
          {puedeEliminar && !c.activo && (
            <button
              type="button"
              onClick={() => reactivarMutation.mutate(c.id)}
              disabled={reactivarMutation.isPending}
              className={ACCION_NEUTRA}
              title="Reactivar"
              aria-label={`Reactivar ${c.nombre}`}
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          )}
        </div>
      )
    }
  ]

  const vacio = debouncedSearch
    ? { titulo: `Sin resultados para "${debouncedSearch}"`, detalle: 'Revisa el nombre o el teléfono.' }
    : verInactivos
      ? { titulo: 'No hay clientes inactivos', detalle: 'Aquí quedan los que se eliminan pero tienen ventas.' }
      : {
          titulo: 'No hay clientes',
          detalle: puedeEditar
            ? 'Registra tu primer cliente para empezar a facturar.'
            : 'Cuando se registre un cliente, aparecerá aquí.'
        }

  return (
    <div>
      <PageHeader
        title="Clientes"
        description="Gestiona la información de tus clientes."
        actions={puedeEditar ? (
          <Button onClick={() => abrirFormulario(null)}>
            <Plus className="h-4 w-4" /> Nuevo cliente
          </Button>
        ) : undefined}
      />

      <Card>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <SearchInput
            aria-label="Buscar por nombre o teléfono"
            placeholder="Buscar por nombre o teléfono…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            className="max-w-md flex-1"
          />
          <BotonFiltro
            presionado={verInactivos}
            onClick={() => {
              setVerInactivos((v) => !v)
              setPage(1)
            }}
          >
            <Archive className="h-4 w-4" /> Inactivos
          </BotonFiltro>
        </div>

        {error && !data ? (
          <ErrorState
            title="No se pudieron cargar los clientes"
            description={error instanceof Error ? error.message : undefined}
            onRetry={() => refetch()}
          />
        ) : (
          <Table
            columns={columns}
            data={data?.data ?? []}
            rowKey={(c) => c.id}
            loading={isLoading}
            emptyTitle={vacio.titulo}
            emptyDescription={vacio.detalle}
            emptyIcon={<UserX className="h-6 w-6" />}
          />
        )}

        {data && <Pagination page={page} pageSize={PAGE_SIZE} total={data.total} onPageChange={setPage} />}
      </Card>

      <Modal
        open={modalOpen}
        title={editing ? 'Editar cliente' : 'Nuevo cliente'}
        onClose={descarte.pedirCierre}
      >
        <ClienteForm
          initialData={editing}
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
        title="Eliminar cliente"
        message={
          toDelete
            ? `Se eliminará a "${toDelete.nombre}". Si ya tiene ventas no se borra: queda inactivo y puedes reactivarlo.`
            : ''
        }
        confirmLabel="Eliminar"
        danger
        loading={removeMutation.isPending}
        onCancel={() => setToDelete(null)}
        onConfirm={() => {
          if (!toDelete) return
          removeMutation.mutate(toDelete.id, {
            onSuccess: () => {
              sincronizarCarrito(toDelete.id, null)
              setToDelete(null)
            }
          })
        }}
      />
    </div>
  )
}
