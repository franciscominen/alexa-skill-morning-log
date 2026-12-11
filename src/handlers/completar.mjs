import { fraseCompletada, fraseNoSePudo } from '../lib/notas-voz.mjs'
import { resolverPorSlots } from '../lib/resolver-nota.mjs'
import { usuarioDe } from '../lib/usuario.mjs'
import { listarPendientes, marcarHecha } from '../services/notas.mjs'

const FALLO = 'No pude actualizar tus notas ahora. Intenta de nuevo en un momento.'

async function completar(handlerInput) {
  const usuarioId = usuarioDe(handlerInput)
  const pendientes = await listarPendientes(usuarioId)
  const { resultado, origen, etiqueta } = resolverPorSlots(
    pendientes,
    handlerInput.requestEnvelope.request.intent?.slots,
  )

  if (resultado.tipo !== 'ok') {
    return handlerInput.responseBuilder.speak(fraseNoSePudo(resultado, pendientes)).getResponse()
  }

  await marcarHecha(usuarioId, resultado.nota.id)

  return handlerInput.responseBuilder
    .speak(
      fraseCompletada(resultado.nota, pendientes.length - 1, {
        posicion: origen === 'posicion' ? etiqueta : undefined,
      }),
    )
    .getResponse()
}

function crearHandler(nombreIntent) {
  return {
    canHandle(handlerInput) {
      const { request } = handlerInput.requestEnvelope
      return request.type === 'IntentRequest' && request.intent.name === nombreIntent
    },
    async handle(handlerInput) {
      try {
        return await completar(handlerInput)
      } catch (error) {
        console.warn(
          JSON.stringify({ stage: 'completar', resultado: 'fallo', message: error?.message }),
        )
        return handlerInput.responseBuilder.speak(FALLO).getResponse()
      }
    },
  }
}

/** "Completé comprar café" — por texto libre. */
export const CompletarPorTextoHandler = crearHandler('CompletarPorTextoIntent')

/** "Completá la primera" — por posicion. */
export const CompletarPorPosicionHandler = crearHandler('CompletarPorPosicionIntent')
