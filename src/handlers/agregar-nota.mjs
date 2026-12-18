import { conPantalla, datosPantalla, mantenerAbiertaEnPantalla, soportaApl } from '../apl/pantalla.mjs'
import { fraseAnotado } from '../lib/notas-voz.mjs'
import { cargarContextoPantalla, climaEnSesion, climaParaAccion } from '../lib/pantalla-sesion.mjs'
import { saludoSegunHora } from '../lib/saludo.mjs'
import { usuarioDe } from '../lib/usuario.mjs'
import { servicios } from '../services/index.mjs'

const SIN_TEXTO = 'No entendí qué quieres que anote. Intenta de nuevo.'
const FALLO = 'No pude guardar la nota ahora. Intenta de nuevo en un momento.'

async function sinTexto(handlerInput, conApl) {
  const builder = handlerInput.responseBuilder.speak(SIN_TEXTO)
  if (conApl) {
    const usuarioId = handlerInput.requestEnvelope.context?.System?.user?.userId
    const { clima, notas } = await cargarContextoPantalla(handlerInput, usuarioId)
    conPantalla(handlerInput, builder, datosPantalla({ saludo: saludoSegunHora(), clima, notas, mensaje: SIN_TEXTO }))
    mantenerAbiertaEnPantalla(handlerInput, builder)
  }
  return builder.getResponse()
}

/**
 * "Agrega una nota …" (slot AMAZON.SearchQuery).
 *
 * El slot captura texto libre, asi que puede llegar vacio ("agrega una nota").
 * En ese caso respondemos sin guardar nada: mejor eso que crear una nota basura.
 */
export const AgregarNotaHandler = {
  canHandle(handlerInput) {
    const { request } = handlerInput.requestEnvelope
    return request.type === 'IntentRequest' && request.intent.name === 'AgregarNotaIntent'
  },
  async handle(handlerInput) {
    const conApl = soportaApl(handlerInput)
    const texto = handlerInput.requestEnvelope.request.intent?.slots?.texto?.value?.trim()
    if (!texto) return sinTexto(handlerInput, conApl)

    let usuarioId
    try {
      usuarioId = usuarioDe(handlerInput)
      const nota = await servicios.agregarNota(usuarioId, texto)
      const [pendientes, clima] = await Promise.all([
        servicios.listarPendientes(usuarioId),
        conApl ? climaParaAccion(handlerInput).catch(() => null) : Promise.resolve(null),
      ])

      // Confirmar el texto (asi se detecta si Alexa entendio mal) y dar el total,
      // sin repetir la lista entera.
      const mensaje = fraseAnotado(nota, pendientes.length)
      const builder = handlerInput.responseBuilder.speak(mensaje)

      if (conApl) {
        conPantalla(
          handlerInput,
          builder,
          datosPantalla({
            saludo: saludoSegunHora(),
            clima,
            notas: pendientes,
            mensaje,
          }),
        )
        mantenerAbiertaEnPantalla(handlerInput, builder)
      }

      return builder.getResponse()
    } catch (error) {
      console.warn(
        JSON.stringify({ stage: 'agregar-nota', resultado: 'fallo', message: error?.message }),
      )
      const builder = handlerInput.responseBuilder.speak(FALLO)
      if (conApl) {
        const contexto = await cargarContextoPantalla(handlerInput, usuarioId)
        conPantalla(
          handlerInput,
          builder,
          datosPantalla({
            saludo: saludoSegunHora(),
            clima: contexto.clima ?? climaEnSesion(handlerInput),
            notas: contexto.notas,
            mensaje: FALLO,
          }),
        )
        mantenerAbiertaEnPantalla(handlerInput, builder)
      }
      return builder.getResponse()
    }
  },
}
