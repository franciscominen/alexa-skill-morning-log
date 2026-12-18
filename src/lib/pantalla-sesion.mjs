import { servicios } from '../services/index.mjs'

/**
 * El clima se guarda en los atributos de sesion cuando la pantalla ya lo
 * mostro en el Launch. Las acciones por toque (completar, borrar, agregar) lo
 * reusan: la tarjeta del clima no parpadea ni desaparece si Open-Meteo falla
 * justo en ese toque. Si no hay cache (p. ej. accion por voz directa), se pide.
 */
export function climaEnSesion(handlerInput) {
  const atributos = handlerInput?.attributesManager?.getSessionAttributes?.() ?? {}
  return atributos.climaPantalla ?? null
}

export function guardarClimaEnSesion(handlerInput, clima) {
  const manager = handlerInput?.attributesManager
  if (!manager?.setSessionAttributes) return
  const atributos = manager.getSessionAttributes?.() ?? {}
  manager.setSessionAttributes({ ...atributos, climaPantalla: clima })
}

/** Clima fresco (Launch y ConsultarClima) que ademas queda cacheado para la sesion. */
export async function climaFrescoParaPantalla(handlerInput) {
  const clima = await servicios.obtenerClimaHoy()
  guardarClimaEnSesion(handlerInput, clima)
  return clima
}

/** Clima para acciones: reusa el de la sesion o lo pide si no esta. */
export async function climaParaAccion(handlerInput) {
  const cache = climaEnSesion(handlerInput)
  if (cache) return cache
  return climaFrescoParaPantalla(handlerInput)
}

/**
 * Contexto completo para repintar la pantalla: notas y clima en paralelo, sin
 * dejar que el fallo de uno impida mostrar el otro. Devuelve null en el campo
 * que fallo para que el APL muestre el aviso correspondiente.
 */
export async function cargarContextoPantalla(handlerInput, usuarioId) {
  const [notasRes, climaRes] = await Promise.allSettled([
    usuarioId ? servicios.listarPendientes(usuarioId) : Promise.reject(new Error('request sin userId')),
    climaParaAccion(handlerInput),
  ])

  if (notasRes.status === 'rejected') {
    console.warn(
      JSON.stringify({ stage: 'notas', resultado: 'sin datos', message: notasRes.reason?.message }),
    )
  }
  if (climaRes.status === 'rejected') {
    console.warn(
      JSON.stringify({ stage: 'clima', resultado: 'sin datos', message: climaRes.reason?.message }),
    )
  }

  return {
    clima: climaRes.status === 'fulfilled' ? climaRes.value : null,
    notas: notasRes.status === 'fulfilled' ? notasRes.value : null,
  }
}
