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
