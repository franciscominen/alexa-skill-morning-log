import { fraseBorrada, fraseNoSePudo } from '../lib/notas-voz.mjs'
import { resolverPorSlots } from '../lib/resolver-nota.mjs'
import { usuarioDe } from '../lib/usuario.mjs'
import { borrarNota, listarPendientes } from '../services/notas.mjs'

const FALLO = 'No pude actualizar tus notas ahora. Intenta de nuevo en un momento.'

async function borrar(handlerInput) {
  const usuarioId = usuarioDe(handlerInput)
  const pendientes = await listarPendientes(usuarioId)
  const { resultado, origen, etiqueta } = resolverPorSlots(
    pendientes,
    handlerInput.requestEnvelope.request.intent?.slots,
  )

  if (resultado.tipo !== 'ok') {
    return handlerInput.responseBuilder.speak(fraseNoSePudo(resultado, pendientes)).getResponse()
  }

  await borrarNota(usuarioId, resultado.nota.id)

  return handlerInput.responseBuilder
    .speak(
      fraseBorrada(resultado.nota, pendientes.length - 1, {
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
        return await borrar(handlerInput)
      } catch (error) {
        console.warn(
          JSON.stringify({ stage: 'borrar', resultado: 'fallo', message: error?.message }),
        )
        return handlerInput.responseBuilder.speak(FALLO).getResponse()
      }
    },
  }
}

/** "Borrá la nota del gas" — por texto libre. */
export const BorrarPorTextoHandler = crearHandler('BorrarPorTextoIntent')

/** "Borrá la primera" — por posicion. */
export const BorrarPorPosicionHandler = crearHandler('BorrarPorPosicionIntent')
