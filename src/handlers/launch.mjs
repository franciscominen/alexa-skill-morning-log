import { conPantalla, datosPantalla, soportaApl } from '../apl/pantalla.mjs'
import { fraseClima } from '../lib/clima-voz.mjs'
import { REPREGUNTA } from '../lib/dialogo-voz.mjs'
import { fraseNotasPendientes } from '../lib/notas-voz.mjs'
import { climaFrescoParaPantalla } from '../lib/pantalla-sesion.mjs'
import { saludoSegunHora } from '../lib/saludo.mjs'
import { servicios } from '../services/index.mjs'

const SIN_CLIMA = 'No pude consultar el clima ahora.'
const SIN_NOTAS = 'No pude leer tus notas ahora.'

/**
 * LaunchRequest: se dispara cuando se invoca la skill sin un intent.
 *
 * Clima y notas se piden EN PARALELO (Promise.allSettled): el tiempo total es el
 * de la fuente mas lenta, no la suma, y el fallo de una no arrastra a la otra.
 * Alexa corta alrededor de 8 s, asi que esto importa.
 *
 * La respuesta incluye `reprompt` y shouldEndSession=false: Alexa pregunta si
 * queres hacer algo y deja el microfono abierto ~8 s, asi se puede encadenar una
 * accion sin repetir "Alexa". En dispositivos con APL ademas se manda la
 * pantalla (clima + notas) y el clima queda cacheado en la sesion para los
 * toques siguientes.
 */
export const LaunchHandler = {
  canHandle(handlerInput) {
    return handlerInput.requestEnvelope.request.type === 'LaunchRequest'
  },
  async handle(handlerInput) {
    const saludo = saludoSegunHora()
    const usuarioId = handlerInput.requestEnvelope.context?.System?.user?.userId
    const conApl = soportaApl(handlerInput)

    const [clima, notas] = await Promise.allSettled([
      conApl ? climaFrescoParaPantalla(handlerInput) : servicios.obtenerClimaHoy(),
      usuarioId ? servicios.listarPendientes(usuarioId) : Promise.reject(new Error('request sin userId')),
    ])

    const partes = [`${saludo}.`]

    if (clima.status === 'fulfilled') {
      partes.push(fraseClima(clima.value))
    } else {
      console.warn(
        JSON.stringify({ stage: 'clima', resultado: 'sin datos', message: clima.reason?.message }),
      )
      partes.push(SIN_CLIMA)
    }

    if (notas.status === 'fulfilled') {
      partes.push(fraseNotasPendientes(notas.value))
    } else {
      console.warn(
        JSON.stringify({ stage: 'notas', resultado: 'sin datos', message: notas.reason?.message }),
      )
      partes.push(SIN_NOTAS)
    }

    const builder = handlerInput.responseBuilder
      .speak(partes.join(' '))
      .reprompt(REPREGUNTA)
      .withShouldEndSession(false)

    if (conApl) {
      conPantalla(
        handlerInput,
        builder,
        datosPantalla({
          saludo,
          clima: clima.status === 'fulfilled' ? clima.value : null,
          notas: notas.status === 'fulfilled' ? notas.value : null,
        }),
      )
    }

    return builder.getResponse()
  },
}
