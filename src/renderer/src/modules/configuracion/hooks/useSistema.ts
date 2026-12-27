import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { pedirRevisarNumeracion } from '../../../shared/lib/numeracion'

export function useBackups() {
  return useQuery({ queryKey: ['sistema', 'backups'], queryFn: () => window.api.sistema.listBackups() })
}

export function useImpresoras() {
  return useQuery({ queryKey: ['sistema', 'impresoras'], queryFn: () => window.api.sistema.listarImpresoras() })
}

export function useCrearBackup() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => window.api.sistema.backupNow(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sistema', 'backups'] })
      queryClient.invalidateQueries({ queryKey: ['sistema', 'copiaExterna'] })
      toast.success('Backup creado correctamente')
    },
    onError: (error: Error) => toast.error(error.message)
  })
}

/** `retry: false`: en la demo web no existe y la tarjeta simplemente no se muestra. */
export function useCopiaExterna(activa = true) {
  return useQuery({
    queryKey: ['sistema', 'copiaExterna'],
    queryFn: () => window.api.copiaExterna.estado(),
    enabled: activa,
    retry: false,
    refetchInterval: 1000 * 60 * 10
  })
}

export function useElegirCarpetaExterna() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => window.api.copiaExterna.elegirCarpeta(),
    onSuccess: (copia) => {
      if (!copia) return
      queryClient.setQueryData(['sistema', 'copiaExterna'], copia)
      queryClient.invalidateQueries({ queryKey: ['sistema', 'backups'] })
      if (copia.error) toast.error(copia.error)
      else toast.success('Copia guardada en la carpeta elegida')
    },
    onError: (error: Error) => toast.error(error.message)
  })
}

export function useRestaurarArchivo() {
  return useMutation({
    mutationFn: () => window.api.copiaExterna.restaurarArchivo(),
    onSuccess: (restaurado) => {
      if (!restaurado) return
      pedirRevisarNumeracion()
      toast.success('Copia restaurada. Vuelve a iniciar sesión.')
      setTimeout(() => window.location.reload(), 1500)
    },
    onError: (error: Error) => toast.error(error.message)
  })
}

export function useRestaurarBackup() {
  return useMutation({
    mutationFn: (fileName: string) => window.api.sistema.restoreBackup(fileName),
    onSuccess: () => {
      pedirRevisarNumeracion()
      toast.success('Backup restaurado. Vuelve a iniciar sesión.')
      // Recargar descarta los datos en pantalla, que son de la base anterior.
      setTimeout(() => window.location.reload(), 1500)
    },
    onError: (error: Error) => toast.error(error.message)
  })
}

export function useSetImpresora() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (nombre: string) => window.api.configuracion.setImpresora(nombre),
    onSuccess: (config) => {
      queryClient.setQueryData(['configuracion'], config)
      toast.success('Impresora predeterminada actualizada')
    },
    onError: (error: Error) => toast.error(error.message)
  })
}
