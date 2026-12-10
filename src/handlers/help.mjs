export const HelpHandler = {
  canHandle(handlerInput) {
    const { request } = handlerInput.requestEnvelope
    return request.type === 'IntentRequest' && request.intent.name === 'AMAZON.HelpIntent'
  },
  handle(handlerInput) {
    return handlerInput.responseBuilder
      .speak('Por ahora solo puedo saludarte. Pronto te voy a dar el clima de Santa Fe y tus notas pendientes.')
      .getResponse()
  },
}
