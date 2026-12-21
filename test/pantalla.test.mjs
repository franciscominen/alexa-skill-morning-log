import assert from 'node:assert/strict'
import test, { mock } from 'node:test'

import {
  conPantalla,
  datosPantalla,
  directivaPantalla,
  escaparTextoApl,
  formatearFecha,
  mantenerAbiertaEnPantalla,
  soportaApl,
  TOKEN_PANTALLA,
} from '../src/apl/pantalla.mjs'
import { AgregarNotaHandler } from '../src/handlers/agregar-nota.mjs'
import { ClimaHandler } from '../src/handlers/clima.mjs'
import { CompletarPorTextoHandler } from '../src/handlers/completar.mjs'
import { LaunchHandler } from '../src/handlers/launch.mjs'
import { NotasHandler } from '../src/handlers/notas.mjs'
import { PantallaHandler } from '../src/handlers/pantalla.mjs'
import { REPREGUNTA, REPREGUNTA_PANTALLA } from '../src/lib/dialogo-voz.mjs'
import { servicios } from '../src/services/index.mjs'
import documento from '../src/apl/pantalla.json' with { type: 'json' }

test.afterEach(() => mock.restoreAll())

const USER_ID = 'amzn1.ask.account.EJEMPLO'
const NOTA_1 = { id: '11111111-1111-4111-8111-111111111111', texto: 'comprar café' }
const NOTA_2 = { id: '22222222-2222-4222-8222-222222222222', texto: 'pagar el gas' }
const NOTA_NUEVA = { id: '33333333-3333-4333-8333-333333333333', texto: 'comprar pan' }

const clima = {
  temperatura: 22,
  sensacion: 22,
  maxima: 28,
  minima: 15,
  probabilidadLluvia: 0,
  condicion: 'cielo despejado',
  codigoDia: 0,
  condicionDia: 'cielo despejado',
  franjas: null,
}

const APL = { 'Alexa.Presentation.APL': { runtime: { maxVersion: '2024.3' } } }

function crearEntrada({
  request = { type: 'LaunchRequest' },
  apl = false,
  atributos = {},
  userId = USER_ID,
} = {}) {
  const estado = {
    speaks: [],
    reprompts: [],
    directives: [],
    endSession: undefined,
    atributos: { ...atributos },
  }

  const builder = {
    speak(texto) {
      estado.speaks.push(texto)
      return this
    },
    reprompt(texto) {
      estado.reprompts.push(texto)
      return this
    },
    withShouldEndSession(valor) {
      estado.endSession = valor
      return this
    },
    addDirective(directiva) {
      estado.directives.push(directiva)
      return this
    },
    getResponse() {
      return estado
    },
  }

  const handlerInput = {
    requestEnvelope: {
      request,
      context: {
        System: {
          user: { userId },
          device: { supportedInterfaces: apl ? APL : {} },
        },
      },
    },
    attributesManager: {
      getSessionAttributes: () => estado.atributos,
      setSessionAttributes: (nuevos) => {
        estado.atributos = nuevos
      },
    },
    responseBuilder: builder,
  }

  return { handlerInput, estado }
}

const intent = (name, slots = {}) => ({ type: 'IntentRequest', intent: { name, slots } })
const userEvent = (argumentos) => ({ type: 'Alexa.Presentation.APL.UserEvent', arguments: argumentos })
const silenciarWarn = () => mock.method(console, 'warn', () => {})

// --- constructores puros ---

test('soportaApl detecta la interfaz en el request', () => {
  assert.equal(soportaApl(crearEntrada({ apl: true }).handlerInput), true)
  assert.equal(soportaApl(crearEntrada({ apl: false }).handlerInput), false)
  assert.equal(soportaApl({ requestEnvelope: {} }), false)
})

