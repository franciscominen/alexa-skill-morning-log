import { fraseNotasPendientes } from '../lib/notas-voz.mjs'
import { listarPendientes } from '../services/notas.mjs'

const SIN_DATOS = 'No pude leer tus notas ahora. Intenta de nuevo en un momento.'

export const usuarioDe = (handlerInput) => {
  const usuarioId = handlerInput.requestEnvelope.context?.System?.user?.userId
  if (!usuarioId) throw new Error('request sin userId')
  return usuarioId
}

/**
 * "¿Qué pendientes tengo?" / "Léeme las notas".
 */
export const NotasHandler = {
  canHandle(handlerInput) {
    const { request } = handlerInput.requestEnvelope
    return request.type === 'IntentRequest' && request.intent.name === 'ConsultarNotasIntent'
  },
  async handle(handlerInput) {
    try {
      const notas = await listarPendientes(usuarioDe(handlerInput))
      return handlerInput.responseBuilder.speak(fraseNotasPendientes(notas)).getResponse()
    } catch (error) {
      console.warn(
        JSON.stringify({ stage: 'notas', resultado: 'sin datos', message: error?.message }),
      )
      return handlerInput.responseBuilder.speak(SIN_DATOS).getResponse()
    }
  },
}
