/**
 * Log seguro: de la request de Alexa solo registramos datos que no son personales.
 * Nunca loguear el envelope completo: trae userId, deviceId y apiAccessToken.
 */
export function logRequestEnvelope(envelope) {
  const request = envelope?.request ?? {}
  console.log(
    JSON.stringify({
      requestType: request.type,
      requestId: request.requestId,
      intentName: request.intent?.name,
      locale: request.locale,
    }),
  )
}
