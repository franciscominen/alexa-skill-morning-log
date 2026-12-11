/**
 * Resolucion de "cual nota" a partir de lo que dijo el usuario.
 *
 * Dos caminos que no pueden convivir en un mismo intent (AMAZON.SearchQuery no se
 * combina con otros slots), por eso son intents separados y la resolucion vive aca.
 */

/** Minusculas, sin tildes, sin puntuacion: "Café." y "cafe" tienen que coincidir. */
export const normalizar = (texto) =>
  String(texto ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9ñ ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

/**
 * Palabras sin articulos, preposiciones ni muletillas.
 *
 * El usuario dice "borra la nota DEL cafe" pero la nota dice "comprar cafe de
 * colombia": si se cuentan las palabras vacias, la coincidencia se cae.
 */
const VACIAS = new Set([
  'de',
  'del',
  'la',
  'el',
  'los',
  'las',
  'un',
  'una',
  'unos',
  'unas',
  'al',
  'y',
  'o',
  'que',
  'mi',
  'mis',
  'para',
  'por',
  'con',
  'en',
])

const palabras = (texto) =>
  new Set(normalizar(texto).split(' ').filter((palabra) => palabra && !VACIAS.has(palabra)))

/** Debajo de esto consideramos que no hay coincidencia. */
const UMBRAL = 0.5

/** Dos puntajes a menos de esto se consideran empate: hay que preguntar. */
const EMPATE = 0.05

/**
 * Busca una nota por texto libre.
 *
 * Puntaje: identico (1), contenido (0.9), o proporcion de palabras en comun (<=0.8).
 * Buscar por palabras, y no por substring, permite "el gas" -> "pagar el gas".
 *
 * @returns {{tipo:'ok', nota:object, indice:number}
 *   | {tipo:'sin-notas'}
 *   | {tipo:'sin-texto'}
 *   | {tipo:'no-encontrada'}
 *   | {tipo:'ambigua', candidatas:object[]}}
 */
export function buscarPorTexto(notas, texto) {
  if (notas.length === 0) return { tipo: 'sin-notas' }

  const buscado = normalizar(texto)
  if (!buscado) return { tipo: 'sin-texto' }

  const buscadas = palabras(texto)
  // Si despues de sacar palabras vacias no queda nada ("la", "del"), no hay nada
  // que buscar: es mejor pedir el texto de nuevo que arriesgar una nota al azar.
  if (buscadas.size === 0) return { tipo: 'sin-texto' }

  const puntuadas = notas
    .map((nota, indice) => {
      const propia = normalizar(nota.texto)
      if (propia === buscado) return { nota, indice, puntaje: 1 }
      if (propia.includes(buscado)) return { nota, indice, puntaje: 0.9 }

      const propias = palabras(nota.texto)
      let comunes = 0
      for (const palabra of buscadas) {
        if (propias.has(palabra)) comunes++
      }
      return { nota, indice, puntaje: (comunes / buscadas.size) * 0.8 }
    })
    .sort((a, b) => b.puntaje - a.puntaje)

  const [primera, segunda] = puntuadas
  if (!primera || primera.puntaje < UMBRAL) return { tipo: 'no-encontrada' }

  if (segunda && segunda.puntaje >= UMBRAL && Math.abs(primera.puntaje - segunda.puntaje) < EMPATE) {
    return {
      tipo: 'ambigua',
      candidatas: puntuadas.filter((p) => p.puntaje >= UMBRAL).map((p) => p.nota),
    }
  }

  return { tipo: 'ok', nota: primera.nota, indice: primera.indice }
}

/**
 * Valores del slot PosicionNota. Alexa entrega el valor canonico, pero se aceptan
 * los sinonimos por si el modelo cambia o llega el texto original.
 */
const POSICIONES = new Map([
  ['primera', 0],
  ['uno', 0],
  ['1', 0],
  ['segunda', 1],
  ['dos', 1],
  ['2', 1],
  ['tercera', 2],
  ['tres', 2],
  ['3', 2],
  ['cuarta', 3],
  ['cuatro', 3],
  ['4', 3],
  ['quinta', 4],
  ['cinco', 4],
  ['5', 4],
  ['ultima', -1],
])

/** "la primera nota" -> "primera": tolera articulo y la palabra "nota". */
const limpiarPosicion = (valor) => {
  let limpio = normalizar(valor).replace(/^la\s+/, '')
  if (!POSICIONES.has(limpio)) limpio = limpio.replace(/\s+nota$/, '')
  return limpio
}

/**
 * Nota por posicion. La lista viene con las mas nuevas primero, asi que "la
 * primera" es lo ultimo que se agrego y -1 es la mas vieja.
 *
 * @returns {{tipo:'ok', nota:object, indice:number}
 *   | {tipo:'sin-notas'}
 *   | {tipo:'posicion-invalida'}
 *   | {tipo:'fuera-de-rango', total:number}}
 */
export function notaEnPosicion(notas, valor) {
  if (notas.length === 0) return { tipo: 'sin-notas' }

  const indice = POSICIONES.get(limpiarPosicion(valor))
  if (indice === undefined) return { tipo: 'posicion-invalida' }

  const real = indice === -1 ? notas.length - 1 : indice
  if (real >= notas.length) return { tipo: 'fuera-de-rango', total: notas.length }

  return { tipo: 'ok', nota: notas[real], indice: real }
}
