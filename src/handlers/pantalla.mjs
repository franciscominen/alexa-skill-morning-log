import { validarAccionPantalla } from '../apl/acciones.mjs'
import { conPantalla, datosPantalla, mantenerAbiertaEnPantalla } from '../apl/pantalla.mjs'
import { fraseAnotado, fraseBorrada, fraseCompletada } from '../lib/notas-voz.mjs'
import { cargarContextoPantalla, climaParaAccion } from '../lib/pantalla-sesion.mjs'
import { saludoSegunHora } from '../lib/saludo.mjs'
import { usuarioDe } from '../lib/usuario.mjs'
import { servicios } from '../services/index.mjs'

const FALLO_ACTUALIZAR = 'No pude actualizar tus notas ahora. Intenta de nuevo en un momento.'
const FALLO_GUARDAR = 'No pude guardar la nota ahora. Intenta de nuevo en un momento.'
const NO_HACER = 'No pude hacer eso ahora. Intenta de nuevo en un momento.'
const NO_PENDIENTE = 'Esa nota ya no está pendiente.'
const TEXTO_VACIO = 'No escribiste ninguna nota. Escribe algo y vuelve a intentar.'
const TEXTO_LARGO = 'La nota es demasiado larga. El límite es 200 caracteres.'

const climaTolerante = (handlerInput) =>
  climaParaAccion(handlerInput).catch((error) => {
    console.warn(JSON.stringify({ stage: 'clima', resultado: 'sin datos', message: error?.message }))
    return null
  })

function mensajeDeInvalida(accion) {
  switch (accion.motivo) {
    case 'texto-vacio':
    case 'sin-texto':
      return TEXTO_VACIO
    case 'texto-largo':
      return TEXTO_LARGO
    default:
      return NO_HACER
  }
}

function responder(handlerInput, { mensaje, notas, clima }) {
  const builder = handlerInput.responseBuilder.speak(mensaje)
  conPantalla(
    handlerInput,
    builder,
    datosPantalla({ saludo: saludoSegunHora(), clima, notas, mensaje }),
  )
  mantenerAbiertaEnPantalla(handlerInput, builder)
  return builder.getResponse()
}

/**
 * Toques y envio de texto desde la pantalla APL.
 *
 * Llegan como request.type = 'Alexa.Presentation.APL.UserEvent', con la accion
 * en `request.arguments`. Se valida todo, se actualizan las notas en Blobs y se
 * reenvia la pantalla completa con un banner de confirmacion. La sesion queda
 * abierta para poder hacer varias acciones seguidas.
 */
export const PantallaHandler = {
  canHandle(handlerInput) {
    return handlerInput.requestEnvelope.request.type === 'Alexa.Presentation.APL.UserEvent'
  },
  async handle(handlerInput) {
    const accion = validarAccionPantalla(handlerInput.requestEnvelope.request.arguments)

    let usuarioId
    try {
      usuarioId = usuarioDe(handlerInput)
    } catch (error) {
      console.warn(
        JSON.stringify({ stage: 'pantalla', resultado: 'sin usuario', message: error?.message }),
      )
      return responder(handlerInput, { mensaje: NO_HACER, notas: null, clima: null })
    }

    if (accion.tipo !== 'ok') {
      const mensaje = mensajeDeInvalida(accion)
      const contexto = await cargarContextoPantalla(handlerInput, usuarioId)
      return responder(handlerInput, { mensaje, ...contexto })
    }

    try {
      if (accion.accion === 'agregar') {
        const nota = await servicios.agregarNota(usuarioId, accion.texto)
        const [pendientes, clima] = await Promise.all([
          servicios.listarPendientes(usuarioId),
          climaTolerante(handlerInput),
        ])
        return responder(handlerInput, {
          mensaje: fraseAnotado(nota, pendientes.length),
          notas: pendientes,
          clima,
        })
      }

      const pendientes = await servicios.listarPendientes(usuarioId)
      const nota = pendientes.find((candidata) => candidata.id === accion.id)

      if (!nota) {
        // Toque repetido o pantalla desactualizada: refrescamos sin tocar nada.
        const clima = await climaTolerante(handlerInput)
        return responder(handlerInput, { mensaje: NO_PENDIENTE, notas: pendientes, clima })
      }

      const climaPromesa = climaTolerante(handlerInput)

      if (accion.accion === 'completar') {
        await servicios.marcarHecha(usuarioId, nota.id)
      } else {
        const borrada = await servicios.borrarNota(usuarioId, nota.id)
        if (!borrada) throw new Error('la nota desaparecio antes de borrar')
      }

      const restantes = pendientes.filter((candidata) => candidata.id !== nota.id)
      const mensaje =
        accion.accion === 'completar'
          ? fraseCompletada(nota, restantes.length)
          : fraseBorrada(nota, restantes.length)

      return responder(handlerInput, { mensaje, notas: restantes, clima: await climaPromesa })
    } catch (error) {
      console.warn(
        JSON.stringify({
          stage: 'pantalla',
          resultado: 'fallo',
          accion: accion.accion,
          message: error?.message,
        }),
      )
      const mensaje = accion.accion === 'agregar' ? FALLO_GUARDAR : FALLO_ACTUALIZAR
      const contexto = await cargarContextoPantalla(handlerInput, usuarioId)
      return responder(handlerInput, { mensaje, ...contexto })
    }
  },
}