test('datosPantalla arma clima, notas numeradas y fecha de Santa Fe', () => {
  const datos = datosPantalla({
    saludo: 'Buenas tardes, Pancho',
    clima,
    notas: [NOTA_1, NOTA_2],
    mensaje: 'Listo.',
    fecha: new Date('2026-12-17T15:00:00Z'),
  })

  assert.equal(datos.saludo, 'Buenas tardes, Pancho')
  assert.equal(datos.fecha, 'Jueves, 17 de diciembre')
  assert.equal(datos.tieneClima, true)
  assert.equal(datos.sinClima, false)
  assert.deepEqual(datos.clima, {
    actual: '22°',
    condicion: 'Cielo despejado',
    maxima: 'Máx 28°',
    minima: 'Mín 15°',
  })
  assert.equal(datos.tieneNotas, true)
  assert.equal(datos.vacia, false)
  assert.equal(datos.sinNotas, false)
  assert.equal(datos.totalTexto, '2 pendientes')
  assert.deepEqual(datos.notas, [
    { id: NOTA_1.id, numero: 1, texto: 'comprar café' },
    { id: NOTA_2.id, numero: 2, texto: 'pagar el gas' },
  ])
  assert.equal(datos.mensaje, 'Listo.')
  assert.equal(datos.mostrarAyuda, true)
})

test('datosPantalla representa lista vacia, fallo de notas y fallo de clima', () => {
  const vacia = datosPantalla({ saludo: 'Hola', clima, notas: [] })
  assert.equal(vacia.tieneNotas, false)
  assert.equal(vacia.vacia, true)
  assert.equal(vacia.sinNotas, false)
  assert.equal(vacia.totalTexto, 'Sin pendientes')
  assert.deepEqual(vacia.notas, [])

  const sinNotas = datosPantalla({ saludo: 'Hola', clima, notas: null })
  assert.equal(sinNotas.tieneNotas, false)
  assert.equal(sinNotas.vacia, false)
  assert.equal(sinNotas.sinNotas, true)
  assert.equal(sinNotas.totalTexto, '')
  assert.deepEqual(sinNotas.notas, [])

  const sinClima = datosPantalla({ saludo: 'Hola', clima: null, notas: [NOTA_1] })
  assert.equal(sinClima.tieneClima, false)
  assert.equal(sinClima.sinClima, true)
  assert.deepEqual(sinClima.clima, { actual: '', condicion: '', maxima: '', minima: '' })
})

test('el texto de las notas se escapa para el markup de APL', () => {
  assert.equal(escaparTextoApl('pagar <luz> & gas'), 'pagar &lt;luz&gt; &amp; gas')
  const datos = datosPantalla({
    saludo: 'Hola',
    clima,
    notas: [{ id: NOTA_1.id, texto: '<b>comprar</b> & café' }],
    mensaje: 'Anotado: <b>comprar</b> & café',
  })
  assert.equal(datos.notas[0].texto, '&lt;b&gt;comprar&lt;/b&gt; &amp; café')
  assert.equal(datos.mensaje, 'Anotado: &lt;b&gt;comprar&lt;/b&gt; &amp; café')
})

test('formatearFecha usa la zona horaria de Santa Fe', () => {
  // 01:00 UTC del 18 en Santa Fe todavia es 17.
  assert.equal(formatearFecha(new Date('2026-12-18T01:00:00Z')), 'Jueves, 17 de diciembre')
})

test('directivaPantalla solo se crea si el dispositivo soporta APL', () => {
  const datos = datosPantalla({ saludo: 'Hola', clima, notas: [NOTA_1] })

  const sinApl = crearEntrada({ apl: false }).handlerInput
  assert.equal(directivaPantalla(sinApl, datos), null)

  const conApl = crearEntrada({ apl: true }).handlerInput
  const directiva = directivaPantalla(conApl, datos)
  assert.equal(directiva.type, 'Alexa.Presentation.APL.RenderDocument')
  assert.equal(directiva.token, TOKEN_PANTALLA)
  assert.equal(directiva.document.version, '2024.3')
  assert.deepEqual(directiva.document.mainTemplate.parameters, ['pantalla'])
  assert.equal(directiva.datasources.pantalla, datos)
  assert.match(JSON.stringify(directiva.document), /\$\{pantalla\.saludo\}/)
})

