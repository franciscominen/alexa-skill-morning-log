import { NOMBRE } from '../config.mjs'

const TEXTO =
  `Buenos días, ${NOMBRE}. Soy Morning Log. ` +
  'La conexión funciona: ya puedo escucharte desde Netlify. ' +
  'Pronto te voy a dar el clima y tus notas pendientes.'

/**
 * LaunchRequest: se dispara cuando se invoca la skill sin un intent.
 * La respuesta NO incluye `reprompt`, asi que shouldEndSession queda en true
 * y la sesion se cierra despues del saludo.
 */
export const LaunchHandler = {
  canHandle(handlerInput) {
    return handlerInput.requestEnvelope.request.type === 'LaunchRequest'
  },
  handle(handlerInput) {
    return handlerInput.responseBuilder.speak(TEXTO).getResponse()
  },
}
