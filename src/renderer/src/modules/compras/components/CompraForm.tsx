import { KeyboardEvent, useEffect, useRef } from 'react'
import { useFieldArray, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Plus, Trash2 } from 'lucide-react'
import { claveDiaLocal } from '@shared/fechas'
import { facturaCompraSchema, type FacturaCompraFormValues } from '@shared/schemas/facturaCompra.schema'
import { Input } from '../../../shared/components/Input'
import { TextArea } from '../../../shared/components/TextArea'
import { Select } from '../../../shared/components/Select'
import { Button } from '../../../shared/components/Button'
import { formatCurrency } from '../../../shared/lib/format'
import { METODO_PAGO_COMPRA } from '../metodoPago'

interface CompraFormProps {
  loading?: boolean
  onSubmit: (values: FacturaCompraFormValues) => void
  onCancel: () => void
  onDirtyChange: (sucio: boolean) => void
  preguntaDescarte: boolean
  onSeguirEditando: () => void
  onDescartar: () => void
}

const emptyItem = { descripcion: '', cantidad: 1, valorUnitario: 0 }
const COLUMNAS = 'grid grid-cols-[minmax(0,1fr)_4.5rem_8rem_7rem_2.25rem] gap-2'
const NUMERO = 'input-base text-right tabular-nums'