test('APL: el campo de texto y el boton Agregar estan arriba de las notas y no hay Borrar', () => {
  const derecha = documento.mainTemplate.items[0].item.items[1]
  assert.equal(derecha.id, 'columnaDerecha')

  const cajaAgregar = derecha.items[1].item
  assert.equal(cajaAgregar.id, 'cajaAgregar')
  assert.deepEqual(cajaAgregar.bind, [{ name: 'textoNuevo', value: '' }])

  const fila = cajaAgregar.items[1]
  const campo = fila.items[0].item
  assert.equal(campo.type, 'EditText')
  assert.equal(campo.id, 'campoNota')
  assert.equal(campo.height, 40)
  assert.deepEqual(campo.onSubmit[0].arguments, ['agregar', '${event.source.text}'])
  assert.deepEqual(fila.items[1].onPress[0].arguments, ['agregar', '${textoNuevo}'])

  const texto = JSON.stringify(documento)
  assert.doesNotMatch(texto, /borrar/i)
  assert.match(texto, /QUE ONDA\? - ALEXA SKILL/)
  assert.match(texto, /"text":"Completar"/)
  assert.doesNotMatch(texto, /"text":"Borrar"/)
})

function recorrerObjetos(nodo, visitar) {
  if (Array.isArray(nodo)) {
    for (const hijo of nodo) recorrerObjetos(hijo, visitar)
    return
  }
  if (!nodo || typeof nodo !== 'object') return
  visitar(nodo)
  for (const valor of Object.values(nodo)) recorrerObjetos(valor, visitar)
}

test('APL: los estilos referenciados existen, heredan bien y los botones tienen estado pressed', () => {
  const estilos = documento.styles
  assert.ok(estilos && typeof estilos === 'object')

  for (const [nombre, estilo] of Object.entries(estilos)) {
    assert.ok(Array.isArray(estilo.values) && estilo.values.length > 0, `${nombre} sin values`)
    const padres = estilo.extends ?? estilo.extend ?? []
    for (const padre of [].concat(padres)) {
      assert.ok(Object.hasOwn(estilos, padre), `${nombre} extiende un estilo inexistente: ${padre}`)
    }
  }

  const referenciados = new Set()
  recorrerObjetos(documento.mainTemplate, (nodo) => {
    for (const nombre of [].concat(nodo.style ?? []).filter(Boolean)) {
      referenciados.add(nombre)
      assert.ok(Object.hasOwn(estilos, nombre), `estilo inexistente: ${nombre}`)
    }
  })
  assert.ok(referenciados.has('fondoApp'))
  assert.ok(referenciados.has('campoTexto'))
  assert.ok(referenciados.has('boton'))

  // Botones: el TouchWrapper marca pressed y el Frame/Text lo heredan.
  const derecha = documento.mainTemplate.items[0].item.items[1]
  // En APL spacing es el margen del componente, no la separacion entre hijos.
  assert.equal(derecha.items[1].spacing, 16) // tarjeta para agregar
  assert.equal(derecha.items[2].spacing, 16) // banner de mensaje
  assert.equal(derecha.items[3].spacing, 16) // lista de notas
  assert.equal(derecha.items[4].spacing, 16) // estado vacio
  assert.equal(derecha.items[5].spacing, 16) // error de notas

  const botonAgregar = derecha.items[1].item.items[1].items[1].item
  assert.equal(botonAgregar.style, 'boton')
  assert.equal(botonAgregar.inheritParentState, true)
  const centroAgregar = botonAgregar.item
  assert.equal(centroAgregar.type, 'Container')
  assert.equal(centroAgregar.alignItems, 'center')
  assert.equal(centroAgregar.justifyContent, 'center')
  assert.equal(centroAgregar.inheritParentState, true)
  assert.equal(centroAgregar.items[0].style, 'textoBoton')
  assert.equal(centroAgregar.items[0].inheritParentState, true)

  const botonCompletar = derecha.items[3].items[0].items[0].item.items[2].item
  assert.equal(botonCompletar.style, 'boton')
  assert.equal(botonCompletar.inheritParentState, true)
  assert.equal(botonCompletar.item.style, 'textoBotonNota')
  assert.equal(botonCompletar.item.inheritParentState, true)

  assert.ok(estilos.boton.values.some((valor) => valor.when === '${state.pressed}'))
  assert.ok(estilos.textoBoton.values.some((valor) => valor.when === '${state.pressed}'))
  assert.equal(estilos.textoBotonNota.extends, 'textoBoton')
})

