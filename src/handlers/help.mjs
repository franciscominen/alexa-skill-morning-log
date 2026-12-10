export const HelpHandler = {
  canHandle(handlerInput) {
    const { request } = handlerInput.requestEnvelope
    return request.type === 'IntentRequest' && request.intent.name === 'AMAZON.HelpIntent'
  },
  handle(handlerInput) {
    return handlerInput.responseBuilder
      .speak(
        'Puedo decirte el clima de Santa Fe. Pronto también te voy a leer tus notas pendientes.',
      )
      .getResponse()
  },
}
