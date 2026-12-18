const NUMEROS = [
  'cero',
  'una',
  'dos',
  'tres',
  'cuatro',
  'cinco',
  'seis',
  'siete',
  'ocho',
  'nueve',
  'diez',
]

const enPalabras = (n) => NUMEROS[n] ?? String(n)

const sinPuntoFinal = (texto) => String(texto ?? '').trim().replace(/[.?!]+$/, '')

/** "a", "a y b", "a; b; y c" — con dos items no hace falta punto y coma. */
const enumerar = (items) => {
  if (items.length <= 1) return items.join('')
  if (items.length === 2) return `${items[0]} y ${items[1]}`
  return `${items.slice(0, -1).join('; ')}; y ${items.at(-1)}`
}

/**
 * Frase con las notas pendientes para leer en voz alta (espanol neutro).
 *
 * Se limita la cantidad para que el mensaje no se vuelva un monologo: las notas
 * nuevas quedan primero, y si hay mas se avisa cuantas quedan.
 *
 * @param {{ texto: string }[]} notas
 * @param {{ maximo?: number }} [opciones]
 */
export function fraseNotasPendientes(notas, { maximo = 3 } = {}) {
  if (notas.length === 0) return 'No tienes notas pendientes.'

  const cantidad = notas.length
  const encabezado =
    cantidad === 1
      ? 'Tienes una nota pendiente'
      : `Tienes ${enPalabras(cantidad)} notas pendientes`

  const visibles = notas.slice(0, maximo).map((nota) => sinPuntoFinal(nota.texto))
  const restantes = cantidad - visibles.length

  let frase = `${encabezado}: ${enumerar(visibles)}.`
  if (restantes > 0) frase += ` Y ${enPalabras(restantes)} más.`
  return frase
}

/** "Ahora tienes dos notas pendientes." — confirmacion al agregar, sin repetir el texto. */
export function fraseCantidadPendientes(cantidad) {
  return cantidad === 1
    ? 'Ahora tienes una nota pendiente.'
    : `Ahora tienes ${enPalabras(cantidad)} notas pendientes.`
}

/** Confirmacion al agregar, tanto por voz como desde la pantalla. */
export function fraseAnotado(nota, cantidad) {
  return `Anotado: ${sinPuntoFinal(nota.texto)}. ${fraseCantidadPendientes(cantidad)}`
}

/** Cierre despues de completar o borrar. */
export function fraseRestantes(cantidad) {
  if (cantidad === 0) return 'Ya no tienes notas pendientes.'
  if (cantidad === 1) return 'Te queda una nota pendiente.'
  return `Te quedan ${enPalabras(cantidad)} notas pendientes.`
}

export function fraseCompletada(nota, restantes, { posicion } = {}) {
  const intro = posicion ? `Listo, completaste la ${posicion}: ` : 'Listo, completaste: '
  return `${intro}${sinPuntoFinal(nota.texto)}. ${fraseRestantes(restantes)}`
}

export function fraseBorrada(nota, restantes, { posicion } = {}) {
  const intro = posicion ? `Listo, borré la ${posicion}: ` : 'Listo, borré la nota: '
  return `${intro}${sinPuntoFinal(nota.texto)}. ${fraseRestantes(restantes)}`
}

/**
 * Traduce un resultado fallido de la busqueda a una frase util.
 * Nunca dejamos al usuario sin saber que paso ni que puede decir.
 *
 * @param {{tipo:string, total?:number, candidatas?:{texto:string}[]}} resultado
 * @param {{texto:string}[]} pendientes
 */
export function fraseNoSePudo(resultado, pendientes) {
  switch (resultado.tipo) {
    case 'sin-notas':
      return 'No tienes notas pendientes.'
    case 'sin-texto':
      return 'No entendí cuál nota. Intenta de nuevo.'
    case 'posicion-invalida':
      return 'No entendí cuál. Puedes decir la primera, la segunda o la última.'
    case 'fuera-de-rango':
      return `Solo tienes ${resultado.total === 1 ? 'una nota pendiente' : `${enPalabras(resultado.total)} notas pendientes`}.`
    case 'ambigua':
      return (
        `Hay ${enPalabras(resultado.candidatas.length)} notas parecidas: ` +
        `${enumerar(resultado.candidatas.map((nota) => sinPuntoFinal(nota.texto)))}. ` +
        'Dime cuál con un poco más de texto.'
      )
    case 'no-encontrada':
      return `No encontré esa nota. ${fraseNotasPendientes(pendientes)}`
    default:
      return 'No pude hacer eso ahora. Intenta de nuevo en un momento.'
  }
}