test('conPantalla agrega la directiva solo con APL y mantenerAbierta solo con APL', () => {
  const datos = datosPantalla({ saludo: 'Hola', clima, notas: [] })

  const sinApl = crearEntrada({ apl: false })
  conPantalla(sinApl.handlerInput, sinApl.handlerInput.responseBuilder, datos)
  mantenerAbiertaEnPantalla(sinApl.handlerInput, sinApl.handlerInput.responseBuilder)
  assert.equal(sinApl.estado.directives.length, 0)
  assert.deepEqual(sinApl.estado.reprompts, [])
  assert.equal(sinApl.estado.endSession, undefined)

  const conApl = crearEntrada({ apl: true })
  conPantalla(conApl.handlerInput, conApl.handlerInput.responseBuilder, datos)
  mantenerAbiertaEnPantalla(conApl.handlerInput, conApl.handlerInput.responseBuilder)
  assert.equal(conApl.estado.directives.length, 1)
  assert.deepEqual(conApl.estado.reprompts, [REPREGUNTA_PANTALLA])
  assert.equal(conApl.estado.endSession, false)
})

// --- handlers de voz con y sin pantalla ---

test('Launch con APL: manda clima + notas, deja sesion abierta y cachea el clima', async () => {
  mock.method(servicios, 'obtenerClimaHoy', async () => clima)
  mock.method(servicios, 'listarPendientes', async () => [NOTA_1, NOTA_2])
  const { handlerInput, estado } = crearEntrada({ apl: true })

  await LaunchHandler.handle(handlerInput)

  assert.equal(estado.directives.length, 1)
  const datos = estado.directives[0].datasources.pantalla
  assert.equal(datos.tieneClima, true)
  assert.deepEqual(datos.notas, [
    { id: NOTA_1.id, numero: 1, texto: 'comprar café' },
    { id: NOTA_2.id, numero: 2, texto: 'pagar el gas' },
  ])
  assert.equal(estado.endSession, false)
  assert.deepEqual(estado.reprompts, [REPREGUNTA])
  assert.match(estado.speaks[0], /Hoy en Santa Fe estará agradable/)
  assert.match(estado.speaks[0], /Tienes dos notas pendientes/)
  assert.deepEqual(estado.atributos.climaPantalla, clima)
})

test('Launch sin APL: no manda directiva y conserva la voz', async () => {
  mock.method(servicios, 'obtenerClimaHoy', async () => clima)
  mock.method(servicios, 'listarPendientes', async () => [NOTA_1])
  const { handlerInput, estado } = crearEntrada({ apl: false })

  await LaunchHandler.handle(handlerInput)

  assert.equal(estado.directives.length, 0)
  assert.equal(estado.endSession, false)
  assert.deepEqual(estado.reprompts, [REPREGUNTA])
  assert.match(estado.speaks[0], /Tienes una nota pendiente/)
  assert.equal(estado.atributos.climaPantalla, undefined)
})

test('Launch con APL y fallas: la pantalla muestra los avisos sin romper la respuesta', async () => {
  silenciarWarn()
  mock.method(servicios, 'obtenerClimaHoy', async () => {
    throw new Error('open-meteo caido')
  })
  mock.method(servicios, 'listarPendientes', async () => {
    throw new Error('blobs caido')
  })
  const { handlerInput, estado } = crearEntrada({ apl: true })

  await LaunchHandler.handle(handlerInput)

  const datos = estado.directives[0].datasources.pantalla
  assert.equal(datos.sinClima, true)
  assert.equal(datos.sinNotas, true)
  assert.deepEqual(datos.notas, [])
  assert.match(estado.speaks[0], /No pude consultar el clima ahora/)
  assert.match(estado.speaks[0], /No pude leer tus notas ahora/)
  assert.equal(estado.endSession, false)
})

test('Clima con APL: refresca clima y notas, cachea y deja la sesion abierta', async () => {
  mock.method(servicios, 'obtenerClimaHoy', async () => clima)
  mock.method(servicios, 'listarPendientes', async () => [NOTA_1])
  const { handlerInput, estado } = crearEntrada({
    apl: true,
    request: intent('ConsultarClimaIntent'),
  })

  await ClimaHandler.handle(handlerInput)

  assert.equal(estado.directives.length, 1)
  assert.equal(estado.directives[0].datasources.pantalla.notas.length, 1)
  assert.equal(estado.endSession, false)
  assert.deepEqual(estado.reprompts, [REPREGUNTA_PANTALLA])
  assert.match(estado.speaks[0], /Hoy en Santa Fe estará agradable/)
  assert.deepEqual(estado.atributos.climaPantalla, clima)
})

