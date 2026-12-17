import { CIUDAD } from '../config.mjs'

/**
 * La voz del clima: traduce datos a UNA idea util.
 *
 * Regla de diseno: maximo dos oraciones y ~20 palabras. Nada de porcentajes,
 * sensacion termica ni minima: el usuario quiere saber como es el dia, no el
 * parte meteorologico. Los numeros completos siguen en el servicio para la
 * pantalla (APL).
 */

/** Codigos WMO de lluvia (sin nieve ni niebla). */
const ES_LLUVIA = new Set([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82])

/** Codigos WMO de tormenta. */
const ES_TORMENTA = new Set([95, 96, 99])

/** A partir de aca afirmamos que llueve; entre posible y segura, "puede que". */
const PROB_SEGURA = 70
const PROB_POSIBLE = 40

/** Cuanto tiene que caer la noche para que valga la pena mencionarlo. */
const SALTO_NOCTURNO = 10

const BANDAS = [
  [34, 'muy caluroso'],
  [29, 'caluroso'],
  [24, 'agradable'],
  [18, 'fresco'],
  [12, 'frío'],
]

const veredictoTermico = (maxima) =>
  BANDAS.find(([desde]) => maxima >= desde)?.[1] ?? 'muy frío'

/** Adjetivos que si aportan cuando el cielo es el protagonista. */
const CIELO = new Map([
  ['cielo cubierto', 'nublado'],
  ['niebla', 'con niebla'],
  ['niebla con escarcha', 'con niebla y escarcha'],
])

/** Para el caso sin temperatura: "hay niebla" suena mejor que "hay cielo cubierto". */
const FENOMENO = new Map([
  ['cielo cubierto', 'está nublado'],
  ['niebla', 'hay niebla'],
  ['niebla con escarcha', 'hay niebla con escarcha'],
])

const MOMENTOS = [
  ['manana', 'por la mañana'],
  ['tarde', 'hacia la tarde'],
  ['noche', 'hacia la noche'],
]

/** "unos 30 grados", "un grado", "3 grados bajo cero". */
const aproximado = (numero) => {
  if (typeof numero !== 'number') return null
  if (numero < 0) return `${Math.abs(numero)} grados bajo cero`
  return numero === 1 ? 'un grado' : `unos ${numero} grados`
}

/**
 * Que tan fuerte es la lluvia segun el codigo del dia y la probabilidad.
 * El codigo solo alcanza para "puede que": indica que llovio en algun momento,
 * no que vaya a llover todo el dia.
 */
function nivelDeLluvia({ codigoDia, probabilidadLluvia }) {
  if (ES_TORMENTA.has(codigoDia)) return 'tormenta'
  if (typeof probabilidadLluvia !== 'number') {
    return ES_LLUVIA.has(codigoDia) ? 'posible' : null
  }
  if (probabilidadLluvia >= PROB_SEGURA) return 'segura'
  if (probabilidadLluvia >= PROB_POSIBLE) return 'posible'
  return ES_LLUVIA.has(codigoDia) ? 'posible' : null
}

/**
 * Ubica la lluvia en el dia. "todo el dia" solo con las tres franjas altas:
 * con una sola franja alta es mas honesto decir "hacia la tarde".
 */
function momentoDeLluvia(franjas, nivel) {
  const lluvia = franjas?.lluvia
  if (!lluvia) return null

  const conDato = MOMENTOS.filter(([clave]) => typeof lluvia[clave] === 'number')
  if (conDato.length === 0) return null

  const umbral = nivel === 'segura' ? 50 : PROB_POSIBLE
  const activos = conDato.filter(([clave]) => lluvia[clave] >= umbral)
  if (activos.length === 0) return null

  if (nivel === 'segura' && activos.length === 3) return 'todo el día'

  return activos.sort((a, b) => lluvia[b[0]] - lluvia[a[0]])[0][1]
}

/** La tarde y la noche vienen del detalle horario; sin el, no se afirma nada. */
const refrescaALaNoche = (franjas) =>
  typeof franjas?.temperaturaTarde === 'number' &&
  typeof franjas?.temperaturaNoche === 'number' &&
  franjas.temperaturaTarde - franjas.temperaturaNoche >= SALTO_NOCTURNO

/**
 * Convierte los datos del servicio de clima en una frase para voz.
 * Espanol neutro, sin voseo: esto lo lee Alexa, no el usuario.
 *
 * @param {Awaited<ReturnType<import('../services/clima.mjs').obtenerClimaHoy>>} clima
 */
export function fraseClima(clima) {
  const lugar = `Hoy en ${CIUDAD.nombre}`
  const temperatura = aproximado(clima.maxima)
  const franjas = clima.franjas ?? null
  const nivel = nivelDeLluvia(clima)

  if (nivel) {
    const momento = momentoDeLluvia(franjas, nivel)
    const cuando = momento ? ` ${momento}` : ' en algún momento del día'
    const lluvia =
      nivel === 'tormenta'
        ? `puede que haya tormenta${cuando}`
        : nivel === 'segura'
          ? `va a llover${cuando}`
          : `puede que llueva${cuando}`

    const cierre = temperatura ? `, ${temperatura}` : ''
    return `${lugar} ${lluvia}${cierre}.`
  }

  // Sin maxima no hay veredicto posible: al menos decimos el fenomeno.
  if (!temperatura) {
    const condicion = clima.condicionDia ?? clima.condicion
    if (!condicion) return `${lugar} no tiene pronóstico disponible.`
    return `${lugar} ${FENOMENO.get(condicion) ?? `hay ${condicion}`}.`
  }

  const cielo = CIELO.get(clima.condicionDia)
  const estado = `estará ${veredictoTermico(clima.maxima)}${cielo ? ` y ${cielo}` : ''}`
  let frase = `${lugar} ${estado}, ${temperatura}.`

  // Con lluvia ya hay un matiz; sumar otro convierte la frase en un parte.
  if (refrescaALaNoche(franjas)) frase += ' A la noche refresca.'

  return frase
}
