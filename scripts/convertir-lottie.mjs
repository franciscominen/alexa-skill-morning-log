#!/usr/bin/env node
/**
 * Convierte un archivo Lottie (JSON de Bodymovin) a AVG (Alexa Vector Graphics)
 * usando el conversor oficial apl-translator-lottie.
 *
 * Uso:
 *   npm run apl:lottie
 *   node scripts/convertir-lottie.mjs [entrada.json] [salida.json]
 *
 * Por defecto lee assets/lottie-animation.json y escribe
 * public/apl/animacion-v1.json (minificado). El AVG se sirve como archivo
 * estatico desde Netlify y la pantalla lo referencia por URL, asi que no viaja
 * en cada respuesta RenderDocument.
 *
 * Si cambia la animacion, genera un archivo con otra version (animacion-v2.json)
 * y actualiza la URL en src/apl/pantalla.json: el dispositivo cachea por URL.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { convertWithStats } from 'apl-translator-lottie'

const RAIZ = fileURLToPath(new URL('..', import.meta.url))
const ENTRADA_POR_DEFECTO = 'assets/lottie-animation.json'
const SALIDA_POR_DEFECTO = 'public/apl/animacion-v1.json'

function describirError(error) {
  if (typeof error === 'string') return error
  return [error?.id, error?.message].filter(Boolean).join(': ') || String(error)
}

/**
 * Convierte el Lottie y devuelve el AVG (objeto listo para serializar) junto
 * con los avisos del conversor.
 *
 * @param {object} lottie JSON del archivo Lottie ya parseado
 * @returns {{ avg: object, avisos: string[], erroresInternos: string[] }}
 */
export function convertirAAvg(lottie) {
  const erroresInternos = []
  const consoleErrorOriginal = console.error
  // El conversor loguea stacks completos cuando una feature no soportada
  // (por ejemplo Trim Paths) falla dentro de un grupo; los resumimos.
  console.error = (...args) => {
    erroresInternos.push(args.map((arg) => (arg instanceof Error ? arg.message : String(arg))).join(' '))
  }

  let resultado
  try {
    resultado = convertWithStats(lottie)
  } finally {
    console.error = consoleErrorOriginal
  }

  const { data, status } = resultado
  if (!data) {
    throw new Error('El conversor no devolvio ningun documento APL.')
  }

  const documento = JSON.parse(data)
  const graficos = documento.graphics ?? {}
  const nombre = Object.keys(graficos).find((clave) => graficos[clave]?.type === 'AVG')
  if (!nombre) {
    throw new Error('El conversor no genero ningun grafico AVG en graphics.')
  }

  const avg = graficos[nombre]
  if (!avg.items) {
    throw new Error('El AVG generado no tiene items.')
  }

  const avisos = (status?.errors ?? []).map(describirError)
  return { avg, avisos, erroresInternos }
}

async function main(argv) {
  const [entradaArg, salidaArg] = argv
  const entrada = resolve(RAIZ, entradaArg ?? ENTRADA_POR_DEFECTO)
  const salida = resolve(RAIZ, salidaArg ?? SALIDA_POR_DEFECTO)

  let lottie
  try {
    lottie = JSON.parse(await readFile(entrada, 'utf8'))
  } catch (error) {
    console.error(`No se pudo leer el Lottie ${relative(RAIZ, entrada)}: ${error.message}`)
    return 1
  }

  let conversion
  try {
    conversion = convertirAAvg(lottie)
  } catch (error) {
    console.error(error.message)
    return 1
  }

  const { avg, avisos, erroresInternos } = conversion
  const json = JSON.stringify(avg) + '\n'
  await mkdir(dirname(salida), { recursive: true })
  await writeFile(salida, json)

  const frameRate = Number(lottie.fr) || 0
  const duracion = frameRate > 0 ? ((Number(lottie.op) - Number(lottie.ip)) / frameRate).toFixed(2) : '?'
  console.log(`AVG generado: ${relative(RAIZ, salida)}`)
  console.log(`  tamano: ${new TextEncoder().encode(json).length} bytes`)
  console.log(`  lienzo: ${avg.width}x${avg.height}, ${duracion} s a ${frameRate} fps`)

  if (avisos.length > 0 || erroresInternos.length > 0) {
    console.log('  avisos del conversor (revisar en el Echo Show):')
    for (const aviso of avisos) console.log(`    - ${aviso}`)
    for (const error of new Set(erroresInternos)) console.log(`    - ${error}`)
  }
  return 0
}

const esPrincipal =
  process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url

if (esPrincipal) {
  process.exitCode = await main(process.argv.slice(2))
}
