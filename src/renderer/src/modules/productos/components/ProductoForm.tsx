import { KeyboardEvent, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { productoSchema, type ProductoFormValues } from '@shared/schemas/producto.schema'
import type { CategoriaDTO, ProductoDTO } from '@shared/types/dto'
import { Input } from '../../../shared/components/Input'
import { Select } from '../../../shared/components/Select'
import { TextArea } from '../../../shared/components/TextArea'
import { Button } from '../../../shared/components/Button'
import { PieFormulario } from '../../../shared/components/PieFormulario'
import { usePermiso } from '../../../shared/hooks/usePermiso'
import { usePieFijo } from '../../../shared/hooks/usePieFijo'

interface ProductoFormProps {
  initialData?: ProductoDTO | null
  categorias: CategoriaDTO[]
  loading?: boolean
  onSubmit: (values: ProductoFormValues) => void
  onCancel: () => void
  onDirtyChange: (sucio: boolean) => void
  preguntaDescarte: boolean
  onSeguirEditando: () => void
  onDescartar: () => void
}

/** Atributos de un campo numérico: al entrar se reemplaza el valor, y la rueda del ratón no lo cambia. */
const NUMERO = {
  type: 'number',
  min: 0,
  onFocus: (e: React.FocusEvent<HTMLInputElement>) => e.target.select(),
  onWheel: (e: React.WheelEvent<HTMLInputElement>) => e.currentTarget.blur()
} as const

export function ProductoForm({
  initialData,
  categorias,
  loading,
  onSubmit,
  onCancel,
  onDirtyChange,
  preguntaDescarte,
  onSeguirEditando,
  onDescartar
}: ProductoFormProps): JSX.Element {
  // Al editar, solo quien tenga el permiso "productos.precios" cambia precios y stock (el backend también lo exige).
  const puedeCambiarPrecios = usePermiso('productos.precios')
  const bloqueado = Boolean(initialData) && !puedeCambiarPrecios
  const bloqueo = { readOnly: bloqueado, className: bloqueado ? '[&_input]:opacity-60' : '' }
  const {
    register,
    handleSubmit,
    setFocus,
    formState: { errors, isDirty }
  } = useForm<ProductoFormValues>({
    // Se envía lo escrito tal cual: el proceso principal distingue así un campo vaciado de uno que no cambió.
    resolver: zodResolver(productoSchema, undefined, { raw: true }),
    defaultValues: {
      codigo: initialData?.codigo ?? '',
      nombre: initialData?.nombre ?? '',
      categoriaId: initialData?.categoriaId ?? undefined,
      categoriaNombre: '',
      precioCompra: initialData?.precioCompra ?? 0,
      precioVenta: initialData?.precioVenta ?? 0,
      precioMayorista: initialData?.precioMayorista ?? null,
      stock: initialData?.stock ?? 0,
      stockMinimo: initialData?.stockMinimo ?? 5,
      descripcion: initialData?.descripcion ?? ''
    }
  })
  const { pie, alEnfocar } = usePieFijo(preguntaDescarte)

  useEffect(() => onDirtyChange(isDirty), [isDirty, onDirtyChange])

  // Un lector de códigos de barras termina con Enter: pasa al nombre en vez de guardar a medias.
  const alPulsarEnCodigo = (e: KeyboardEvent<HTMLInputElement>): void => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    setFocus('nombre')
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="space-y-4" onFocus={alEnfocar}>
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-4">
          <Input
            autoFocus={!initialData}
            label="Código *"
            maxLength={50}
            onKeyDown={alPulsarEnCodigo}
            error={errors.codigo?.message}
            {...register('codigo')}
          />
          <Input
            autoFocus={Boolean(initialData)}
            label="Nombre *"
            maxLength={150}
            error={errors.nombre?.message}
            {...register('nombre')}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Select
            label="Categoría"
            {...register('categoriaId', { setValueAs: (v) => (v ? Number(v) : null) })}
          >
            <option value="">Sin categoría</option>
            {categorias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </Select>
          <Input
            label="Nueva categoría (opcional)"
            placeholder="Ej: Bebidas"
            maxLength={80}
            hint="Si la escribes, se usa en lugar de la lista."
            {...register('categoriaNombre')}
          />
        </div>

        {bloqueado && (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No tienes permiso para modificar los precios ni el stock.
          </p>
        )}

        <div className="grid grid-cols-3 gap-4">
          <Input
            label="Precio de compra *"
            step="0.01"
            {...NUMERO}
            {...bloqueo}
            error={errors.precioCompra?.message}
            {...register('precioCompra')}
          />
          <Input
            label="Precio al detal *"
            step="0.01"
            {...NUMERO}
            {...bloqueo}
            error={errors.precioVenta?.message}
            {...register('precioVenta')}
          />
          <Input
            label="Precio al por mayor"
            step="0.01"
            {...NUMERO}
            {...bloqueo}
            hint="Déjalo vacío si no manejas precio mayorista para este producto"
            error={errors.precioMayorista?.message}
            {...register('precioMayorista')}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Input
            label="Stock actual *"
            {...NUMERO}
            {...bloqueo}
            hint={bloqueado ? 'Ajústalo desde Inventario' : undefined}
            error={errors.stock?.message}
            {...register('stock')}
          />
          <Input
            label="Stock mínimo *"
            {...NUMERO}
            hint="Se generará alerta bajo este valor"
            error={errors.stockMinimo?.message}
            {...register('stockMinimo')}
          />
        </div>

        <TextArea label="Descripción" maxLength={500} error={errors.descripcion?.message} {...register('descripcion')} />
      </div>

      <PieFormulario
        ref={pie}
        preguntaDescarte={preguntaDescarte}
        pregunta="¿Descartar los cambios? El producto no se ha guardado."
        onSeguirEditando={onSeguirEditando}
        onDescartar={onDescartar}
      >
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" loading={loading}>
          Guardar
        </Button>
      </PieFormulario>
    </form>
  )
}
