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

/**
 * Clima de hoy en Santa Fe. Devuelve datos crudos ya normalizados; la redaccion
 * vive en src/lib/clima-voz.mjs para que otros consumidores (APL, tests) usen
 * los numeros sin depender del texto.
 *
 * @param {{ fetchImpl?: typeof fetch, timeoutMs?: number }} [opciones]
 * @returns {Promise<{
 *   temperatura: number, sensacion: number, maxima: number, minima: number,
 *   probabilidadLluvia: number|null, condicion: string|null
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
  url.searchParams.set('timezone', ZONA_HORARIA)
  url.searchParams.set('forecast_days', '1')

  const respuesta = await fetchImpl(url, { signal: AbortSignal.timeout(timeoutMs) })
  if (!respuesta.ok) {
    throw new Error(`open-meteo respondio ${respuesta.status}`)
  }

  const datos = await respuesta.json()
  const actual = datos?.current
  const diario = datos?.daily

  if (typeof actual?.temperature_2m !== 'number') {
    throw new Error('open-meteo sin temperatura actual')
  }

  const max = diario?.temperature_2m_max?.[0]
  const min = diario?.temperature_2m_min?.[0]
  const lluvia = diario?.precipitation_probability_max?.[0]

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
  }
}
