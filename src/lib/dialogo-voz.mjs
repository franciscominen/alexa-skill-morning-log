/**
 * Textos del dialogo: la repregunta que deja el microfono abierto y las salidas.
 *
 * Viven aca (y no en cada handler) para que Launch y Ayuda pregunten lo mismo y
 * el usuario no tenga que aprender dos formulaciones.
 */

/** Se dice al final del Launch y de la Ayuda: abre el microfono ~8 s. */
export const REPREGUNTA = '¿Quieres agregar, completar o borrar una nota?'

/**
 * En dispositivos con pantalla la sesion queda abierta despues de cada accion
 * para poder tocar varias notas seguidas. En dispositivos sin pantalla las
 * acciones siguen cerrando la sesion.
 */
export const REPREGUNTA_PANTALLA = '¿Quieres hacer algo más?'

/** Respuesta a "no" cuando la skill pregunto algo. */
export const DESPEDIDA_NO = 'Listo. Que tengas un buen día.'

/** Respuesta a "cancela", "para", "adiós". */
export const DESPEDIDA = 'Hasta luego.'

/** Cuando el reconocimiento no matcheo ningun intent. */
export const NO_ENTENDI =
  'No te entendí. Puedes decir: agrega una nota, completa la primera o borra la última.'
