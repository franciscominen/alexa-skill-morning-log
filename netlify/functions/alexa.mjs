import adapter from 'ask-sdk-express-adapter'

import { logRequestEnvelope } from '../../src/lib/log.mjs'
import { skill } from '../../src/skill.mjs'

const { SkillRequestSignatureVerifier, TimestampVerifier } = adapter

const SKILL_ID = (process.env.ALEXA_SKILL_ID ?? '').trim()
const SALTAR_VERIFICACION = process.env.ALEXA_SKIP_VERIFY === 'true'

/**
 * Endpoint HTTPS que consume la nube de Alexa.
 *
 * Orden de defensa (importante: el endpoint es publico):
 *   1. Solo POST.
 *   2. Firma del request (Signature-256 + cadena de certificados de Amazon).
 *   3. Timestamp dentro de 150 segundos (evita replay).
 *   4. applicationId igual al de nuestra skill.
 *   5. Recien entonces se invoca el SDK.
 */
export default async function handler(req) {
  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 })
  }

  // La firma se calcula sobre el cuerpo crudo, no sobre el JSON re-serializado.
  const body = await req.text()
  if (!body) {
    return new Response('Bad Request', { status: 400 })
  }

  if (!SALTAR_VERIFICACION) {
    try {
      await new SkillRequestSignatureVerifier().verify(body, Object.fromEntries(req.headers))
      await new TimestampVerifier().verify(body)
    } catch (error) {
      console.warn(JSON.stringify({ stage: 'verificacion', rechazo: error?.message }))
      return new Response('Bad Request', { status: 400 })
    }
  }

  let envelope
  try {
    envelope = JSON.parse(body)
  } catch {
    return new Response('Bad Request', { status: 400 })
  }

  // Un request de Alexa siempre trae request.type. Si falta, es basura o un sondeo.
  if (!envelope?.request?.type) {
    return new Response('Bad Request', { status: 400 })
  }

  const applicationId = envelope?.context?.System?.application?.applicationId
  if (!SKILL_ID) {
    // Fail closed: sin ALEXA_SKILL_ID no hay forma de validar el applicationId,
    // y aceptar cualquier skill abriria la puerta a requests de terceros.
    console.error(JSON.stringify({ stage: 'applicationId', resultado: 'sin ALEXA_SKILL_ID' }))
    return new Response('Internal Server Error', { status: 500 })
  }
  if (applicationId !== SKILL_ID) {
    console.warn(JSON.stringify({ stage: 'applicationId', resultado: 'no coincide' }))
    return new Response('Forbidden', { status: 403 })
  }

  logRequestEnvelope(envelope)

  try {
    const respuesta = await skill.invoke(envelope)
    return Response.json(respuesta)
  } catch (error) {
    console.error(
      JSON.stringify({ stage: 'invoke', name: error?.name, message: error?.message }),
    )
    return new Response('Internal Server Error', { status: 500 })
  }
}

export const config = { path: '/alexa' }
