import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { clienteSchema, type ClienteFormValues } from '@shared/schemas/cliente.schema'
import type { ClienteDTO } from '@shared/types/dto'
import { Input } from '../../../shared/components/Input'
import { Button } from '../../../shared/components/Button'
import { PieFormulario } from '../../../shared/components/PieFormulario'
import { usePieFijo } from '../../../shared/hooks/usePieFijo'

interface ClienteFormProps {
  initialData?: ClienteDTO | null
  loading?: boolean
  onSubmit: (values: ClienteFormValues) => void
  onCancel: () => void
  onDirtyChange: (sucio: boolean) => void
  preguntaDescarte: boolean
  onSeguirEditando: () => void
  onDescartar: () => void
}

export function ClienteForm({
  initialData,
  loading,
  onSubmit,
  onCancel,
  onDirtyChange,
  preguntaDescarte,
  onSeguirEditando,
  onDescartar
}: ClienteFormProps): JSX.Element {
  const {
    register,
    handleSubmit,
    formState: { errors, isDirty }
  } = useForm<ClienteFormValues>({
    // Se envía lo escrito tal cual: el proceso principal distingue así un campo vaciado de uno que no cambió.
    resolver: zodResolver(clienteSchema, undefined, { raw: true }),
    defaultValues: {
      nombre: initialData?.nombre ?? '',
      telefono: initialData?.telefono ?? '',
      direccion: initialData?.direccion ?? ''
    }
  })
  const { pie, alEnfocar } = usePieFijo(preguntaDescarte)

  useEffect(() => onDirtyChange(isDirty), [isDirty, onDirtyChange])

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <div className="space-y-4" onFocus={alEnfocar}>
        <Input autoFocus label="Nombre completo *" maxLength={120} error={errors.nombre?.message} {...register('nombre')} />
        <Input label="Teléfono" type="tel" maxLength={30} error={errors.telefono?.message} {...register('telefono')} />
        <Input label="Dirección" maxLength={200} error={errors.direccion?.message} {...register('direccion')} />
      </div>

      <PieFormulario
        ref={pie}
        preguntaDescarte={preguntaDescarte}
        pregunta="¿Descartar los cambios? El cliente no se ha guardado."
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
