import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

import { fraseClima } from '../src/lib/clima-voz.mjs'
import { obtenerClimaHoy } from '../src/services/clima.mjs'

const fixture = JSON.parse(
  await readFile(new URL('../fixtures/open-meteo-hoy.json', import.meta.url), 'utf8'),
)

const fetchFalso = async () => ({ ok: true, json: async () => fixture })

/** Clima minimo para probar la redaccion sin red. */
const clima = (extra) => ({
  temperatura: 20,
  sensacion: 20,
  maxima: 25,
  minima: 15,
  probabilidadLluvia: 0,
  condicion: 'cielo despejado',
  codigoDia: 0,
  condicionDia: 'cielo despejado',
  franjas: null,
  ...extra,
})

const franjas = (tarde, noche, lluvia = { manana: 0, tarde: 0, noche: 0 }) => ({
  temperaturaTarde: tarde,
  temperaturaNoche: noche,
  lluvia,
})

test('normaliza el resumen diario y las franjas horarias', async () => {
  const datos = await obtenerClimaHoy({ fetchImpl: fetchFalso })

  assert.equal(datos.maxima, Math.round(fixture.daily.temperature_2m_max[0]))
  assert.equal(datos.minima, Math.round(fixture.daily.temperature_2m_min[0]))
  assert.equal(datos.probabilidadLluvia, fixture.daily.precipitation_probability_max[0])
  assert.equal(datos.codigoDia, fixture.daily.weather_code[0])
  assert.equal(typeof datos.condicionDia, 'string')

  assert.ok(datos.franjas)
  assert.equal(typeof datos.franjas.temperaturaTarde, 'number')
  assert.equal(typeof datos.franjas.temperaturaNoche, 'number')
  for (const clave of ['manana', 'tarde', 'noche']) {
    assert.equal(typeof datos.franjas.lluvia[clave], 'number')
  }
})

test('sin detalle horario no inventa franjas', async () => {
  const sinHorario = { ...fixture, hourly: undefined }
  const datos = await obtenerClimaHoy({ fetchImpl: async () => ({ ok: true, json: async () => sinHorario }) })
  assert.equal(datos.franjas, null)
})

test('dia caluroso y seco: veredicto y un solo numero', () => {
  assert.equal(
    fraseClima(clima({ maxima: 31, minima: 18 })),
    'Hoy en Santa Fe estará caluroso, unos 31 grados.',
  )
})

test('bandas termicas', () => {
  const casos = [
    [36, 'muy caluroso'],
    [29, 'caluroso'],
    [24, 'agradable'],
    [18, 'fresco'],
    [12, 'frío'],
    [4, 'muy frío'],
  ]
  for (const [maxima, esperado] of casos) {
    assert.equal(
      fraseClima(clima({ maxima })),
      `Hoy en Santa Fe estará ${esperado}, unos ${maxima} grados.`,
    )
  }
})

test('lluvia segura todo el dia', () => {
  const frase = fraseClima(
    clima({
      maxima: 19,
      probabilidadLluvia: 85,
      codigoDia: 63,
      condicionDia: 'lluvia moderada',
      franjas: franjas(19, 15, { manana: 80, tarde: 90, noche: 70 }),
    }),
  )
  assert.equal(frase, 'Hoy en Santa Fe va a llover todo el día, unos 19 grados.')
})

test('lluvia segura en una franja: la ubica', () => {
  const frase = fraseClima(
    clima({
      maxima: 26,
      probabilidadLluvia: 75,
      codigoDia: 81,
      condicionDia: 'chaparrones',
      franjas: franjas(26, 20, { manana: 10, tarde: 80, noche: 30 }),
    }),
  )
  assert.equal(frase, 'Hoy en Santa Fe va a llover hacia la tarde, unos 26 grados.')
})

