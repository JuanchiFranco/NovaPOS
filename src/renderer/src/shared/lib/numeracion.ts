/** Fuera de la base, que se acaba de reemplazar, y hasta que alguien lo atienda aunque se cierre TramaPOS. */
const CLAVE = 'revisar-numeracion'

export const pedirRevisarNumeracion = (): void => window.localStorage.setItem(CLAVE, '1')
export const numeracionPorRevisar = (): boolean => window.localStorage.getItem(CLAVE) !== null
export const numeracionRevisada = (): void => window.localStorage.removeItem(CLAVE)
