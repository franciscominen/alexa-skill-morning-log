import { NOMBRE, ZONA_HORARIA } from '../config.mjs'

/**
 * Saludo segun la hora en Santa Fe (no en la del servidor, que corre en UTC).
 * Mexicano y neutro a la vez (sin voseo); Alexa lee el resultado tal cual.
 * Se devuelve sin punto final: el Launch lo agrega y la pantalla lo usa como
 * titulo.
 */
export function saludoSegunHora(fecha = new Date()) {
  const hora = Number(
    new Intl.DateTimeFormat('es-AR', {
      hour: '2-digit',
      hourCycle: 'h23',
      timeZone: ZONA_HORARIA,
    }).format(fecha),
  )

  const momentoDelDia =
    hora >= 6 && hora < 13
      ? 'Buenos días'
      : hora >= 13 && hora < 21
        ? 'Buenas tardes'
        : 'Buenas noches'

  return `¿Qué onda, ${NOMBRE}? ${momentoDelDia}`
}
