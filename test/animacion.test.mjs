import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

import documento from '../src/apl/pantalla.json' with { type: 'json' }

const RAIZ = fileURLToPath(new URL('..', import.meta.url))
const AVG_ARCHIVO = 'public/apl/animacion-v1.json'
const AVG_RUTA = fileURLToPath(new URL(`../${AVG_ARCHIVO}`, import.meta.url))
const AVG_TEXTO = readFileSync(AVG_RUTA, 'utf8')
const AVG = JSON.parse(AVG_TEXTO)
const URL_ANIMACION = 'https://dev--morning-log.netlify.app/apl/animacion-v1.json'
const LOTTIE = 'assets/lottie-animation.json'

test('APL: la animacion va al pie de la columna izquierda y se carga por URL (no inline)', () => {
  const izq = documento.mainTemplate.items[0].item.items[0]
  assert.equal(izq.id, 'columnaIzquierda')
  assert.equal(izq.justifyContent, 'spaceBetween')

  // El grupo inferior queda anclado abajo: ayuda arriba y animacion al final.
  const pie = izq.items[1]
  assert.equal(pie.id, 'pieIzquierdo')
  assert.equal(pie.items.length, 2)

  const ayuda = pie.items[0]
  assert.equal(ayuda.type, 'Text')
  assert.equal(ayuda.when, '${pantalla.mostrarAyuda}')

  const fila = pie.items[1]
  assert.equal(fila.id, 'filaAnimacion')
  assert.equal(fila.direction, 'row')
  assert.equal(fila.spacing, 12)

  const vg = fila.items[0]
  assert.equal(vg.type, 'VectorGraphic')
  assert.equal(vg.id, 'animacion')
  assert.equal(vg.source, URL_ANIMACION)
  assert.equal(vg.width, 140)
  assert.equal(vg.height, 140)
  assert.equal(vg.scale, 'best-fit')
  assert.equal(vg.align, 'bottom-left')

  // La URL tiene que apuntar al archivo estatico que publica Netlify.
  const url = new URL(vg.source)
  assert.equal(url.protocol, 'https:')
  assert.equal(url.pathname, '/' + AVG_ARCHIVO.replace(/^public\//, ''))

  // El AVG no viaja en la respuesta RenderDocument.
  assert.equal(documento.graphics, undefined)
  assert.doesNotMatch(JSON.stringify(documento), /"type":"AVG"/)
  assert.ok(Buffer.byteLength(JSON.stringify(documento)) < 30_000)
})

test('AVG: el archivo es un vector valido, animado y de tamano acotado', () => {
  assert.equal(AVG.type, 'AVG')
  assert.equal(AVG.version, '1.2')
  assert.equal(AVG.width, 1000)
  assert.equal(AVG.height, 1000)
  assert.ok(AVG.items && typeof AVG.items === 'object')
  assert.ok(Array.isArray(AVG.resources) && AVG.resources.length > 0)

  // El conversor calcula frame a partir de elapsedTime (animacion en loop).
  const bind = AVG.items.bind
  assert.ok(Array.isArray(bind))
  const nombres = bind.map((entrada) => entrada.name)
  assert.ok(nombres.includes('frame'))
  assert.match(JSON.stringify(bind), /elapsedTime/)
  assert.match(AVG_TEXTO, /@ease\d+\(frame\)/)

  // Tiene que seguir siendo liviano para servirse desde Netlify.
  assert.ok(Buffer.byteLength(AVG_TEXTO) < 200_000)
})

test('Netlify: /apl/* se sirve publico, con CORS y cache de larga duracion', () => {
  const toml = readFileSync(new URL('../netlify.toml', import.meta.url), 'utf8')
  const bloques = toml.split('[[headers]]').slice(1)
  const bloque = bloques.find((texto) => /for\s*=\s*"\/apl\/\*"/.test(texto))
  assert.ok(bloque, 'falta el bloque [[headers]] para /apl/*')
  assert.match(bloque, /Access-Control-Allow-Origin\s*=\s*"\*"/)
  assert.match(bloque, /Cache-Control\s*=\s*"public, max-age=31536000, immutable"/)
})

test('scripts/convertir-lottie.mjs regenera exactamente el AVG versionado', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'morning-log-lottie-'))
  try {
    const salida = join(tmp, 'animacion.json')
    const ok = spawnSync(process.execPath, ['scripts/convertir-lottie.mjs', LOTTIE, salida], {
      cwd: RAIZ,
      encoding: 'utf8',
    })
    assert.equal(ok.status, 0, ok.stderr)
    assert.match(ok.stdout, /AVG generado/)
    assert.equal(readFileSync(salida, 'utf8'), AVG_TEXTO)

    const falta = spawnSync(process.execPath, ['scripts/convertir-lottie.mjs', 'no-existe.json', salida], {
      cwd: RAIZ,
      encoding: 'utf8',
    })
    assert.equal(falta.status, 1)
    assert.match(falta.stderr, /No se pudo leer el Lottie/)
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})
