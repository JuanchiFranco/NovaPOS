import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Image as ImageIcon, Save } from 'lucide-react'
import { numeroDeFactura } from '@shared/factura'
import { configuracionSchema, type ConfiguracionFormValues } from '@shared/schemas/configuracion.schema'
import { PageHeader } from '../../../shared/components/PageHeader'
import { Card } from '../../../shared/components/Card'
import { Input } from '../../../shared/components/Input'
import { TextArea } from '../../../shared/components/TextArea'
import { Button } from '../../../shared/components/Button'
import { Spinner } from '../../../shared/components/Spinner'
import { ErrorState } from '../../../shared/components/ErrorState'
import { useConfiguracion, useSeleccionarLogo, useUpdateConfiguracion } from '../hooks/useConfiguracion'
import { useSessionStore } from '../../../shared/store/session.store'
import { CambiarPasswordCard } from '../../auth/components/CambiarPasswordCard'
import { usePermiso } from '../../../shared/hooks/usePermiso'
import { UsuariosTab } from '../../usuarios/components/UsuariosTab'
import { RolesTab } from '../../roles/components/RolesTab'
import { SistemaTab } from '../components/SistemaTab'

type Tab = 'general' | 'usuarios' | 'roles' | 'sistema'

export default function ConfiguracionPage(): JSX.Element {
  const usuario = useSessionStore((s) => s.usuario)
  const esAdmin = usuario?.esAdministrador ?? false
  const puedeEditarConfig = usePermiso('configuracion.editar')
  const puedeUsuarios = usePermiso('usuarios.gestionar')
  const puedeBackups = usePermiso('sistema.backups')
  // Los avisos llevan directo a su pestaña.
  const [parametros] = useSearchParams()
  const [tab, setTab] = useState<Tab>(parametros.get('pestana') === 'sistema' ? 'sistema' : 'general')
  useEffect(() => {
    const pestana = parametros.get('pestana')
    if (pestana === 'sistema' || pestana === 'general') setTab(pestana)
  }, [parametros])

  const { data: config, isLoading, isError, error, refetch } = useConfiguracion()
  const updateMutation = useUpdateConfiguracion()
  const logoMutation = useSeleccionarLogo()

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isDirty }
  } = useForm<ConfiguracionFormValues>({
    // Se envía lo escrito tal cual: el proceso principal distingue así un campo vaciado de uno que no cambió.
    resolver: zodResolver(configuracionSchema, undefined, { raw: true })
  })

  useEffect(() => {
    if (config) {
      reset({
        nombreComercial: config.nombreComercial,
        eslogan: config.eslogan ?? '',
        mensajePie: config.mensajePie ?? '',
        nit: config.nit ?? '',
        direccion: config.direccion ?? '',
        telefono: config.telefono ?? '',
        correo: config.correo ?? '',
        porcentajeIva: config.porcentajeIva,
        moneda: config.moneda,
        simboloMoneda: config.simboloMoneda,
        prefijoFactura: config.prefijoFactura,
        numeroInicialFactura: config.numeroInicialFactura
      })
    }
  }, [config, reset])

  if (isLoading) return <Spinner />
  if (isError || !config) {
    return (
      <ErrorState
        title="No se pudo cargar la configuración"
        description={error instanceof Error ? error.message : undefined}
        onRetry={() => refetch()}
      />
    )
  }

  // Cambiar el prefijo empieza otra numeración: se muestra cuál será antes de guardar.
  const prefijo = String(watch('prefijoFactura') ?? '').trim()
  const numeroInicial = Number(watch('numeroInicialFactura'))
  const proxima =
    prefijo && prefijo !== config.prefijoFactura && numeroInicial >= 1
      ? `Al guardar empieza otra numeración: la próxima factura será la ${numeroDeFactura(prefijo, numeroInicial)}.`
      : `Próxima factura a emitir: ${numeroDeFactura(config.prefijoFactura, config.siguienteNumeroFactura)}. Para continuar otra numeración, escribe aquí el número que sigue.`

  const onSubmit = (values: ConfiguracionFormValues): void => {
    updateMutation.mutate(values)
  }

  return (
    <div>
      <PageHeader title="Configuración" description="Datos del negocio, usuarios y mantenimiento del sistema." />

      <div className="mb-6 flex gap-2">
        <button
          onClick={() => setTab('general')}
          className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
            tab === 'general' ? 'bg-primary-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
          }`}
        >
          General
        </button>
        {puedeUsuarios && (
          <button
            onClick={() => setTab('usuarios')}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
              tab === 'usuarios' ? 'bg-primary-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            Usuarios
          </button>
        )}
        {esAdmin && (
          <button
            onClick={() => setTab('roles')}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
              tab === 'roles' ? 'bg-primary-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            Roles
          </button>
        )}
        {puedeBackups && (
          <button
            onClick={() => setTab('sistema')}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
              tab === 'sistema' ? 'bg-primary-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            Sistema
          </button>
        )}
      </div>

      {tab === 'general' && !puedeEditarConfig && (
        <div className="max-w-md">
          <CambiarPasswordCard />
        </div>
      )}

      {tab === 'general' && puedeEditarConfig && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <form onSubmit={handleSubmit(onSubmit)} className="lg:col-span-2">
          <Card className="space-y-4">
            <h2 className="font-medium text-slate-800 dark:text-slate-200">Información del negocio</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input label="Nombre comercial" error={errors.nombreComercial?.message} {...register('nombreComercial')} />
              <Input label="NIT" error={errors.nit?.message} {...register('nit')} />
              <Input label="Teléfono" error={errors.telefono?.message} {...register('telefono')} />
              <Input label="Correo" type="email" error={errors.correo?.message} {...register('correo')} />
              <Input
                label="Dirección"
                className="sm:col-span-2"
                error={errors.direccion?.message}
                {...register('direccion')}
              />
              <Input
                label="Eslogan"
                hint="Aparece debajo del nombre en la factura. Ej: Venta de papelería y útiles escolares"
                className="sm:col-span-2"
                error={errors.eslogan?.message}
                {...register('eslogan')}
              />
              <TextArea
                label="Mensaje de pie de factura"
                hint="Texto de despedida o invitación que aparece al final de la factura."
                rows={3}
                className="sm:col-span-2"
                error={errors.mensajePie?.message}
                {...register('mensajePie')}
              />
            </div>

            <h2 className="pt-2 font-medium text-slate-800 dark:text-slate-200">Facturación</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input label="Moneda (ISO)" error={errors.moneda?.message} {...register('moneda')} />
              <Input label="Símbolo de moneda" error={errors.simboloMoneda?.message} {...register('simboloMoneda')} />
              <Input
                label="IVA incluido en los precios (%)"
                type="number"
                step="0.01"
                hint="Los precios de venta ya incluyen IVA; este % solo se desglosa en la factura. Usa 0 si no discriminas IVA."
                error={errors.porcentajeIva?.message}
                {...register('porcentajeIva')}
              />
              <Input label="Prefijo de factura" error={errors.prefijoFactura?.message} {...register('prefijoFactura')} />
              <Input
                label="Número inicial de factura"
                type="number"
                hint={proxima}
                error={errors.numeroInicialFactura?.message}
                {...register('numeroInicialFactura')}
              />
            </div>

            <div className="flex justify-end pt-2">
              <Button type="submit" loading={updateMutation.isPending} disabled={!isDirty}>
                <Save className="h-4 w-4" /> Guardar cambios
              </Button>
            </div>
          </Card>
          </form>

          <div className="space-y-6">
            <Card className="space-y-4">
              <h2 className="font-medium text-slate-800 dark:text-slate-200">Logo del negocio</h2>
              <div className="flex h-32 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50">
                {config.logoDataUrl ? (
                  <img src={config.logoDataUrl} alt="Logo" className="max-h-28 max-w-full object-contain" />
                ) : (
                  <ImageIcon className="h-8 w-8 text-slate-300" />
                )}
              </div>
              <Button
                type="button"
                variant="secondary"
                className="w-full"
                loading={logoMutation.isPending}
                onClick={() => logoMutation.mutate()}
              >
                Seleccionar logo…
              </Button>
              <p className="text-xs text-slate-400">
                Se usará en la cabecera de las facturas impresas y exportadas a PDF.
              </p>
            </Card>

            <CambiarPasswordCard />
          </div>
        </div>
      )}

      {tab === 'usuarios' && puedeUsuarios && <UsuariosTab />}
      {tab === 'roles' && esAdmin && <RolesTab />}
      {tab === 'sistema' && puedeBackups && <SistemaTab />}
    </div>
  )
}
