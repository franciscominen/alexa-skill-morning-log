# Morning Log

Skill personal de Alexa (Echo Show 11) que, al abrirla a la mañana, da el clima de
Santa Fe y las notas pendientes, permite completar o agregar notas y ofrece empezar
el día con música.

- **Nombre (display):** Morning Log
- **Invocation name:** `empieza el día` (aceptado por la validación de Amazon)
- **Locale:** `es-MX`
- **Skill ID:** `amzn1.ask.skill.8062363f-d9cd-40b7-a5ac-c29a4c72ca50` (stage `development`)
- **Backend:** Netlify Functions, sitio `morning-log` (hosting propio)
- **Modelo y manifiesto:** ASK CLI (`skill-package/`), versionados en Git

## Estado

| Fase | Estado |
|---|---|
| 0. Endpoint + saludo en es-MX | ✅ funcionando (probado con `simulate-skill`) |
| 1. Clima de Santa Fe (hoy) | ✅ funcionando (Launch + `ConsultarClimaIntent`) |
| 2. Notas reales (Blobs) | ✅ leer, agregar por voz y resumen en el Launch |
| 3. Marcar hechas / borrar | pendiente |
| 4. Pantalla (APL) | pendiente |
| 5. Pulido de voz y fallbacks | pendiente |
| 6. Música al cerrar (investigación) | pendiente |

## Arquitectura

```
Echo Show  ->  nube de Alexa  ->  POST https://dev--morning-log.netlify.app/alexa
                                        |
                                        +-> netlify/functions/alexa.mjs (transporte + seguridad)
                                        +-> src/skill.mjs (ASK SDK)
                                        +-> src/handlers/* (lógica)
```

`netlify/functions/alexa.mjs` es transporte y seguridad; `src/` es la skill. Así,
mover el backend a otro proveedor no obliga a tocar los handlers.

## Clima (Fase 1)

Fuente: **Open-Meteo** (`https://api.open-meteo.com/v1/forecast`), sin API key.
Coordenadas de Santa Fe y zona horaria fijas en `src/config.mjs`.

| Pedido | Campo | Uso en la voz |
|---|---|---|
| `current` | `temperature_2m`, `apparent_temperature`, `weather_code` | "ahora hay 29 grados" |
| `daily` (1 día) | `temperature_2m_max`, `temperature_2m_min`, `precipitation_probability_max` | "máxima de 30 y mínima de 17" |
| `timezone` | `America/Argentina/Buenos_Aires` | "hoy" en hora de Santa Fe, no UTC |
| `forecast_days` | `1` | solo hoy (mañana se agrega si lo pedís) |

Diseño:

- `src/services/clima.mjs` devuelve **datos normalizados** (números redondeados + condición),
  no frases. Así lo testea sin Alexa y la pantalla de la Fase 2 reusa los mismos números.
- `src/lib/clima-voz.mjs` traduce datos a español neutro: `29 grados ahora, con una
  máxima de 30 y una mínima de 17`, y agrega `sin probabilidad de lluvia` cuando es 0
  (evita el "con sin probabilidad").
- Los códigos WMO se mapean con la tabla oficial de Open-Meteo ("cielo cubierto",
  "llovizna", "tormenta con granizo", …).
- **Timeout de 4 s** (`AbortSignal.timeout`): Alexa corta alrededor de 8 s (cifra no
  oficial), así que la skill siempre alcanza a contestar. Si la API falla o tarda,
  el saludo sale igual, sin clima ("No pude consultar el clima ahora").
- La sensación térmica se menciona solo si difiere 3 grados o más; si no, es ruido.

## Notas (Fase 2)

Persistencia: **Netlify Blobs**, store `morning-log`, con `consistency: "strong"`.

Por qué *strong*: el modelo por defecto es eventual y una escritura puede tardar
hasta 60 s en propagarse. Eso rompería el flujo "anoto" → "léeme las notas" (el
Echo no vería la nota recién creada). El costo es una lectura algo más lenta,
irrelevante para una skill personal.

