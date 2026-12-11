import { buscarPorTexto, notaEnPosicion } from './notas-busqueda.mjs'

const sinLa = (valor) => String(valor ?? '').trim().replace(/^la\s+/i, '')

/**
 * Resuelve "cual nota" a partir de los slots del intent.
 *
 * Si el slot de texto trae una posicion ("borra la primera"), se resuelve por
 * posicion: en un borrado, elegir la nota equivocada es peor que ignorar el atajo.
 *
 * @param {{texto?: string}[]} pendientes
 * @param {Record<string, {value?: string}>} [slots]
 * @returns {{resultado: object, origen: 'posicion'|'texto', etiqueta?: string}}
 */
export function resolverPorSlots(pendientes, slots = {}) {
  const posicion = slots.posicion?.value
  if (posicion) {
    return { resultado: notaEnPosicion(pendientes, posicion), origen: 'posicion', etiqueta: sinLa(posicion) }
  }

  const texto = slots.texto?.value?.trim()
  if (!texto) return { resultado: { tipo: 'sin-texto' }, origen: 'texto' }

  const comoPosicion = notaEnPosicion(pendientes, texto)
  if (comoPosicion.tipo === 'ok') {
    return { resultado: comoPosicion, origen: 'posicion', etiqueta: sinLa(texto) }
  }

  return { resultado: buscarPorTexto(pendientes, texto), origen: 'texto', etiqueta: texto }
}
