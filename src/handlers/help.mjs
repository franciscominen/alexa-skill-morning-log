export const HelpHandler = {
  canHandle(handlerInput) {
    const { request } = handlerInput.requestEnvelope
    return request.type === 'IntentRequest' && request.intent.name === 'AMAZON.HelpIntent'
  },
  handle(handlerInput) {
    return handlerInput.responseBuilder
      .speak(
        'Puedo decirte el clima de Santa Fe y leerte tus notas pendientes. ' +
          'Para agregar una nota, di: agrega una nota, y el texto que quieras recordar.',
      )
      .getResponse()
  },
}
