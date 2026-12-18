import assert from 'node:assert/strict'
import test from 'node:test'

import { saludoSegunHora } from '../src/lib/saludo.mjs'

// Santa Fe esta en UTC-3 todo el ano: se fijan instantes UTC para probar los
// bordes horarios sin depender de la zona del servidor.
const enSantaFe = (hhmm) => {
  const [hora, minuto] = hhmm.split(':').map(Number)
  return new Date(Date.UTC(2026, 11, 18, hora + 3, minuto))
}

test('saluda con "¿Qué onda, Pancho?" y buenos días entre las 6 y las 13', () => {
  assert.equal(saludoSegunHora(enSantaFe('06:00')), '¿Qué onda, Pancho? Buenos días')
  assert.equal(saludoSegunHora(enSantaFe('12:59')), '¿Qué onda, Pancho? Buenos días')
})

test('saluda con buenas tardes entre las 13 y las 21', () => {
  assert.equal(saludoSegunHora(enSantaFe('13:00')), '¿Qué onda, Pancho? Buenas tardes')
  assert.equal(saludoSegunHora(enSantaFe('20:59')), '¿Qué onda, Pancho? Buenas tardes')
})

test('saluda con buenas noches antes de las 6 y desde las 21', () => {
  assert.equal(saludoSegunHora(enSantaFe('21:00')), '¿Qué onda, Pancho? Buenas noches')
  assert.equal(saludoSegunHora(enSantaFe('05:59')), '¿Qué onda, Pancho? Buenas noches')
})
