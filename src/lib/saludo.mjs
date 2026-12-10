import { NOMBRE, ZONA_HORARIA } from '../config.mjs'

/**
 * Saludo segun la hora en Santa Fe (no en la del servidor, que corre en UTC).
 * Alexa lee el resultado, por eso es espanol neutro.
 */
export function saludoSegunHora(fecha = new Date()) {
  const hora = Number(
    new Intl.DateTimeFormat('es-AR', {
      hour: '2-digit',
      hourCycle: 'h23',
      timeZone: ZONA_HORARIA,
    }).format(fecha),
  )

  if (hora >= 6 && hora < 13) return `Buenos días, ${NOMBRE}`
  if (hora >= 13 && hora < 21) return `Buenas tardes, ${NOMBRE}`
  return `Buenas noches, ${NOMBRE}`
}
