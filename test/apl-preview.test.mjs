import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

import { construirPreview, ESCENARIOS } from '../scripts/apl-preview.mjs'

const RAIZ = fileURLToPath(new URL('..', import.meta.url))
const SCRIPT = fileURLToPath(new URL('../scripts/apl-preview.mjs', import.meta.url))
const FECHA = new Date('2026-12-18T15:00:00-03:00')

test('cada escenario produce un data source pantalla valido', () => {
  for (const nombre of Object.keys(ESCENARIOS)) {
    const preview = construirPreview(nombre, { fecha: FECHA })
    assert.deepEqual(Object.keys(preview), ['pantalla'], nombre)
    const pantalla = preview.pantalla
    assert.equal(typeof pantalla.saludo, 'string', nombre)
    assert.equal(typeof pantalla.fecha, 'string', nombre)
    for (const campo of ['tieneClima', 'sinClima', 'tieneNotas', 'vacia', 'sinNotas', 'mostrarAyuda']) {
      assert.equal(typeof pantalla[campo], 'boolean', `${nombre}.${campo}`)
    }
    assert.ok(Array.isArray(pantalla.notas), `${nombre}.notas`)
    assert.equal(typeof pantalla.totalTexto, 'string', `${nombre}.totalTexto`)
    assert.equal(typeof pantalla.mensaje, 'string', `${nombre}.mensaje`)
    assert.equal(typeof pantalla.clima.actual, 'string', `${nombre}.clima.actual`)
  }
})

test('los escenarios cubren los estados de la pantalla', () => {
  const conNotas = construirPreview('con-notas', { fecha: FECHA }).pantalla
  assert.equal(conNotas.tieneNotas, true)
  assert.equal(conNotas.vacia, false)
  assert.equal(conNotas.sinNotas, false)
  assert.equal(conNotas.notas.length, 3)
  assert.equal(conNotas.totalTexto, '3 pendientes')
  assert.equal(conNotas.mensaje, '')

  const conMensaje = construirPreview('con-mensaje', { fecha: FECHA }).pantalla
  assert.match(conMensaje.mensaje, /^Anotado: /)
  assert.equal(conMensaje.notas.length, 3)

  const vacia = construirPreview('vacia', { fecha: FECHA }).pantalla
  assert.equal(vacia.vacia, true)
  assert.equal(vacia.tieneNotas, false)
  assert.deepEqual(vacia.notas, [])
  assert.equal(vacia.totalTexto, 'Sin pendientes')

  const sinClima = construirPreview('sin-clima', { fecha: FECHA }).pantalla
  assert.equal(sinClima.sinClima, true)
  assert.equal(sinClima.tieneClima, false)
  assert.equal(sinClima.notas.length, 3)

  const sinNotas = construirPreview('sin-notas', { fecha: FECHA }).pantalla
  assert.equal(sinNotas.sinNotas, true)
  assert.equal(sinNotas.tieneNotas, false)
  assert.deepEqual(sinNotas.notas, [])
})

test('construirPreview rechaza escenarios desconocidos', () => {
  assert.throws(() => construirPreview('no-existe', { fecha: FECHA }), /Escenario desconocido/)
})

test('CLI: imprime JSON valido, lista escenarios y falla con uno desconocido', () => {
  const ok = spawnSync(process.execPath, [SCRIPT, 'vacia'], { cwd: RAIZ, encoding: 'utf8' })
  assert.equal(ok.status, 0, ok.stderr)
  const preview = JSON.parse(ok.stdout)
  assert.equal(preview.pantalla.vacia, true)

  const porDefecto = spawnSync(process.execPath, [SCRIPT], { cwd: RAIZ, encoding: 'utf8' })
  assert.equal(porDefecto.status, 0, porDefecto.stderr)
  const previewDefecto = JSON.parse(porDefecto.stdout)
  assert.equal(previewDefecto.pantalla.notas.length, 3)

  const malo = spawnSync(process.execPath, [SCRIPT, 'no-existe'], { cwd: RAIZ, encoding: 'utf8' })
  assert.equal(malo.status, 1)
  assert.match(malo.stderr, /Escenario desconocido/)
  assert.equal(malo.stdout, '')

  const lista = spawnSync(process.execPath, [SCRIPT, '--lista'], { cwd: RAIZ, encoding: 'utf8' })
  assert.equal(lista.status, 0, lista.stderr)
  for (const nombre of Object.keys(ESCENARIOS)) {
    assert.match(lista.stdout, new RegExp(nombre))
  }

  const opcionMala = spawnSync(process.execPath, [SCRIPT, '--no-existe'], {
    cwd: RAIZ,
    encoding: 'utf8',
  })
  assert.equal(opcionMala.status, 1)
  assert.match(opcionMala.stderr, /Opcion desconocida/)
})
