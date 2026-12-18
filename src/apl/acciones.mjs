/**
 * Acciones que llegan desde la pantalla APL (toques y teclado en pantalla).
 *
 * La pantalla es entrada no confiable igual que un intent: todo lo que llega en
 * `arguments` se valida antes de tocar Blobs. De aca sale un resultado puro que
 * el handler consume; asi se puede testear sin Alexa ni red.
 */

export const MAX_TEXTO_NOTA = 200

/** IDs generados por randomUUID() en src/services/notas.mjs (UUID v4). */
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

const invalida = (motivo, accion) => ({ tipo: 'invalida', motivo, accion })

/**
 * @param {unknown} argumentos argumentos del request Alexa.Presentation.APL.UserEvent
 * @returns {{tipo:'ok', accion:'completar'|'borrar', id:string}
 *   | {tipo:'ok', accion:'agregar', texto:string}
 *   | {tipo:'invalida', motivo:string, accion?:unknown}}
 */
export function validarAccionPantalla(argumentos) {
  if (!Array.isArray(argumentos)) return invalida('sin-argumentos')

  const [accion, valor] = argumentos

  if (accion === 'completar' || accion === 'borrar') {
    if (typeof valor !== 'string' || !UUID_V4.test(valor)) {
      return invalida('id-invalido', accion)
    }
    return { tipo: 'ok', accion, id: valor }
  }

  if (accion === 'agregar') {
    if (typeof valor !== 'string') return invalida('sin-texto', accion)
    const texto = valor.trim()
    if (!texto) return invalida('texto-vacio', accion)
    if (texto.length > MAX_TEXTO_NOTA) return invalida('texto-largo', accion)
    return { tipo: 'ok', accion, texto }
  }

  return invalida('accion-desconocida', accion)
}
