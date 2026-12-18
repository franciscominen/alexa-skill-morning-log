import assert from 'node:assert/strict'
import test from 'node:test'

import { FallbackHandler, NoIntentHandler, SalirHandler } from '../src/handlers/dialogo.mjs'
import { HelpHandler } from '../src/handlers/help.mjs'
import {
  DESPEDIDA,
  DESPEDIDA_NO,
  NO_ENTENDI,
  REPREGUNTA,
} from '../src/lib/dialogo-voz.mjs'

/**
 * responseBuilder falso que registra lo que el handler pide.
 * No imita al SDK: solo verifica que pidamos lo correcto (speak, reprompt,
 * shouldEndSession). Si no se llama a withShouldEndSession, el SDK cierra la
 * sesion por defecto, por eso "cerrar" es endSession falsy.
 */
function entrada(intentName) {
  const estado = { speaks: [], reprompts: [], endSession: undefined }
  const responseBuilder = {
    speak(texto) {
      estado.speaks.push(texto)
      return this
    },
    reprompt(texto) {
      estado.reprompts.push(texto)
      return this
    },
    withShouldEndSession(valor) {
      estado.endSession = valor
      return this
    },
    getResponse() {
      return estado
    },
  }
  return {
    requestEnvelope: { request: { type: 'IntentRequest', intent: { name: intentName } } },
    responseBuilder,
  }
}

const cerrar = (estado) => assert.ok(!estado.endSession, 'deberia cerrar la sesion')

test('NoIntent: despide y cierra sin repreguntar', () => {
  const entradaNo = entrada('AMAZON.NoIntent')
  assert.ok(NoIntentHandler.canHandle(entradaNo))
  const salida = NoIntentHandler.handle(entradaNo)
  assert.deepEqual(salida.speaks, [DESPEDIDA_NO])
  assert.deepEqual(salida.reprompts, [])
  cerrar(salida)
})

test('StopIntent y CancelIntent: salen con "Hasta luego."', () => {
  for (const nombre of ['AMAZON.StopIntent', 'AMAZON.CancelIntent']) {
    const entradaSalir = entrada(nombre)
    assert.ok(SalirHandler.canHandle(entradaSalir), nombre)
    const salida = SalirHandler.handle(entradaSalir)
    assert.deepEqual(salida.speaks, [DESPEDIDA])
    cerrar(salida)
  }
})

test('FallbackIntent: explica sin repreguntar y cierra', () => {
  const entradaFallback = entrada('AMAZON.FallbackIntent')
  assert.ok(FallbackHandler.canHandle(entradaFallback))
  const salida = FallbackHandler.handle(entradaFallback)
  assert.deepEqual(salida.speaks, [NO_ENTENDI])
  assert.deepEqual(salida.reprompts, [])
  cerrar(salida)
})

test('los textos de dialogo ya no ofrecen borrar', () => {
  for (const texto of [REPREGUNTA, NO_ENTENDI]) {
    assert.doesNotMatch(texto, /borr/i)
  }
  const salida = HelpHandler.handle(entrada('AMAZON.HelpIntent'))
  assert.doesNotMatch(salida.speaks[0], /borr/i)
})

test('Ayuda: deja el microfono abierto con la repregunta', () => {
  const entradaAyuda = entrada('AMAZON.HelpIntent')
  assert.ok(HelpHandler.canHandle(entradaAyuda))
  const salida = HelpHandler.handle(entradaAyuda)
  assert.equal(salida.speaks.length, 1)
  assert.match(salida.speaks[0], /clima de Santa Fe/)
  assert.deepEqual(salida.reprompts, [REPREGUNTA])
  assert.equal(salida.endSession, false)
})

test('estos handlers no se meten con los intents de la skill', () => {
  for (const nombre of ['ConsultarNotasIntent', 'AgregarNotaIntent']) {
    const otra = entrada(nombre)
    assert.ok(!NoIntentHandler.canHandle(otra))
    assert.ok(!SalirHandler.canHandle(otra))
    assert.ok(!FallbackHandler.canHandle(otra))
    assert.ok(!HelpHandler.canHandle(otra))
  }
})

test('un LaunchRequest no dispara los handlers de intent', () => {
  const launch = {
    requestEnvelope: { request: { type: 'LaunchRequest' } },
    responseBuilder: {},
  }
  assert.ok(!NoIntentHandler.canHandle(launch))
  assert.ok(!SalirHandler.canHandle(launch))
  assert.ok(!FallbackHandler.canHandle(launch))
  assert.ok(!HelpHandler.canHandle(launch))
})
