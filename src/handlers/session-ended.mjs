/**
 * SessionEndedRequest: Alexa avisa que la sesion termino (por error, timeout o
 * porque el usuario dijo "cancelar"). No se puede responder con voz: devolvemos
 * una respuesta vacia para cerrar limpio.
 */
export const SessionEndedHandler = {
  canHandle(handlerInput) {
    return handlerInput.requestEnvelope.request.type === 'SessionEndedRequest'
  },
  handle(handlerInput) {
    return handlerInput.responseBuilder.getResponse()
  },
}
