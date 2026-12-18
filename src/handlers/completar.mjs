import { conPantalla, datosPantalla, mantenerAbiertaEnPantalla, soportaApl } from '../apl/pantalla.mjs'
import { fraseCompletada, fraseNoSePudo } from '../lib/notas-voz.mjs'
import { cargarContextoPantalla, climaParaAccion } from '../lib/pantalla-sesion.mjs'
import { resolverPorSlots } from '../lib/resolver-nota.mjs'
import { saludoSegunHora } from '../lib/saludo.mjs'
import { usuarioDe } from '../lib/usuario.mjs'
import { servicios } from '../services/index.mjs'

const FALLO = 'No pude actualizar tus notas ahora. Intenta de nuevo en un momento.'

const climaTolerante = (handlerInput) =>
  climaParaAccion(handlerInput).catch((error) => {
    console.warn(JSON.stringify({ stage: 'clima', resultado: 'sin datos', message: error?.message }))
    return null
  })

async function completar(handlerInput, usuarioId) {
  const conApl = soportaApl(handlerInput)
  const pendientes = await servicios.listarPendientes(usuarioId)
  const { resultado, origen, etiqueta } = resolverPorSlots(
    pendientes,
    handlerInput.requestEnvelope.request.intent?.slots,
  )

  if (resultado.tipo !== 'ok') {
    const mensaje = fraseNoSePudo(resultado, pendientes)
    const builder = handlerInput.responseBuilder.speak(mensaje)
    if (conApl) {
      const clima = await climaTolerante(handlerInput)
      conPantalla(
        handlerInput,
        builder,
        datosPantalla({ saludo: saludoSegunHora(), clima, notas: pendientes, mensaje }),
      )
      mantenerAbiertaEnPantalla(handlerInput, builder)
    }
    return builder.getResponse()
  }

  const climaPromesa = conApl ? climaTolerante(handlerInput) : Promise.resolve(null)
  await servicios.marcarHecha(usuarioId, resultado.nota.id)
  const restantes = pendientes.filter((nota) => nota.id !== resultado.nota.id)
  const mensaje = fraseCompletada(resultado.nota, restantes.length, {
    posicion: origen === 'posicion' ? etiqueta : undefined,
  })

  const builder = handlerInput.responseBuilder.speak(mensaje)
  if (conApl) {
    conPantalla(
      handlerInput,
      builder,
      datosPantalla({
        saludo: saludoSegunHora(),
        clima: await climaPromesa,
        notas: restantes,
        mensaje,
      }),
    )
    mantenerAbiertaEnPantalla(handlerInput, builder)
  }
  return builder.getResponse()
}

function crearHandler(nombreIntent) {
  return {
    canHandle(handlerInput) {
      const { request } = handlerInput.requestEnvelope
      return request.type === 'IntentRequest' && request.intent.name === nombreIntent
    },
    async handle(handlerInput) {
      let usuarioId
      try {
        usuarioId = usuarioDe(handlerInput)
        return await completar(handlerInput, usuarioId)
      } catch (error) {
        console.warn(
          JSON.stringify({ stage: 'completar', resultado: 'fallo', message: error?.message }),
        )
        const builder = handlerInput.responseBuilder.speak(FALLO)
        if (soportaApl(handlerInput)) {
          const contexto = await cargarContextoPantalla(handlerInput, usuarioId)
          conPantalla(
            handlerInput,
            builder,
            datosPantalla({
              saludo: saludoSegunHora(),
              clima: contexto.clima,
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
}

/** "Completé comprar café" — por texto libre. */
export const CompletarPorTextoHandler = crearHandler('CompletarPorTextoIntent')

/** "Completá la primera" — por posicion. */
export const CompletarPorPosicionHandler = crearHandler('CompletarPorPosicionIntent')
