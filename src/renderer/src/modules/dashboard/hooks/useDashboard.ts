import { useQuery } from '@tanstack/react-query'

export function useDashboard() {
  return useQuery({
    queryKey: ['dashboard'],
    queryFn: () => window.api.dashboard.resumen(),
    refetchInterval: 60_000,
    // Compras, ajustes de inventario y productos también cambian estas cifras: se piden de nuevo al entrar.
    refetchOnMount: 'always'
  })
}
