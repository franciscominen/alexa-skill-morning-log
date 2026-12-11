export const HelpHandler = {
  canHandle(handlerInput) {
    const { request } = handlerInput.requestEnvelope
    return request.type === 'IntentRequest' && request.intent.name === 'AMAZON.HelpIntent'
  },
  handle(handlerInput) {
    return handlerInput.responseBuilder
      .speak(
        'Puedo decirte el clima de Santa Fe y manejar tus notas: te las leo, agrego, completo o borro. ' +
          'Por ejemplo: agrega una nota pagar el gas, completé comprar café, completa la primera, ' +
          'o borra la nota del gas.',
      )
      .getResponse()
  },
}
