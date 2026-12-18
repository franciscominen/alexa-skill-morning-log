import { ZONA_HORARIA } from '../config.mjs'
import { REPREGUNTA_PANTALLA } from '../lib/dialogo-voz.mjs'
import documento from './pantalla.json' with { type: 'json' }

export const TOKEN_PANTALLA = 'morning-log-pantalla'
export const INTERFAZ_APL = 'Alexa.Presentation.APL'

const capitalizar = (texto) => {
  const limpio = String(texto ?? '')
  return limpio ? limpio[0].toUpperCase() + limpio.slice(1) : ''
}

/**
 * APL Text interpreta markup simple (<b>, <br>, etc.). Las notas las escribe el
 * usuario, asi que se escapan antes de mandarlas a la pantalla.
 */
export function escaparTextoApl(texto) {
  return String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

/** "Jueves, 17 de diciembre" en la zona horaria de Santa Fe. */
export function formatearFecha(fecha = new Date()) {
  const texto = new Intl.DateTimeFormat('es-AR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: ZONA_HORARIA,
  }).format(fecha)
  return capitalizar(texto)
}

/** Si el dispositivo declara soporte de APL, se le puede mandar RenderDocument. */
export function soportaApl(handlerInput) {
  const interfaces = handlerInput?.requestEnvelope?.context?.System?.device?.supportedInterfaces
  return Boolean(interfaces?.[INTERFAZ_APL])
}

/**
 * Arma el unico data source `pantalla` que consume src/apl/pantalla.json.
 * Todo campo que la pantalla referencia existe siempre (aunque este vacio): asi
 * una falla del clima o de las notas no rompe el RenderDocument.
 *
 * @param {{
 *   saludo?: string,
 *   clima?: object|null,
 *   notas?: {id:string, texto:string}[]|null,
 *   mensaje?: string,
 *   mostrarAyuda?: boolean,
 *   permiteAgregar?: boolean,
 *   fecha?: Date
 * }} [entrada]
 */
export function datosPantalla({
  saludo = '',
  clima = null,
  notas = null,
  mensaje = '',
  mostrarAyuda = true,
  permiteAgregar = true,
  fecha = new Date(),
} = {}) {
  const lista = Array.isArray(notas) ? notas : null
  const tieneClima = Boolean(clima)

  const climaPantalla = {
    actual:
      tieneClima && typeof clima.temperatura === 'number' ? `${clima.temperatura}°` : '',
    condicion: tieneClima
      ? capitalizar(escaparTextoApl(clima.condicionDia ?? clima.condicion ?? 'Sin condición'))
      : '',
    maxima:
      tieneClima && typeof clima.maxima === 'number' ? `Máx ${clima.maxima}°` : '',
    minima:
      tieneClima && typeof clima.minima === 'number' ? `Mín ${clima.minima}°` : '',
  }

  const notasPantalla = lista
    ? lista.map((nota, indice) => ({
        id: String(nota.id ?? ''),
        numero: indice + 1,
        texto: escaparTextoApl(nota.texto ?? ''),
      }))
    : []

  const total = lista?.length ?? 0
  const totalTexto =
    lista === null ? '' : total === 0 ? 'Sin pendientes' : total === 1 ? '1 pendiente' : `${total} pendientes`

  return {
    saludo: escaparTextoApl(saludo),
    fecha: escaparTextoApl(formatearFecha(fecha)),
    tieneClima,
    sinClima: !tieneClima,
    clima: climaPantalla,
    tieneNotas: notasPantalla.length > 0,
    vacia: lista !== null && total === 0,
    sinNotas: lista === null,
    notas: notasPantalla,
    totalTexto,
    mensaje: escaparTextoApl(mensaje),
    mostrarAyuda: Boolean(mostrarAyuda),
    permiteAgregar: Boolean(permiteAgregar),
  }
}

/** Directiva lista para agregar al responseBuilder, o null si no hay pantalla. */
export function directivaPantalla(handlerInput, datos) {
  if (!soportaApl(handlerInput)) return null
  return {
    type: 'Alexa.Presentation.APL.RenderDocument',
    token: TOKEN_PANTALLA,
    document: documento,
    datasources: {
      pantalla: datos,
    },
  }
}

/** Agrega RenderDocument solo en dispositivos con APL; en los demas no hace nada. */
export function conPantalla(handlerInput, responseBuilder, datos) {
  const directiva = directivaPantalla(handlerInput, datos)
  return directiva ? responseBuilder.addDirective(directiva) : responseBuilder
}

/**
 * En dispositivos con pantalla, despues de una accion la sesion sigue abierta
 * con un reprompt corto: asi se pueden tocar varias notas seguidas. Sin APL no
 * toca el builder (cada accion sigue cerrando como antes).
 */
export function mantenerAbiertaEnPantalla(handlerInput, responseBuilder) {
  if (!soportaApl(handlerInput)) return responseBuilder
  return responseBuilder.reprompt(REPREGUNTA_PANTALLA).withShouldEndSession(false)
}