| Aspecto | Decisión |
|---|---|
| Clave del blob | `sha256(userId)` en hex: el ID de la cuenta nunca queda escrito en el almacenamiento |
| Formato | `{ notas: [{ id, texto, creadaEn, hecha }] }` |
| Orden | Las nuevas primero (`unshift`), para que las más recientes se lean antes |
| Concurrencia | Lectura-modificación-escritura sin bloqueo: dos escrituras simultáneas → gana la última. Aceptable con un usuario; si molesta, Blobs soporta `onlyIfMatch` con ETag |
| Fallo del store | Responde "No pude leer tus notas ahora", no rompe la sesión |

Intents:

- `ConsultarNotasIntent`: "qué pendientes tengo", "léeme las notas"…
- `AgregarNotaIntent`: slot **`AMAZON.SearchQuery`** (texto libre). Reglas de la doc
  que condicionan el modelo: máximo un slot SearchQuery por intent, no se puede
  combinar con otros slots, y cada utterance necesita *carrier phrase*
  ("agrega una nota …", "anota que …").
  Si el slot llega vacío, no se guarda nada: "No entendí qué querés que anote".

Formato de lectura: máximo **3 notas** por respuesta (las más nuevas) y, si hay
más, "Y dos más". El texto se confirma al agregar ("Anotado: …") porque es la
única forma de detectar si Alexa transcribió mal.

## Seguridad

El endpoint es público (obligatorio: Alexa no puede autenticarse contra él). La
función rechaza, en este orden:

1. Todo lo que no sea `POST` → 405
2. Cuerpo vacío, JSON inválido o sin `request.type` → 400
3. Firma inválida (`Signature-256` + cadena de certificados de Amazon) → 400
4. Timestamp con más de 150 s de diferencia (replay) → 400
5. `ALEXA_SKILL_ID` sin definir → 500 (fail closed, no "aceptar todo")
6. `applicationId` distinto de `ALEXA_SKILL_ID` → 403

La verificación usa `SkillRequestSignatureVerifier` y `TimestampVerifier` de
`ask-sdk-express-adapter`, que funcionan sin Express. La respuesta del SDK se
produce con `SkillBuilders.custom()...create()` + `skill.invoke(envelope)`, no con
`skill.lambda()` (ese espera el formato de evento de AWS Lambda).

Detalles que costaron tiempo y conviene no olvidar:

- `withSkillId('')` **no se ignora**: compara contra cadena vacía y rechaza todo
  (`CustomSkill ID verification failed!`). Por eso se aplica solo si hay ID.
- `addErrorHandler(matcher, executor)` es la forma de dos argumentos; para pasar un
  handler ya armado hay que usar `addErrorHandlers(...objetos)`.
- `ask-sdk-core@2.14.0` ya no exporta `IntentReflectorHandler`; el comodín final
  está escrito a mano en `src/handlers/reflector.mjs`.

## Variables de entorno

| Variable | Dónde | Valor |
|---|---|---|
| `ALEXA_SKILL_ID` | Netlify (todos los contextos) y `.env` local | ver arriba |
| `ALEXA_SKIP_VERIFY` | **solo** `.env` local | `true` |

**Nunca** definir `ALEXA_SKIP_VERIFY` en Netlify: dejaría el endpoint abierto.
Un cambio de variable de entorno en Netlify requiere redeploy para tomar efecto.

## Desarrollo local

```bash
npm install
cp .env.example .env      # ya trae un skill ID ficticio para los fixtures
netlify dev               # http://localhost:8899
```

```bash
curl -s -X POST http://localhost:8899/alexa \
  -H 'content-type: application/json' \
  --data-binary @fixtures/launch.json
```

Los fixtures usan IDs ficticios. Para depurar un caso real, copiar el request
desde **Skill I/O** del simulador y guardarlo como fixture (revisar que no queden
datos personales antes de commitear).

