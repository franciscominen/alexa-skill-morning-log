import { fraseClima } from '../lib/clima-voz.mjs'
import { obtenerClimaHoy } from '../services/clima.mjs'

const SIN_DATOS = 'No pude consultar el clima ahora. Intenta de nuevo en un momento.'

/**
 * "¿Cómo está el clima?" / "¿Va a llover?"
 * El servicio puede fallar (red, timeout, cambio de contrato de la API): en ese
 * caso contestamos igual, con una frase corta, en vez de dejar la sesion muda.
 */
export const ClimaHandler = {
  canHandle(handlerInput) {
    const { request } = handlerInput.requestEnvelope
    return request.type === 'IntentRequest' && request.intent.name === 'ConsultarClimaIntent'
  },
  async handle(handlerInput) {
    try {
      const clima = await obtenerClimaHoy()
      return handlerInput.responseBuilder.speak(fraseClima(clima)).getResponse()
    } catch (error) {
      console.warn(
        JSON.stringify({ stage: 'clima', resultado: 'sin datos', message: error?.message }),
      )
      return handlerInput.responseBuilder.speak(SIN_DATOS).getResponse()
    }
  },
}
