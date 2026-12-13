import { InputHTMLAttributes, useEffect, useState } from 'react'

interface CampoNumeroProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> {
  value: number
  onChange: (value: number) => void
  /** Valor con el que se muestra vacío (así no queda un "0" delante al escribir); null si nunca. */
  vacio?: number | null
}

/**
 * Campo numérico para cantidades y montos. Conserva lo que se está escribiendo (incluso vacío)
 * y solo informa números válidos; al salir vuelve a mostrar el valor real.
 */
export function CampoNumero({ value, onChange, vacio = 0, className = '', onBlur, ...props }: CampoNumeroProps): JSX.Element {
  const mostrar = (n: number): string => (n === vacio ? '' : String(n))
  const [texto, setTexto] = useState(() => mostrar(value))

  useEffect(() => {
    setTexto((actual) => (actual !== '' && Number(actual) === value ? actual : value === vacio ? '' : String(value)))
  }, [value, vacio])

  return (
    <input
      {...props}
      type="number"
      inputMode="decimal"
      value={texto}
      placeholder={vacio === null ? undefined : String(vacio)}
      className={`tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none ${className}`}
      onFocus={(e) => e.currentTarget.select()}
      // La rueda del ratón no debe cambiar un valor sin que el usuario lo note.
      onWheel={(e) => e.currentTarget.blur()}
      onChange={(e) => {
        setTexto(e.target.value)
        const numero = Number(e.target.value)
        if (e.target.value !== '' && Number.isFinite(numero)) onChange(Math.max(0, numero))
        else if (vacio === 0) onChange(0)
      }}
      onBlur={(e) => {
        setTexto(mostrar(value))
        onBlur?.(e)
      }}
    />
  )
}
