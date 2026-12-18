import { obtenerClimaHoy } from './clima.mjs'
import { agregarNota, borrarNota, listarPendientes, marcarHecha } from './notas.mjs'

/**
 * Fachada unica de servicios externos (clima y Blobs).
 *
 * Los handlers la usan como objeto (servicios.listarPendientes, etc.) en vez de
 * importar cada funcion: asi los tests pueden reemplazar metodos con
 * mock.method(servicios, ...) sin tocar red ni Netlify Blobs.
 */
export const servicios = {
  obtenerClimaHoy,
  listarPendientes,
  agregarNota,
  marcarHecha,
  borrarNota,
}
