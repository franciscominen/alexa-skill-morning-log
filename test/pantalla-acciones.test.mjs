import assert from 'node:assert/strict'
import test from 'node:test'

import { MAX_TEXTO_NOTA, validarAccionPantalla } from '../src/apl/acciones.mjs'

const ID = '1f0c9c2e-6a1b-4c1e-9f3a-123456789abc'

test('completar acepta un UUID valido', () => {
  assert.deepEqual(validarAccionPantalla(['completar', ID]), {
    tipo: 'ok',
    accion: 'completar',
    id: ID,
  })
})

test('borrar y eliminar ya no son acciones validas', () => {
  for (const accion of ['borrar', 'eliminar']) {
    const resultado = validarAccionPantalla([accion, ID])
    assert.equal(resultado.tipo, 'invalida')
    assert.equal(resultado.motivo, 'accion-desconocida')
  }
})

test('completar rechaza ids invalidos', () => {
  const invalidos = [undefined, null, 123, '', 'nota-1', `${ID}x`, '1f0c9c2e-6a1b-1c1e-9f3a-123456789abc']
  for (const id of invalidos) {
    const resultado = validarAccionPantalla(['completar', id])
    assert.equal(resultado.tipo, 'invalida', String(id))
    assert.equal(resultado.motivo, 'id-invalido')
  }
})

test('agregar recorta espacios y acepta hasta el limite', () => {
  assert.deepEqual(validarAccionPantalla(['agregar', '  comprar pan  ']), {
    tipo: 'ok',
    accion: 'agregar',
    texto: 'comprar pan',
  })
  assert.equal(validarAccionPantalla(['agregar', 'x'.repeat(MAX_TEXTO_NOTA)]).tipo, 'ok')
})

test('agregar rechaza vacio, no-string y texto demasiado largo', () => {
  for (const valor of [undefined, null, 42, '', '   \n  ']) {
    const resultado = validarAccionPantalla(['agregar', valor])
    assert.equal(resultado.tipo, 'invalida')
    assert.ok(['sin-texto', 'texto-vacio'].includes(resultado.motivo))
  }

  const largo = validarAccionPantalla(['agregar', 'x'.repeat(MAX_TEXTO_NOTA + 1)])
  assert.equal(largo.tipo, 'invalida')
  assert.equal(largo.motivo, 'texto-largo')
})

test('argumentos ausentes o acciones desconocidas no pasan', () => {
  for (const args of [undefined, null, 'completar', {}, []]) {
    const resultado = validarAccionPantalla(args)
    assert.equal(resultado.tipo, 'invalida')
  }
  const desconocida = validarAccionPantalla(['reiniciar', ID])
  assert.equal(desconocida.tipo, 'invalida')
  assert.equal(desconocida.motivo, 'accion-desconocida')
})