test('lluvia posible: no afirma de mas', () => {
  const frase = fraseClima(
    clima({
      probabilidadLluvia: 45,
      codigoDia: 51,
      condicionDia: 'llovizna leve',
      franjas: franjas(24, 18, { manana: 45, tarde: 20, noche: 10 }),
    }),
  )
  assert.equal(frase, 'Hoy en Santa Fe puede que llueva por la mañana, unos 25 grados.')
})

test('sin detalle horario: "en algun momento del dia"', () => {
  const frase = fraseClima(clima({ probabilidadLluvia: 80, codigoDia: 61 }))
  assert.equal(
    frase,
    'Hoy en Santa Fe va a llover en algún momento del día, unos 25 grados.',
  )
})

test('tormenta manda sobre lluvia', () => {
  const frase = fraseClima(
    clima({ probabilidadLluvia: 80, codigoDia: 95, condicionDia: 'tormenta' }),
  )
  assert.match(frase, /puede que haya tormenta/)
})

test('noche marcadamente mas fresca', () => {
  const frase = fraseClima(clima({ maxima: 30, franjas: franjas(31, 18) }))
  assert.equal(
    frase,
    'Hoy en Santa Fe estará caluroso, unos 30 grados. A la noche refresca.',
  )
})

test('noche apenas mas fresca: no se menciona', () => {
  const frase = fraseClima(clima({ maxima: 30, franjas: franjas(31, 22) }))
  assert.equal(frase, 'Hoy en Santa Fe estará caluroso, unos 30 grados.')
})

test('con lluvia no se suma el refresco nocturno', () => {
  const frase = fraseClima(
    clima({
      maxima: 24,
      probabilidadLluvia: 80,
      codigoDia: 61,
      franjas: franjas(24, 12),
    }),
  )
  assert.doesNotMatch(frase, /refresca/)
})

test('cielo cubierto aporta el adjetivo, despejado no', () => {
  assert.equal(
    fraseClima(clima({ maxima: 17, codigoDia: 3, condicionDia: 'cielo cubierto' })),
    'Hoy en Santa Fe estará frío y nublado, unos 17 grados.',
  )
  assert.equal(
    fraseClima(clima({ maxima: 17, codigoDia: 0, condicionDia: 'cielo despejado' })),
    'Hoy en Santa Fe estará frío, unos 17 grados.',
  )
})

test('grados en singular y bajo cero', () => {
  assert.equal(fraseClima(clima({ maxima: 1 })), 'Hoy en Santa Fe estará muy frío, un grado.')
  assert.equal(
    fraseClima(clima({ maxima: -3 })),
    'Hoy en Santa Fe estará muy frío, 3 grados bajo cero.',
  )
})

test('sin maxima: al menos el fenomeno', () => {
  assert.equal(
    fraseClima(clima({ maxima: null, codigoDia: 45, condicionDia: 'niebla' })),
    'Hoy en Santa Fe hay niebla.',
  )
  assert.equal(
    fraseClima(clima({ maxima: null, condicionDia: null, condicion: null })),
    'Hoy en Santa Fe no tiene pronóstico disponible.',
  )
})

test('todas las frases son cortas y legibles', () => {
  const casos = [
    clima({ maxima: 36 }),
    clima({ maxima: 31, probabilidadLluvia: 90, codigoDia: 65 }),
    clima({ maxima: 24, probabilidadLluvia: 50, codigoDia: 80 }),
    clima({ maxima: 19, probabilidadLluvia: 20, codigoDia: 3, condicionDia: 'cielo cubierto' }),
    clima({ maxima: 28, franjas: franjas(29, 14) }),
    clima({ maxima: 9, codigoDia: 45, condicionDia: 'niebla' }),
  ]

  for (const caso of casos) {
    const frase = fraseClima(caso)
    assert.ok(frase.split(/\s+/).length <= 20, `demasiado larga: ${frase}`)
    assert.ok(frase.split(/\.\s*/).filter(Boolean).length <= 2, `demasiadas oraciones: ${frase}`)
    assert.doesNotMatch(frase, /\d+ por ciento|sensación|mínima de/, frase)
  }
})
