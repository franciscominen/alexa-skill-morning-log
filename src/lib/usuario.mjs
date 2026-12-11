/**
 * El userId de la request, con error explicito si falta.
 * Vive en lib/ y no en un handler para que cualquier handler lo importe sin
 * arrastrar la logica de otro.
 */
export function usuarioDe(handlerInput) {
  const usuarioId = handlerInput.requestEnvelope.context?.System?.user?.userId
  if (!usuarioId) throw new Error('request sin userId')
  return usuarioId
}
