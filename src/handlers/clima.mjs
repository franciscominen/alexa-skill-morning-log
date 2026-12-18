import { conPantalla, datosPantalla, mantenerAbiertaEnPantalla, soportaApl } from '../apl/pantalla.mjs'
import { fraseClima } from '../lib/clima-voz.mjs'
import { climaFrescoParaPantalla } from '../lib/pantalla-sesion.mjs'
import { saludoSegunHora } from '../lib/saludo.mjs'
import { servicios } from '../services/index.mjs'

const SIN_DATOS = 'No pude consultar el clima ahora. Intenta de nuevo en un momento.'

/**
 * "¿Cómo está el clima?" / "¿Va a llover?"
 * El servicio puede fallar (red, timeout, cambio de contrato de la API): en ese
 * caso contestamos igual, con una frase corta, en vez de dejar la sesion muda.
 * En dispositivos con APL se refresca la pantalla completa (clima + notas).
 */
export const ClimaHandler = {
  canHandle(handlerInput) {
    const { request } = handlerInput.requestEnvelope
    return request.type === 'IntentRequest' && request.intent.name === 'ConsultarClimaIntent'
  },
  async handle(handlerInput) {
    const conApl = soportaApl(handlerInput)

    if (!conApl) {
      try {
        const clima = await servicios.obtenerClimaHoy()
        return handlerInput.responseBuilder.speak(fraseClima(clima)).getResponse()
      } catch (error) {
        console.warn(
          JSON.stringify({ stage: 'clima', resultado: 'sin datos', message: error?.message }),
        )
        return handlerInput.responseBuilder.speak(SIN_DATOS).getResponse()
      }
    }

    const usuarioId = handlerInput.requestEnvelope.context?.System?.user?.userId
    const [climaRes, notasRes] = await Promise.allSettled([
      climaFrescoParaPantalla(handlerInput),
      usuarioId ? servicios.listarPendientes(usuarioId) : Promise.reject(new Error('request sin userId')),
    ])

    const clima = climaRes.status === 'fulfilled' ? climaRes.value : null
    const notas = notasRes.status === 'fulfilled' ? notasRes.value : null

    if (!clima) {
      console.warn(
        JSON.stringify({ stage: 'clima', resultado: 'sin datos', message: climaRes.reason?.message }),
      )
    }
    if (!notas) {
      console.warn(
        JSON.stringify({ stage: 'notas', resultado: 'sin datos', message: notasRes.reason?.message }),
      )
    }

    const mensaje = clima ? fraseClima(clima) : SIN_DATOS
    const builder = handlerInput.responseBuilder.speak(mensaje)

    conPantalla(
      handlerInput,
      builder,
      datosPantalla({ saludo: saludoSegunHora(), clima, notas }),
    )
    mantenerAbiertaEnPantalla(handlerInput, builder)

    return builder.getResponse()
  },
}
