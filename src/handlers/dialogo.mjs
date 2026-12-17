import { DESPEDIDA, DESPEDIDA_NO, NO_ENTENDI } from '../lib/dialogo-voz.mjs'

const esIntent = (handlerInput, ...nombres) => {
  const { request } = handlerInput.requestEnvelope
  return request.type === 'IntentRequest' && nombres.includes(request.intent.name)
}

/**
 * "No" cuando la skill pregunto algo (por ejemplo, al final del Launch).
 * Cierra sin repreguntar: repreguntar a un "no" es no escuchar.
 */
export const NoIntentHandler = {
  canHandle(handlerInput) {
    return esIntent(handlerInput, 'AMAZON.NoIntent')
  },
  handle(handlerInput) {
    return handlerInput.responseBuilder.speak(DESPEDIDA_NO).getResponse()
  },
}

/**
 * "Cancela", "para", "adiós". Antes caian en el reflector y respondian
 * "Todavia no se responder a eso", que es justo lo que el usuario no quiere oir
 * cuando intenta salir.
 */
export const SalirHandler = {
  canHandle(handlerInput) {
    return esIntent(handlerInput, 'AMAZON.StopIntent', 'AMAZON.CancelIntent')
  },
  handle(handlerInput) {
    return handlerInput.responseBuilder.speak(DESPEDIDA).getResponse()
  },
}

/**
 * Fallback: el reconocimiento no matcheo ningun intent.
 *
 * Cierra en vez de repreguntar: si no entendio una vez, insistir suele terminar
 * en un loop. El mensaje dice que si puede hacer, para que el proximo intent
 * salga bien.
 */
export const FallbackHandler = {
  canHandle(handlerInput) {
    return esIntent(handlerInput, 'AMAZON.FallbackIntent')
  },
  handle(handlerInput) {
    return handlerInput.responseBuilder.speak(NO_ENTENDI).getResponse()
  },
}
