/**
 * Reflector: acepta CUALQUIER IntentRequest que no hayan atrapado los handlers
 * anteriores. Por eso debe registrarse siempre al final.
 *
 * Nota: las versiones actuales de ask-sdk-core (2.14.0) ya no exportan
 * IntentReflectorHandler, asi que lo implementamos a mano: son diez lineas.
 */
export const ReflectorHandler = {
  canHandle(handlerInput) {
    return handlerInput.requestEnvelope.request.type === 'IntentRequest'
  },
  handle(handlerInput) {
    return handlerInput.responseBuilder
      .speak('Todavía no sé responder a eso. Pronto voy a poder con el clima y tus notas.')
      .getResponse()
  },
}