## Deploy

### Backend (Netlify)

```bash
netlify deploy --alias dev      # preview con URL estable, 0 créditos
```

URL estable del alias: `https://dev--morning-log.netlify.app`.

- **Producción:** `netlify deploy --prod` cuesta **15 créditos** (Free = 300/mes),
  por eso se itera contra el alias y producción queda para hitos.
- **Visibilidad:** el proyecto nació **privado** (los equipos nuevos de Netlify
  arrancan así) y los *previews* siguen privados aunque el sitio sea público. La
  visibilidad se cambia solo desde la UI: *Project configuration → General →
  Visitor access → Project visibility*. El API público ignora `sso_login`.
- **CI:** todavía no está conectado a GitHub (`netlify init` necesita navegador);
  los push no deployan solos.

### Modelo y manifiesto (ASK CLI)

```bash
ask deploy -t skill-metadata
```

Sube `skill-package/` completo (manifiesto + interaction model) y no consume
créditos de Netlify. El skillId se lee de `.ask/ask-states.json` (local, no se
commitea); `ask-resources.json` sí se versiona.

Reglas aprendidas con SMAPI:

- El modelo **debe tener al menos un intent custom con utterances**; con solo
  `AMAZON.*` la build falla con `MissingSampleUtterance`.
- Un build fallido **no reemplaza** el modelo anterior: hay que corregir y volver
  a deployar.
- `ask deploy` puede reportar `Manifest FAILED` o "build has failed" aunque la
  build termine bien unos segundos después. Verificar con `get-skill-status
  --resource interactionModel` (y `get-interaction-model`) antes de dar algo por
  roto: ya nos pasó dos veces.

## Probar sin dispositivo

```bash
S=amzn1.ask.skill.8062363f-d9cd-40b7-a5ac-c29a4c72ca50
ask smapi set-skill-enablement --skill-id $S --stage development
ask smapi simulate-skill --skill-id $S --stage development \
  --input-content "abre empieza el día" --device-locale es-MX
ask smapi get-skill-simulation --skill-id $S --stage development \
  --simulation-id <id>
```

La simulación manda un request **firmado de verdad** al endpoint, así que valida
firma, `applicationId` y respuesta de punta a punta. Requiere que la skill esté
habilitada para tu cuenta (`set-skill-enablement`).

Ejemplos útiles (el simulador resuelve intent + slot):

```bash
"abre empieza el día"                                  # Launch: clima + notas
"abre empieza el día y decime el clima"                # ConsultarClimaIntent
"abre empieza el día y agregá una nota comprar café"   # AgregarNotaIntent
"abre empieza el día y leéme las notas"                # ConsultarNotasIntent
```

Ojo: la simulación **escribe en el store de producción** (no en el sandbox de
`netlify dev`). Las notas que agregues por ahí quedan de verdad.

## Modelo de interacción

`skill-package/interactionModels/custom/es-MX.json`. Un intent que no está
declarado ahí nunca dispara su handler, por más que exista en el código.

Hoy: `ConsultarClimaIntent`, `ConsultarNotasIntent`, `AgregarNotaIntent`
(`AMAZON.SearchQuery`), `Help`, `Cancel` y `Stop`. La invocation name
`empieza el día` pasó la validación de Amazon (paso `NAME_FREE_INTERACTION_BUILD:
SUCCEEDED`) y funciona en el Echo real, aunque contiene la conjugación `empieza`
y el artículo `el`; si algún día falla, la contingencia es `nuevo día` y después
`mi bitácora`.

## Riesgos conocidos

- `ALEXA_PRESENTATION_APL` debe declararse en el manifiesto (Fase 2) y la skill
  debe funcionar solo con voz si el dispositivo no la soporta.
- El endpoint apunta al alias `dev`; para publicar hay que cambiar el `uri` del
  manifiesto a producción.
