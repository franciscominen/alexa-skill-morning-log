# Morning Log

Skill personal de Alexa (Echo Show 11) que, al abrirla a la mañana, da el clima de
Santa Fe y las notas pendientes, permite completar o agregar notas y ofrece empezar
el dia con musica.

- **Nombre (display):** Morning Log
- **Invocation name:** `empieza el día` (a validar; ver "Riesgos")
- **Locale:** `es-MX`
- **Backend:** Netlify Functions (hosting propio)
- **Modelo y manifiesto:** ASK CLI (`skill-package/`), versionados en Git

## Arquitectura

```
Echo Show  ->  nube de Alexa  ->  POST https://<sitio>/alexa  ->  Netlify Function
                                                                      |
                                                                      +-> src/skill.mjs (ASK SDK)
                                                                      +-> servicios (clima, notas)
```

`netlify/functions/alexa.mjs` es transporte y seguridad; `src/` es la skill.
Asi, mover el backend a otro proveedor no obliga a tocar los handlers.

## Seguridad

El endpoint es publico. La funcion rechaza, en este orden:

1. Todo lo que no sea `POST` -> 405
2. Firma invalida (`Signature-256` + cadena de certificados de Amazon) -> 400
3. Timestamp con mas de 150 s de diferencia (replay) -> 400
4. `applicationId` distinto de `ALEXA_SKILL_ID` -> 403

La verificacion usa `SkillRequestSignatureVerifier` y `TimestampVerifier` de
`ask-sdk-express-adapter`, que funcionan sin Express. La respuesta del SDK se
produce con `SkillBuilders.custom()...create()` + `skill.invoke(envelope)`, no con
`skill.lambda()` (ese espera el formato de evento de AWS Lambda).

## Variables de entorno

| Variable | Donde | Valor |
|---|---|---|
| `ALEXA_SKILL_ID` | Netlify y `.env` local | `amzn1.ask.skill....` de la consola |
| `ALEXA_SKIP_VERIFY` | solo `.env` local | `true` (desactiva firma en `netlify dev`) |

**Nunca** definir `ALEXA_SKIP_VERIFY` en Netlify: dejaria el endpoint abierto.

## Desarrollo local

```bash
npm install
cp .env.example .env      # completar ALEXA_SKILL_ID (o dejarlo vacio)
netlify dev               # http://localhost:8888
```

`/alexa` queda en `http://localhost:8888/alexa`. Para probar sin Alexa:

```bash
curl -s -X POST http://localhost:8888/alexa \
  -H 'content-type: application/json' \
  -d @fixtures/launch.json
```

Los fixtures usan IDs ficticios. Para depurar un caso real, copiar el request
desde el panel **Skill I/O** del simulador y guardarlo como fixture (revisar que
no queden datos personales antes de commitear).

## Deploy

- **Backend:** `dev` branch deploy (0 creditos) durante el desarrollo; produccion
  solo en hitos. Netlify Free = 300 creditos/mes y **15 creditos por deploy de
  produccion** (~20 deploys/mes), por eso se itera local.
- **Modelo/manifiesto:** `ask deploy -t skill-metadata` (no consume creditos).

## Modelo de interaccion

`skill-package/interactionModels/custom/es-MX.json`. Un intent que no esta
declarado ahi nunca dispara su handler, por mas que exista en el codigo.

## Riesgos conocidos (Fase 0)

- `empieza el día` contiene la conjugacion de `empezar`, que la documentacion de
  Amazon lista como *launch phrase* en espanol, y ademas el articulo `el`. El
  validador de la consola / SMAPI puede rechazarlo. Contingencia: `nuevo día` y
  despues `mi bitácora`.
- `ALEXA_PRESENTATION_APL` debe declararse en el manifiesto (Fase 2) y la skill
  debe funcionar solo con voz si el dispositivo no la soporta.