test('Clima sin APL: cierra como antes y no consulta notas', async () => {
  mock.method(servicios, 'obtenerClimaHoy', async () => clima)
  const listar = mock.method(servicios, 'listarPendientes', async () => {
    throw new Error('no deberia consultar notas')
  })
  const { handlerInput, estado } = crearEntrada({
    apl: false,
    request: intent('ConsultarClimaIntent'),
  })

  await ClimaHandler.handle(handlerInput)

  assert.equal(estado.directives.length, 0)
  assert.equal(estado.endSession, undefined)
  assert.equal(listar.mock.callCount(), 0)
  assert.match(estado.speaks[0], /Hoy en Santa Fe estará agradable/)
})

test('Notas con APL: muestra todas en pantalla y queda escuchando', async () => {
  mock.method(servicios, 'obtenerClimaHoy', async () => clima)
  mock.method(servicios, 'listarPendientes', async () => [NOTA_1, NOTA_2])
  const { handlerInput, estado } = crearEntrada({
    apl: true,
    request: intent('ConsultarNotasIntent'),
  })

  await NotasHandler.handle(handlerInput)

  const datos = estado.directives[0].datasources.pantalla
  assert.equal(datos.notas.length, 2)
  assert.equal(estado.endSession, false)
  assert.deepEqual(estado.reprompts, [REPREGUNTA_PANTALLA])
  assert.match(estado.speaks[0], /Tienes dos notas pendientes/)
})

test('Completar con APL: actualiza, manda pantalla nueva, reusa clima cacheado y no cierra', async () => {
  const marcar = mock.method(servicios, 'marcarHecha', async () => NOTA_1)
  mock.method(servicios, 'listarPendientes', async () => [NOTA_1, NOTA_2])
  mock.method(servicios, 'obtenerClimaHoy', async () => {
    throw new Error('no deberia pedir clima con cache')
  })
  const { handlerInput, estado } = crearEntrada({
    apl: true,
    atributos: { climaPantalla: clima },
    request: intent('CompletarPorTextoIntent', { texto: { value: 'comprar café' } }),
  })

  await CompletarPorTextoHandler.handle(handlerInput)

  const datos = estado.directives[0].datasources.pantalla
  assert.deepEqual(datos.notas, [{ id: NOTA_2.id, numero: 1, texto: 'pagar el gas' }])
  assert.equal(datos.mensaje, 'Listo, completaste: comprar café. Te queda una nota pendiente.')
  assert.equal(estado.speaks[0], datos.mensaje)
  assert.equal(estado.endSession, false)
  assert.deepEqual(estado.reprompts, [REPREGUNTA_PANTALLA])
  assert.deepEqual(marcar.mock.calls[0].arguments, [USER_ID, NOTA_1.id])
})

test('Completar sin APL: cierra y no manda directiva', async () => {
  const marcar = mock.method(servicios, 'marcarHecha', async () => NOTA_1)
  mock.method(servicios, 'listarPendientes', async () => [NOTA_1, NOTA_2])
  const { handlerInput, estado } = crearEntrada({
    apl: false,
    request: intent('CompletarPorTextoIntent', { texto: { value: 'comprar café' } }),
  })

  await CompletarPorTextoHandler.handle(handlerInput)

  assert.equal(marcar.mock.callCount(), 1)
  assert.equal(estado.directives.length, 0)
  assert.equal(estado.endSession, undefined)
  assert.deepEqual(estado.reprompts, [])
  assert.equal(estado.speaks[0], 'Listo, completaste: comprar café. Te queda una nota pendiente.')
})

