import Alexa from 'ask-sdk-core'

import { ClimaHandler } from './handlers/clima.mjs'
import { ErrorHandler } from './handlers/error.mjs'
import { HelpHandler } from './handlers/help.mjs'
import { AgregarNotaHandler } from './handlers/agregar-nota.mjs'
import { BorrarPorPosicionHandler, BorrarPorTextoHandler } from './handlers/borrar.mjs'
import { CompletarPorPosicionHandler, CompletarPorTextoHandler } from './handlers/completar.mjs'
import { FallbackHandler, NoIntentHandler, SalirHandler } from './handlers/dialogo.mjs'
import { LaunchHandler } from './handlers/launch.mjs'
import { NotasHandler } from './handlers/notas.mjs'
import { PantallaHandler } from './handlers/pantalla.mjs'
import { ReflectorHandler } from './handlers/reflector.mjs'
import { SessionEndedHandler } from './handlers/session-ended.mjs'

const { SkillBuilders } = Alexa

/**
 * Instancia unica de la skill. Se construye con SkillBuilders.custom() porque
 * lambda() asume el formato de evento de AWS Lambda, que no es el que usa
 * Netlify Functions.
 *
 * withSkillId: si ALEXA_SKILL_ID tiene valor, skill.invoke() rechaza cualquier
 * request cuyo applicationId no coincida ("CustomSkill ID verification
 * failed!"). Se aplica solo cuando hay ID porque `withSkillId('')` no se
 * ignora: compara contra cadena vacia y rechaza todo.
 */
const skillId = (process.env.ALEXA_SKILL_ID ?? '').trim()

const builder = SkillBuilders.custom()
  .addRequestHandlers(
    LaunchHandler,
    PantallaHandler,
    ClimaHandler,
    NotasHandler,
    AgregarNotaHandler,
    CompletarPorTextoHandler,
    CompletarPorPosicionHandler,
    BorrarPorTextoHandler,
    BorrarPorPosicionHandler,
    HelpHandler,
    NoIntentHandler,
    SalirHandler,
    FallbackHandler,
    SessionEndedHandler,
    ReflectorHandler, // siempre el ultimo
  )
  // Ojo: addErrorHandler(matcher, executor) es la forma de dos argumentos;
  // addErrorHandlers(...objetos) es la que acepta handlers ya armados.
  .addErrorHandlers(ErrorHandler)

export const skill = (skillId ? builder.withSkillId(skillId) : builder).create()
