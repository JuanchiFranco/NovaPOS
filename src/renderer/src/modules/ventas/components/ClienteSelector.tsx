import { useCartStore } from '../../../shared/store/cart.store'
import { ClienteAutocomplete } from '../../../shared/components/ClienteAutocomplete'

export function ClienteSelector(): JSX.Element {
  const { clienteId, clienteNombre, setCliente } = useCartStore()
  return (
    <div className="min-w-[11rem] flex-1">
      <p className="mb-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">Cliente</p>
      <ClienteAutocomplete
        clienteId={clienteId}
        clienteNombre={clienteNombre}
        onChange={setCliente}
        placeholder="Buscar (opcional)"
        soloActivos
      />
    </div>
  )
}