test('Agregar con APL: guarda, muestra la nota nueva y deja la sesion abierta', async () => {
  const agregar = mock.method(servicios, 'agregarNota', async () => NOTA_NUEVA)
  mock.method(servicios, 'listarPendientes', async () => [NOTA_NUEVA, NOTA_1])
  const { handlerInput, estado } = crearEntrada({
    apl: true,
    atributos: { climaPantalla: clima },
    request: intent('AgregarNotaIntent', { texto: { value: ' comprar pan ' } }),
  })

  await AgregarNotaHandler.handle(handlerInput)

  const datos = estado.directives[0].datasources.pantalla
  assert.equal(estado.speaks[0], 'Anotado: comprar pan. Ahora tienes dos notas pendientes.')
  assert.equal(datos.mensaje, estado.speaks[0])
  assert.equal(datos.notas[0].texto, 'comprar pan')
  assert.equal(estado.endSession, false)
  assert.deepEqual(estado.reprompts, [REPREGUNTA_PANTALLA])
  assert.deepEqual(agregar.mock.calls[0].arguments, [USER_ID, 'comprar pan'])
})

test('Agregar sin texto en APL: avisa en pantalla sin guardar nada', async () => {
  const agregar = mock.method(servicios, 'agregarNota', async () => NOTA_NUEVA)
  mock.method(servicios, 'listarPendientes', async () => [NOTA_1])
  const { handlerInput, estado } = crearEntrada({
    apl: true,
    atributos: { climaPantalla: clima },
    request: intent('AgregarNotaIntent', { texto: { value: '   ' } }),
  })

  await AgregarNotaHandler.handle(handlerInput)

  assert.equal(agregar.mock.callCount(), 0)
  assert.equal(estado.directives.length, 1)
  assert.match(estado.directives[0].datasources.pantalla.mensaje, /No entendí qué quieres que anote/)
  assert.equal(estado.endSession, false)
})

// --- toques y teclado (UserEvent) ---

test('UserEvent completar: marca la nota por id, confirma y reenvia la pantalla', async () => {
  const marcar = mock.method(servicios, 'marcarHecha', async () => NOTA_1)
  mock.method(servicios, 'listarPendientes', async () => [NOTA_1, NOTA_2])
  const { handlerInput, estado } = crearEntrada({
    apl: true,
    atributos: { climaPantalla: clima },
    request: userEvent(['completar', NOTA_1.id]),
  })

  await PantallaHandler.handle(handlerInput)

  const directiva = estado.directives[0]
  const datos = directiva.datasources.pantalla
  assert.equal(estado.speaks[0], 'Listo, completaste: comprar café. Te queda una nota pendiente.')
  assert.equal(datos.mensaje, estado.speaks[0])
  assert.deepEqual(datos.notas, [{ id: NOTA_2.id, numero: 1, texto: 'pagar el gas' }])
  assert.equal(estado.endSession, false)
  assert.deepEqual(estado.reprompts, [REPREGUNTA_PANTALLA])
  assert.deepEqual(marcar.mock.calls[0].arguments, [USER_ID, NOTA_1.id])
  assert.ok(!JSON.stringify(estado).includes(USER_ID), 'la respuesta no debe incluir el userId')
})

test('UserEvent con accion borrar: ya no modifica notas y avisa', async () => {
  const marcar = mock.method(servicios, 'marcarHecha', async () => NOTA_1)
  const agregar = mock.method(servicios, 'agregarNota', async () => NOTA_NUEVA)
  mock.method(servicios, 'listarPendientes', async () => [NOTA_1, NOTA_2])
  const { handlerInput, estado } = crearEntrada({
    apl: true,
    atributos: { climaPantalla: clima },
    request: userEvent(['borrar', NOTA_2.id]),
  })

  await PantallaHandler.handle(handlerInput)

  assert.equal(marcar.mock.callCount(), 0)
  assert.equal(agregar.mock.callCount(), 0)
  assert.match(estado.speaks[0], /No pude hacer eso ahora/)
  const datos = estado.directives[0].datasources.pantalla
  assert.equal(datos.mensaje, estado.speaks[0])
  assert.equal(datos.notas.length, 2)
  assert.equal(estado.endSession, false)
})