export function CompraForm({
  loading,
  onSubmit,
  onCancel,
  onDirtyChange,
  preguntaDescarte,
  onSeguirEditando,
  onDescartar
}: CompraFormProps): JSX.Element {
  const {
    register,
    control,
    handleSubmit,
    watch,
    setFocus,
    formState: { errors, isDirty }
  } = useForm<FacturaCompraFormValues>({
    resolver: zodResolver(facturaCompraSchema),
    defaultValues: {
      proveedorNombre: '',
      numeroFactura: '',
      fecha: claveDiaLocal(new Date()),
      notas: '',
      items: [emptyItem]
    }
  })

  const { fields, append, remove } = useFieldArray({ control, name: 'items' })
  const items = watch('items')
  const subtotales = items.map((item) => (Number(item.cantidad) || 0) * (Number(item.valorUnitario) || 0))
  const total = subtotales.reduce((acc, s) => acc + s, 0)

  useEffect(() => onDirtyChange(isDirty), [isDirty, onDirtyChange])

  // Al decidir seguir editando, el cursor vuelve al campo donde estaba.
  const ultimoCampo = useRef<HTMLElement | null>(null)
  useEffect(() => {
    if (!preguntaDescarte) ultimoCampo.current?.focus()
  }, [preguntaDescarte])

  // El navegador da por visible un campo tapado por el pie fijo: se desplaza el diálogo lo que falte.
  const pie = useRef<HTMLDivElement>(null)
  const destapar = (campo: HTMLElement): void => {
    if (!pie.current) return
    const oculto = campo.getBoundingClientRect().bottom + 8 - pie.current.getBoundingClientRect().top
    if (oculto > 0) campo.closest('[role="dialog"]')?.scrollBy({ top: oculto })
  }

  // Enter en un ítem pasa al siguiente. Sin esto enviaba el formulario y guardaba la factura a medias.
  const alPulsarEnItem = (index: number) => (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    if (index < fields.length - 1) setFocus(`items.${index + 1}.descripcion`)
    else if (items[index].descripcion.trim()) append(emptyItem)
  }

  const numero = (index: number) => ({
    type: 'number',
    min: 0,
    onKeyDown: alPulsarEnItem(index),
    onFocus: (e: React.FocusEvent<HTMLInputElement>) => e.target.select(),
    // La rueda del ratón cambiaría el valor sin querer al desplazar el formulario.
    onWheel: (e: React.WheelEvent<HTMLInputElement>) => e.currentTarget.blur()
  })

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <div
        className="space-y-4"
        onFocus={(e) => {
          ultimoCampo.current = e.target as HTMLElement
          destapar(e.target as HTMLElement)
        }}
      >
        <div className="grid grid-cols-2 gap-4">
          <Input
            autoFocus
            label="Proveedor *"
            error={errors.proveedorNombre?.message}
            {...register('proveedorNombre')}
          />
          <Input
            label="N.º de factura del proveedor"
            error={errors.numeroFactura?.message}
            {...register('numeroFactura')}
          />
          <Input label="Fecha" type="date" error={errors.fecha?.message} {...register('fecha')} />
          <Select label="Método de pago" error={errors.metodoPago?.message} {...register('metodoPago')}>
            <option value="">Sin especificar</option>
            {Object.entries(METODO_PAGO_COMPRA).map(([valor, etiqueta]) => (
              <option key={valor} value={valor}>
                {etiqueta}
              </option>
            ))}
          </Select>
        </div>

        <fieldset>
          <div className="mb-2 flex items-center justify-between">
            <legend className="float-left text-sm font-medium text-slate-700 dark:text-slate-300">
              Ítems comprados
            </legend>
            <Button type="button" variant="secondary" size="sm" onClick={() => append(emptyItem)}>
              <Plus className="h-4 w-4" /> Agregar ítem
            </Button>
          </div>

          <div aria-hidden="true" className={`${COLUMNAS} mb-1 text-xs text-slate-500 dark:text-slate-400`}>
            <span>Descripción</span>
            <span className="text-right">Cant.</span>
            <span className="text-right">Valor unit.</span>
            <span className="text-right">Subtotal</span>
          </div>

          <div className="space-y-2">
            {fields.map((field, index) => {
              const fallos = errors.items?.[index]
              const mensaje = [
                fallos?.descripcion && 'Falta la descripción',
                fallos?.cantidad?.message,
                fallos?.valorUnitario?.message
              ]
                .filter(Boolean)
                .join(' · ')
              return (
                <div key={field.id}>
                  <div className={`${COLUMNAS} items-center`}>
                    <input
                      className={`input-base ${fallos?.descripcion ? 'input-error' : ''}`}
                      aria-label={`Descripción del ítem ${index + 1}`}
                      aria-invalid={Boolean(fallos?.descripcion)}
                      onKeyDown={alPulsarEnItem(index)}
                      {...register(`items.${index}.descripcion`)}
                    />
                    <input
                      className={`${NUMERO} ${fallos?.cantidad ? 'input-error' : ''}`}
                      aria-label={`Cantidad del ítem ${index + 1}`}
                      aria-invalid={Boolean(fallos?.cantidad)}
                      {...numero(index)}
                      {...register(`items.${index}.cantidad`)}
                    />
                    <input
                      className={`${NUMERO} ${fallos?.valorUnitario ? 'input-error' : ''}`}
                      aria-label={`Valor unitario del ítem ${index + 1}`}
                      aria-invalid={Boolean(fallos?.valorUnitario)}
                      step="0.01"
                      {...numero(index)}
                      {...register(`items.${index}.valorUnitario`)}
                    />
                    <span className="text-right text-sm tabular-nums text-slate-700 dark:text-slate-200">
                      {formatCurrency(subtotales[index] ?? 0)}
                    </span>
                    <button
                      type="button"
                      onClick={() => remove(index)}
                      disabled={fields.length === 1}
                      className="flex h-9 items-center justify-center rounded-md text-red-600 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 disabled:opacity-30 dark:text-red-400 dark:hover:bg-red-950/40"
                      title="Quitar ítem"
                      aria-label={`Quitar el ítem ${index + 1}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  {mensaje && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{mensaje}</p>}
                </div>
              )
            })}
          </div>
          {errors.items?.message && <p className="mt-1 text-xs text-red-500">{errors.items.message}</p>}
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Pulsa Enter para pasar al siguiente ítem.</p>
        </fieldset>

        <TextArea label="Notas" error={errors.notas?.message} {...register('notas')} />
      </div>

      {/* Fijo al pie: con muchos ítems el total y los botones siguen a la vista. */}
      <div ref={pie} className="sticky -bottom-6 -mx-6 -mb-6 mt-4 border-t border-slate-200 bg-white px-6 py-4 dark:border-slate-800 dark:bg-slate-900">
        {preguntaDescarte ? (
          <div key="pregunta" role="alert" className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              ¿Descartar lo que escribiste? La compra no se ha guardado.
            </p>
            <div className="flex gap-2">
              <Button type="button" variant="secondary" autoFocus onClick={onSeguirEditando}>
                Seguir editando
              </Button>
              <Button type="button" variant="danger" onClick={onDescartar}>
                Descartar
              </Button>
            </div>
          </div>
        ) : (
          <div key="pie" className="flex items-center justify-between gap-3">
            <p className="flex items-baseline gap-3 text-slate-900 dark:text-slate-100">
              <span className="text-sm font-medium">Total</span>
              <span className="text-xl font-semibold tabular-nums">{formatCurrency(total)}</span>
            </p>
            <div className="flex gap-2">
              <Button type="button" variant="secondary" onClick={onCancel}>
                Cancelar
              </Button>
              <Button type="submit" loading={loading}>
                Guardar
              </Button>
            </div>
          </div>
        )}
      </div>
    </form>
  )
}
