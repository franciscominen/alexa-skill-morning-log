import Alexa from 'ask-sdk-core'

import { ErrorHandler } from './handlers/error.mjs'
import { HelpHandler } from './handlers/help.mjs'
import { LaunchHandler } from './handlers/launch.mjs'
import { ReflectorHandler } from './handlers/reflector.mjs'
import { SessionEndedHandler } from './handlers/session-ended.mjs'

const { SkillBuilders } = Alexa

/**
 * Instancia unica de la skill. Se construye con SkillBuilders.custom() porque
 * lambda() asume el formato de evento de AWS Lambda, que no es el que usa
 * Netlify Functions.
 *
 * withSkillId: si ALEXA_SKILL_ID esta definida, skill.invoke() rechaza
 * cualquier request cuyo applicationId no coincida (defensa en profundidad;
 * la funcion ya lo valida antes).
 */
export const skill = SkillBuilders.custom()
  .addRequestHandlers(
    LaunchHandler,
    HelpHandler,
    SessionEndedHandler,
    ReflectorHandler, // siempre el ultimo
  )
  // Ojo: addErrorHandler(matcher, executor) es la forma de dos argumentos;
  // addErrorHandlers(...objetos) es la que acepta handlers ya armados.
  .addErrorHandlers(ErrorHandler)
  .withSkillId(process.env.ALEXA_SKILL_ID)
  .create()
