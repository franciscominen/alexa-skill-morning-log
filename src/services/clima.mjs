import { CIUDAD, ZONA_HORARIA } from '../config.mjs'

const URL_API = 'https://api.open-meteo.com/v1/forecast'

/**
 * Codigos WMO -> descripcion en espanol neutro.
 * Fuente: tabla oficial de Open-Meteo ("WMO Weather interpretation codes").
 * Es una descripcion para voz, no una traduccion literal.
 */
const CONDICIONES = {
  0: 'cielo despejado',
  1: 'casi despejado',
  2: 'parcialmente nublado',
  3: 'cielo cubierto',
  45: 'niebla',
  48: 'niebla con escarcha',
  51: 'llovizna leve',
  53: 'llovizna',
  55: 'llovizna intensa',
  56: 'llovizna helada',
  57: 'llovizna helada intensa',
  61: 'lluvia leve',
  63: 'lluvia moderada',
  65: 'lluvia fuerte',
  66: 'lluvia helada',
  67: 'lluvia helada intensa',
  71: 'nieve leve',
  73: 'nieve',
  75: 'nieve intensa',
  77: 'aguanieve',
  80: 'chaparrones leves',
  81: 'chaparrones',
  82: 'chaparrones fuertes',
  85: 'chaparrones de nieve',
  86: 'chaparrones de nieve intensos',
  95: 'tormenta',
  96: 'tormenta con granizo',
  99: 'tormenta con granizo fuerte',
}

export function describirCondicion(codigo) {
  return CONDICIONES[codigo] ?? null
}

/** Franjas del dia que usa la voz para ubicar la lluvia y el refresco nocturno. */
const FRANJAS = {
  manana: [7, 12],
  tarde: [13, 18],
  noche: [19, 23],
}

const maximo = (valores) => (valores.length ? Math.max(...valores) : null)
const minimo = (valores) => (valores.length ? Math.min(...valores) : null)

/** Hora local (0-23) de un timestamp de Open-Meteo: "2026-12-11T08:00". */
const horaDe = (marca) => Number(String(marca).slice(11, 13))

/**
 * Resume el detalle horario en las franjas que la voz necesita.
 *
 * Devuelve null si el detalle viene incompleto: es preferible una frase con los
 * datos diarios que afirmar "llueve a la tarde" con media serie.
 */
function resumirFranjas(horario) {
  const tiempos = horario?.time
  const temperaturas = horario?.temperature_2m
  const lluvias = horario?.precipitation_probability
  if (!Array.isArray(tiempos) || !Array.isArray(temperaturas)) return null

  /** hora -> { temperatura, lluvia } */
  const porHora = new Map()
  tiempos.forEach((marca, indice) => {
    const hora = horaDe(marca)
    if (!Number.isInteger(hora) || hora < 0 || hora > 23) return
    porHora.set(hora, {
      temperatura: temperaturas[indice],
      lluvia: lluvias?.[indice] ?? null,
    })
  })
  if (porHora.size < 12) return null

  const valores = (desde, hasta, campo) => {
    const encontrados = []
    for (let hora = desde; hora <= hasta; hora++) {
      const valor = porHora.get(hora)?.[campo]
      if (typeof valor === 'number') encontrados.push(valor)
    }
    return encontrados
  }

  return {
    temperaturaTarde: maximo(valores(...FRANJAS.tarde, 'temperatura')),
    temperaturaNoche: minimo(valores(...FRANJAS.noche, 'temperatura')),
    lluvia: {
      manana: maximo(valores(...FRANJAS.manana, 'lluvia')),
      tarde: maximo(valores(...FRANJAS.tarde, 'lluvia')),
      noche: maximo(valores(...FRANJAS.noche, 'lluvia')),
    },
  }
}

/**
 * Clima de hoy en Santa Fe. Devuelve datos crudos ya normalizados; la redaccion
 * vive en src/lib/clima-voz.mjs para que otros consumidores (APL, tests) usen
 * los numeros sin depender del texto.
 *
 * Ademas del resumen diario se pide el detalle horario: con el solo se puede
 * decir "va a llover todo el dia" o "a la noche refresca" sin mentir.
 *
 * @param {{ fetchImpl?: typeof fetch, timeoutMs?: number }} [opciones]
 * @returns {Promise<{
 *   temperatura: number, sensacion: number, maxima: number|null, minima: number|null,
 *   probabilidadLluvia: number|null, condicion: string|null,
 *   codigoDia: number|null, condicionDia: string|null,
 *   franjas: {
 *     temperaturaTarde: number|null, temperaturaNoche: number|null,
 *     lluvia: { manana: number|null, tarde: number|null, noche: number|null }
 *   } | null
 * }>}
 */
export async function obtenerClimaHoy({ fetchImpl = fetch, timeoutMs = 4000 } = {}) {
  const url = new URL(URL_API)
  url.searchParams.set('latitude', CIUDAD.latitud)
  url.searchParams.set('longitude', CIUDAD.longitud)
  url.searchParams.set(
    'current',
    'temperature_2m,apparent_temperature,weather_code',
  )
  url.searchParams.set(
    'daily',
    'temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code',
  )
  url.searchParams.set('hourly', 'temperature_2m,precipitation_probability')
  url.searchParams.set('timezone', ZONA_HORARIA)
  url.searchParams.set('forecast_days', '1')

  const respuesta = await fetchImpl(url, { signal: AbortSignal.timeout(timeoutMs) })
  if (!respuesta.ok) {
    throw new Error(`open-meteo respondio ${respuesta.status}`)
  }

  const datos = await respuesta.json()
  const actual = datos?.current
  const diario = datos?.daily
  const horario = datos?.hourly

  if (typeof actual?.temperature_2m !== 'number') {
    throw new Error('open-meteo sin temperatura actual')
  }

  const max = diario?.temperature_2m_max?.[0]
  const min = diario?.temperature_2m_min?.[0]
  const lluvia = diario?.precipitation_probability_max?.[0]
  const codigoDia = typeof diario?.weather_code?.[0] === 'number' ? diario.weather_code[0] : null

  return {
    temperatura: Math.round(actual.temperature_2m),
    sensacion:
      typeof actual.apparent_temperature === 'number'
        ? Math.round(actual.apparent_temperature)
        : null,
    maxima: typeof max === 'number' ? Math.round(max) : null,
    minima: typeof min === 'number' ? Math.round(min) : null,
    probabilidadLluvia: typeof lluvia === 'number' ? Math.round(lluvia) : null,
    condicion: describirCondicion(actual.weather_code),
    codigoDia,
    condicionDia: describirCondicion(codigoDia),
    franjas: resumirFranjas(horario),
  }
}
