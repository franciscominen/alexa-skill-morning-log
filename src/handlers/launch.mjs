import { fraseClima } from '../lib/clima-voz.mjs'
import { saludoSegunHora } from '../lib/saludo.mjs'
import { obtenerClimaHoy } from '../services/clima.mjs'

const SIN_CLIMA = 'No pude consultar el clima ahora.'

/**
 * LaunchRequest: se dispara cuando se invoca la skill sin un intent.
 *
 * El clima se pide recien aca (no al cargar el modulo) para que un fallo de
 * Open-Meteo no impida que la skill arranque.
 *
 * La respuesta NO incluye `reprompt`, asi que shouldEndSession queda en true:
 * por ahora la skill saluda e informa, y cierra. El ida y vuelta con las notas
 * llega en la Fase 3, donde si va a hacer falta reprompt.
 */
export const LaunchHandler = {
  canHandle(handlerInput) {
    return handlerInput.requestEnvelope.request.type === 'LaunchRequest'
  },
  async handle(handlerInput) {
    const saludo = saludoSegunHora()

    try {
      const clima = await obtenerClimaHoy()
      return handlerInput.responseBuilder
        .speak(`${saludo}. ${fraseClima(clima)}`)
        .getResponse()
    } catch (error) {
      console.warn(
        JSON.stringify({ stage: 'clima', resultado: 'sin datos', message: error?.message }),
      )
      return handlerInput.responseBuilder.speak(`${saludo}. ${SIN_CLIMA}`).getResponse()
    }
  },
}