test('UserEvent agregar: usa el texto del teclado ya recortado y guarda', async () => {
  const agregar = mock.method(servicios, 'agregarNota', async () => NOTA_NUEVA)
  mock.method(servicios, 'listarPendientes', async () => [NOTA_NUEVA, NOTA_1])
  const { handlerInput, estado } = crearEntrada({
    apl: true,
    atributos: { climaPantalla: clima },
    request: userEvent(['agregar', '  comprar pan  ']),
  })

  await PantallaHandler.handle(handlerInput)

  const datos = estado.directives[0].datasources.pantalla
  assert.deepEqual(agregar.mock.calls[0].arguments, [USER_ID, 'comprar pan'])
  assert.equal(estado.speaks[0], 'Anotado: comprar pan. Ahora tienes dos notas pendientes.')
  assert.equal(datos.notas[0].texto, 'comprar pan')
  assert.equal(estado.endSession, false)
})

test('UserEvent con texto vacio: avisa sin guardar y mantiene la pantalla', async () => {
  const agregar = mock.method(servicios, 'agregarNota', async () => NOTA_NUEVA)
  mock.method(servicios, 'listarPendientes', async () => [NOTA_1])
  const { handlerInput, estado } = crearEntrada({
    apl: true,
    atributos: { climaPantalla: clima },
    request: userEvent(['agregar', '   ']),
  })

  await PantallaHandler.handle(handlerInput)

  assert.equal(agregar.mock.callCount(), 0)
  assert.match(estado.speaks[0], /No escribiste ninguna nota/)
  assert.equal(estado.directives[0].datasources.pantalla.mensaje, estado.speaks[0])
  assert.equal(estado.endSession, false)
})

test('UserEvent con id invalido: no toca Blobs y avisa', async () => {
  const marcar = mock.method(servicios, 'marcarHecha', async () => NOTA_1)
  mock.method(servicios, 'listarPendientes', async () => [NOTA_1])
  const { handlerInput, estado } = crearEntrada({
    apl: true,
    atributos: { climaPantalla: clima },
    request: userEvent(['completar', 'no-es-un-uuid']),
  })

  await PantallaHandler.handle(handlerInput)

  assert.equal(marcar.mock.callCount(), 0)
  assert.match(estado.speaks[0], /No pude hacer eso ahora/)
  assert.equal(estado.directives.length, 1)
  assert.equal(estado.endSession, false)
})

test('UserEvent sobre una nota que ya no esta pendiente: refresca sin borrar', async () => {
  const marcar = mock.method(servicios, 'marcarHecha', async () => NOTA_1)
  mock.method(servicios, 'listarPendientes', async () => [NOTA_1])
  const { handlerInput, estado } = crearEntrada({
    apl: true,
    atributos: { climaPantalla: clima },
    request: userEvent(['completar', NOTA_2.id]),
  })

  await PantallaHandler.handle(handlerInput)

  assert.equal(marcar.mock.callCount(), 0)
  assert.equal(estado.speaks[0], 'Esa nota ya no está pendiente.')
  assert.equal(estado.directives[0].datasources.pantalla.notas.length, 1)
  assert.equal(estado.endSession, false)
})

test('UserEvent que falla al completar: muestra aviso, refresca la lista y no cierra', async () => {
  silenciarWarn()
  mock.method(servicios, 'listarPendientes', async () => [NOTA_1])
  mock.method(servicios, 'marcarHecha', async () => {
    throw new Error('blobs no responde')
  })
  const { handlerInput, estado } = crearEntrada({
    apl: true,
    atributos: { climaPantalla: clima },
    request: userEvent(['completar', NOTA_1.id]),
  })

  await PantallaHandler.handle(handlerInput)

  assert.equal(estado.speaks[0], 'No pude actualizar tus notas ahora. Intenta de nuevo en un momento.')
  assert.equal(estado.directives[0].datasources.pantalla.notas.length, 1)
  assert.equal(estado.directives[0].datasources.pantalla.mensaje, estado.speaks[0])
  assert.equal(estado.endSession, false)
})

test('UserEvent sin usuario: responde con pantalla de error sin romper', async () => {
  silenciarWarn()
  const { handlerInput, estado } = crearEntrada({
    apl: true,
    userId: null,
    request: userEvent(['completar', NOTA_1.id]),
  })

  await PantallaHandler.handle(handlerInput)

  assert.match(estado.speaks[0], /No pude hacer eso ahora/)
  assert.equal(estado.directives.length, 1)
  assert.equal(estado.directives[0].datasources.pantalla.sinNotas, true)
  assert.equal(estado.endSession, false)
})
