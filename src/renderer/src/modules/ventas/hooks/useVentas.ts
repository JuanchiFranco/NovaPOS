import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { useCartStore } from '../../../shared/store/cart.store'
import type { VentaCreateInput, VentaListParams } from '@shared/types/requests'

export function useVentas(params: VentaListParams) {
  return useQuery({ queryKey: ['ventas', params], queryFn: () => window.api.ventas.list(params) })
}

export function useCreateVenta() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: VentaCreateInput) => window.api.ventas.create(input),
    onSuccess: () => {
      // Aquí y no en la página: el carrito ya vendido se vacía aunque se haya cambiado de pantalla.
      useCartStore.getState().clear()
      queryClient.invalidateQueries({ queryKey: ['ventas'] })
      // La próxima factura cambió: se muestra en Configuración y en el aviso de numeración.
      queryClient.invalidateQueries({ queryKey: ['configuracion'] })
      queryClient.invalidateQueries({ queryKey: ['productos'] })
      queryClient.invalidateQueries({ queryKey: ['facturas'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success('Venta registrada correctamente')
    },
    onError: (error: Error) => toast.error(error.message)
  })
}

export function useAnularVenta() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => window.api.ventas.anular(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ventas'] })
      queryClient.invalidateQueries({ queryKey: ['facturas'] })
      queryClient.invalidateQueries({ queryKey: ['productos'] })
      queryClient.invalidateQueries({ queryKey: ['inventario'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['reportes'] })
      toast.success('Venta anulada y stock devuelto')
    },
    onError: (error: Error) => toast.error(error.message)
  })
}
