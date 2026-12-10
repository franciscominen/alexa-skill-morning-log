import { CIUDAD } from '../config.mjs'

const capitalizar = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1)

/** "29 grados" / "1 grado": la unidad solo se pronuncia una vez por frase. */
const grados = (n) => `${n} ${n === 1 ? 'grado' : 'grados'}`

const probabilidadLluvia = (lluvia) =>
  lluvia === 0
    ? 'sin probabilidad de lluvia'
    : `${lluvia} por ciento de probabilidad de lluvia`

/** Une condicion y lluvia sin que quede "con sin probabilidad". */
const fraseCondicionYLluvia = (condicion, lluvia) =>
  lluvia === 0
    ? `${capitalizar(condicion)}, sin probabilidad de lluvia.`
    : `${capitalizar(condicion)}, con ${probabilidadLluvia(lluvia)}.`

/**
 * Convierte los datos del servicio de clima en una frase para voz.
 * Espanol neutro, sin voseo: esto lo lee Alexa, no el usuario.
 *
 * @param {Awaited<ReturnType<import('../services/clima.mjs').obtenerClimaHoy>>} clima
 */
export function fraseClima(clima) {
  const partes = []

  // La unidad va solo en la primera temperatura: "29 grados, con una máxima de 30".
  let principal = `En ${CIUDAD.nombre} hay ${grados(clima.temperatura)} ahora`
  if (clima.maxima !== null && clima.minima !== null) {
    principal += `, con una máxima de ${clima.maxima} y una mínima de ${clima.minima}`
  }
  // La sensacion solo se menciona cuando aporta: si es casi igual, es ruido.
  if (clima.sensacion !== null && Math.abs(clima.sensacion - clima.temperatura) >= 3) {
    principal += `, y una sensación de ${grados(clima.sensacion)}`
  }
  partes.push(`${principal}.`)

  const { condicion, probabilidadLluvia: lluvia } = clima
  if (condicion && lluvia !== null) {
    partes.push(fraseCondicionYLluvia(condicion, lluvia))
  } else if (condicion) {
    partes.push(`${capitalizar(condicion)}.`)
  } else if (lluvia !== null) {
    partes.push(`${capitalizar(probabilidadLluvia(lluvia))}.`)
  }

  return partes.join(' ')
}
