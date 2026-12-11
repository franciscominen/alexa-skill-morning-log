import { fraseCantidadPendientes } from '../lib/notas-voz.mjs'
import { agregarNota, listarPendientes } from '../services/notas.mjs'
import { usuarioDe } from '../lib/usuario.mjs'

const SIN_TEXTO = 'No entendí qué querés que anote. Intenta de nuevo.'
const FALLO = 'No pude guardar la nota ahora. Intenta de nuevo en un momento.'

/**
 * "Agrega una nota …" (slot AMAZON.SearchQuery).
 *
 * El slot captura texto libre, asi que puede llegar vacio ("agrega una nota").
 * En ese caso respondemos sin guardar nada: mejor eso que crear una nota basura.
 */
export const AgregarNotaHandler = {
  canHandle(handlerInput) {
    const { request } = handlerInput.requestEnvelope
    return request.type === 'IntentRequest' && request.intent.name === 'AgregarNotaIntent'
  },
  async handle(handlerInput) {
    const texto = handlerInput.requestEnvelope.request.intent?.slots?.texto?.value?.trim()
    if (!texto) {
      return handlerInput.responseBuilder.speak(SIN_TEXTO).getResponse()
    }

    try {
      const usuarioId = usuarioDe(handlerInput)
      const nota = await agregarNota(usuarioId, texto)
      const pendientes = await listarPendientes(usuarioId)

      // Confirmar el texto (asi se detecta si Alexa entendio mal) y dar el total,
      // sin repetir la lista entera.
      return handlerInput.responseBuilder
        .speak(`Anotado: ${nota.texto.replace(/[.?!]+$/, '')}. ${fraseCantidadPendientes(pendientes.length)}`)
        .getResponse()
    } catch (error) {
      console.warn(
        JSON.stringify({ stage: 'agregar-nota', resultado: 'fallo', message: error?.message }),
      )
      return handlerInput.responseBuilder.speak(FALLO).getResponse()
    }
  },
}
