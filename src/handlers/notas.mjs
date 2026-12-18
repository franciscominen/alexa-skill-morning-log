import { conPantalla, datosPantalla, mantenerAbiertaEnPantalla, soportaApl } from '../apl/pantalla.mjs'
import { fraseNotasPendientes } from '../lib/notas-voz.mjs'
import { climaEnSesion, climaParaAccion } from '../lib/pantalla-sesion.mjs'
import { saludoSegunHora } from '../lib/saludo.mjs'
import { usuarioDe } from '../lib/usuario.mjs'
import { servicios } from '../services/index.mjs'

const SIN_DATOS = 'No pude leer tus notas ahora. Intenta de nuevo en un momento.'

/**
 * "¿Qué pendientes tengo?" / "Léeme las notas".
 * La voz lee como maximo 3; en pantalla se muestran todas.
 */
export const NotasHandler = {
  canHandle(handlerInput) {
    const { request } = handlerInput.requestEnvelope
    return request.type === 'IntentRequest' && request.intent.name === 'ConsultarNotasIntent'
  },
  async handle(handlerInput) {
    const conApl = soportaApl(handlerInput)

    if (!conApl) {
      try {
        const notas = await servicios.listarPendientes(usuarioDe(handlerInput))
        return handlerInput.responseBuilder.speak(fraseNotasPendientes(notas)).getResponse()
      } catch (error) {
        console.warn(
          JSON.stringify({ stage: 'notas', resultado: 'sin datos', message: error?.message }),
        )
        return handlerInput.responseBuilder.speak(SIN_DATOS).getResponse()
      }
    }

    try {
      const usuarioId = usuarioDe(handlerInput)
      const [notasRes, climaRes] = await Promise.allSettled([
        servicios.listarPendientes(usuarioId),
        climaParaAccion(handlerInput),
      ])

      const notas = notasRes.status === 'fulfilled' ? notasRes.value : null
      const clima = climaRes.status === 'fulfilled' ? climaRes.value : null

      if (!notas) {
        console.warn(
          JSON.stringify({ stage: 'notas', resultado: 'sin datos', message: notasRes.reason?.message }),
        )
      }
      if (!clima) {
        console.warn(
          JSON.stringify({ stage: 'clima', resultado: 'sin datos', message: climaRes.reason?.message }),
        )
      }

      const mensaje = notas ? fraseNotasPendientes(notas) : SIN_DATOS
      const builder = handlerInput.responseBuilder.speak(mensaje)

      conPantalla(
        handlerInput,
        builder,
        datosPantalla({
          saludo: saludoSegunHora(),
          clima,
          notas,
          mensaje: notas ? '' : SIN_DATOS,
        }),
      )
      mantenerAbiertaEnPantalla(handlerInput, builder)

      return builder.getResponse()
    } catch (error) {
      console.warn(
        JSON.stringify({ stage: 'notas', resultado: 'sin datos', message: error?.message }),
      )
      const builder = handlerInput.responseBuilder.speak(SIN_DATOS)
      conPantalla(
        handlerInput,
        builder,
        datosPantalla({
          saludo: saludoSegunHora(),
          clima: climaEnSesion(handlerInput),
          notas: null,
          mensaje: SIN_DATOS,
        }),
      )
      mantenerAbiertaEnPantalla(handlerInput, builder)
      return builder.getResponse()
    }
  },
}
