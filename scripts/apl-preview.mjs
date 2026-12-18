#!/usr/bin/env node
/**
 * Genera el Data JSON para previsualizar src/apl/pantalla.json en el APL
 * Authoring Tool: https://developer.amazon.com/alexa/console/ask/displays
 *
 * Uso:
 *   npm run apl:preview -- [escenario] [--copiar]
 *   node scripts/apl-preview.mjs [escenario] [--copiar]
 *
 * En el authoring tool:
 *   1. Pestaña "APL Document": pegar el contenido de src/apl/pantalla.json.
 *   2. Pestaña "Data JSON": pegar la salida de este script (o usar --copiar).
 *
 * Los datos salen de datosPantalla(), la misma funcion que usa el backend, asi
 * que el preview respeta el escapado y la forma exacta del data source.
 */
import { spawnSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { datosPantalla } from '../src/apl/pantalla.mjs'

const SALUDO = '¿Qué onda Pancho? Buenas tardes'
const CLIMA = {
  temperatura: 28,
  condicionDia: 'Tormenta por la mañana',
  maxima: 30,
  minima: 19,
}
const NOTAS = [
  { id: '11111111-1111-4111-8111-111111111111', texto: 'pagar el gas' },
  { id: '22222222-2222-4222-8222-222222222222', texto: 'comprar pan' },
  { id: '33333333-3333-4333-8333-333333333333', texto: 'ver el video del curso' },
]

export const ESCENARIOS = {
  'con-notas': {
    descripcion: 'Clima, tres notas pendientes y sin mensaje.',
    datos: { saludo: SALUDO, clima: CLIMA, notas: NOTAS, mensaje: '' },
  },
  'con-mensaje': {
    descripcion: 'Como con-notas, pero con el banner de confirmacion.',
    datos: {
      saludo: SALUDO,
      clima: CLIMA,
      notas: NOTAS,
      mensaje: 'Anotado: comprar pan. Ahora tienes tres notas pendientes.',
    },
  },
  vacia: {
    descripcion: 'Clima y lista vacia ("No tienes notas pendientes.").',
    datos: { saludo: SALUDO, clima: CLIMA, notas: [], mensaje: '' },
  },
  'sin-clima': {
    descripcion: 'Sin datos del clima (tarjeta de aviso) y con notas.',
    datos: { saludo: SALUDO, clima: null, notas: NOTAS, mensaje: '' },
  },
  'sin-notas': {
    descripcion: 'Falla la lectura de las notas (aviso) y sin mensaje.',
    datos: { saludo: SALUDO, clima: CLIMA, notas: null, mensaje: '' },
  },
}

/**
 * @param {keyof typeof ESCENARIOS} [escenario]
 * @param {{ fecha?: Date }} [opciones]
 * @returns {{ pantalla: ReturnType<typeof datosPantalla> }}
 */
export function construirPreview(escenario = 'con-notas', { fecha = new Date() } = {}) {
  const elegido = ESCENARIOS[escenario]
  if (!elegido) {
    throw new Error(
      `Escenario desconocido: ${escenario}. Usa uno de: ${Object.keys(ESCENARIOS).join(', ')}`,
    )
  }
  return { pantalla: datosPantalla({ ...elegido.datos, fecha }) }
}

function uso() {
  const lineas = [
    'Uso: npm run apl:preview -- [escenario] [--copiar]',
    '',
    'Escenarios:',
    ...Object.entries(ESCENARIOS).map(([nombre, { descripcion }]) => `  ${nombre.padEnd(12)} ${descripcion}`),
    '',
    'Opciones:',
    '  --copiar, -c   Copia el JSON al portapapeles (pbcopy en macOS).',
    '  --lista        Muestra los escenarios disponibles.',
    '  --ayuda, -h    Muestra esta ayuda.',
    '',
    'Pegalo en la pestana "Data JSON" de https://developer.amazon.com/alexa/console/ask/displays',
    '(en "APL Document" va el contenido de src/apl/pantalla.json).',
  ]
  return lineas.join('\n')
}

function copiarAlPortapapeles(texto) {
  const resultado = spawnSync('pbcopy', { input: texto })
  if (resultado.error || resultado.status !== 0) {
    throw new Error('No se pudo copiar con pbcopy. ¿Estas en macOS? Redirigi la salida a mano.')
  }
}

function main(argv) {
  const opciones = argv.filter((arg) => arg.startsWith('-'))
  const posicionales = argv.filter((arg) => !arg.startsWith('-'))
  const copiar = opciones.includes('--copiar') || opciones.includes('-c')
  const lista = opciones.includes('--lista')
  const ayuda = opciones.includes('--ayuda') || opciones.includes('-h')

  if (ayuda || lista) {
    console.log(lista && !ayuda ? uso().split('\n').slice(0, 8).join('\n') : uso())
    return 0
  }

  const desconocidas = opciones.filter((opcion) => !['--copiar', '-c'].includes(opcion))
  if (desconocidas.length > 0) {
    console.error(`Opcion desconocida: ${desconocidas.join(' ')}\n`)
    console.error(uso())
    return 1
  }

  const escenario = posicionales[0] ?? 'con-notas'
  if (posicionales.length > 1) {
    console.error(`Sobra un argumento: ${posicionales[1]}\n`)
    console.error(uso())
    return 1
  }

  let preview
  try {
    preview = construirPreview(escenario)
  } catch (error) {
    console.error(error.message)
    return 1
  }

  const json = JSON.stringify(preview, null, 2) + '\n'
  process.stdout.write(json)

  if (copiar) {
    try {
      copiarAlPortapapeles(json)
      console.error(`Listo: ${escenario} copiado al portapapeles (pegalo en la pestana "Data JSON")`)
    } catch (error) {
      console.error(error.message)
      return 1
    }
  }
  return 0
}

const esPrincipal =
  process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url

if (esPrincipal) {
  process.exitCode = main(process.argv.slice(2))
}
