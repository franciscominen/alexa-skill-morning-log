/**
 * Error handler global. Se ejecuta si un handler lanza una excepcion o si
 * ninguna respuesta quedo armada. Loguea sin datos personales.
 */
export const ErrorHandler = {
  canHandle() {
    return true
  },
  handle(handlerInput, error) {
    console.error(
      JSON.stringify({
        stage: 'error-handler',
        name: error?.name,
        message: error?.message,
      }),
    )

    return handlerInput.responseBuilder
      .speak('Tuve un problema para responder. Intenta de nuevo en un momento.')
      .getResponse()
  },
}
