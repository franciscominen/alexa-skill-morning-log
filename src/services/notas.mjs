import { createHash, randomUUID } from 'node:crypto'

import { getStore } from '@netlify/blobs'

const ALMACEN = 'morning-log'

/**
 * Store con consistencia fuerte.
 *
 * Por defecto Blobs es eventual: una escritura puede tardar hasta 60 s en verse
 * desde otra instancia de la funcion. Eso rompe el flujo "anoto y despues leo mis
 * pendientes", asi que optamos por strong. El costo es lectura un poco mas lenta;
 * para una skill personal es irrelevante.
 */
const almacen = () => getStore({ name: ALMACEN, consistency: 'strong' })

/**
 * La clave se deriva del userId con sha256: el identificador de la cuenta nunca
 * queda escrito en el almacenamiento (ni en el panel de Netlify).
 */
export function claveDeUsuario(usuarioId) {
  if (!usuarioId) throw new Error('falta el userId de la request')
  return createHash('sha256').update(usuarioId).digest('hex')
}

async function leerDocumento(usuarioId) {
  const datos = await almacen().get(claveDeUsuario(usuarioId), { type: 'json' })
  return { notas: Array.isArray(datos?.notas) ? datos.notas : [] }
}

/** Notas sin completar, las mas nuevas primero. */
export async function listarPendientes(usuarioId) {
  const { notas } = await leerDocumento(usuarioId)
  return notas.filter((nota) => !nota.hecha)
}

/**
 * Agrega una nota al principio de la lista.
 *
 * Lectura-modificacion-escritura sin bloqueo: si dos dispositivos escriben en el
 * mismo instante, gana la ultima escritura y se pierde la otra. Con un solo usuario
 * y notas por voz es un riesgo aceptable; si algun dia molesta, Blobs soporta
 * `onlyIfMatch` con ETag para escritura condicional.
 */
export async function agregarNota(usuarioId, texto) {
  const limpio = String(texto ?? '').trim()
  if (!limpio) throw new Error('texto vacio')

  const documento = await leerDocumento(usuarioId)
  const nota = {
    id: randomUUID(),
    texto: limpio,
    creadaEn: new Date().toISOString(),
    hecha: false,
  }
  documento.notas.unshift(nota)

  await almacen().setJSON(claveDeUsuario(usuarioId), documento)
  return nota
}

/**
 * Marca una nota como hecha. Queda en el documento (historial) pero deja de
 * aparecer entre las pendientes.
 */
export async function marcarHecha(usuarioId, id) {
  const documento = await leerDocumento(usuarioId)
  const nota = documento.notas.find((candidata) => candidata.id === id)
  if (!nota) return null

  nota.hecha = true
  nota.hechaEn = new Date().toISOString()
  await almacen().setJSON(claveDeUsuario(usuarioId), documento)
  return nota
}

/** Borra la nota definitivamente. Devuelve false si el id no existia. */
export async function borrarNota(usuarioId, id) {
  const documento = await leerDocumento(usuarioId)
  const antes = documento.notas.length
  documento.notas = documento.notas.filter((nota) => nota.id !== id)
  if (documento.notas.length === antes) return false

  await almacen().setJSON(claveDeUsuario(usuarioId), documento)
  return true
}
