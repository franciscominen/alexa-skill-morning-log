# Morning Log

Skill personal de Alexa (Echo Show 11) que, al abrirla a la mañana, da el clima de
Santa Fe y las notas pendientes, permite completar o agregar notas y ofrece empezar
el día con música.

- **Nombre (display):** Morning Log
- **Invocation name:** `qué onda` (en el JSON en minúsculas y con acento; se invoca con "Alexa, abre Qué onda" o en forma directa con "Alexa, Qué onda")
- **Locale:** `es-MX`
- **Skill ID:** `amzn1.ask.skill.8062363f-d9cd-40b7-a5ac-c29a4c72ca50` (stage `development`)
- **Backend:** Netlify Functions, sitio `morning-log` (hosting propio)
- **Modelo y manifiesto:** ASK CLI (`skill-package/`), versionados en Git

## Estado

| Fase | Estado |
|---|---|
| 0. Endpoint + saludo en es-MX | ✅ funcionando (probado con `simulate-skill`) |
| 1. Clima de Santa Fe (hoy) | ✅ veredicto conciso: una idea, un número, un matiz |
| 2. Notas reales (Blobs) | ✅ leer, agregar por voz y resumen en el Launch |
| 3. Completar (marcar hechas) | ✅ por texto libre o por posición |
| 4. Pantalla (APL) | ✅ desplegada (falta probar en el Echo Show 11 real) |
| 5. Pulido de voz y fallbacks | 🔄 diálogo continuo y fallbacks listos; falta pulido en dispositivo |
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

## Uso

Una invocación resuelve una acción y puede encadenar una más.

**Frase única** (siempre funciona, sin esperar preguntas):

- "Alexa, abre qué onda y agregá una nota pagar el gas"
- "Alexa, abre qué onda y completá la primera"

**Invocación directa** (sin verbo; depende de que Alexa reconozca el nombre):

- "Alexa, qué onda" → abre la skill (equivale a "Alexa, abre qué onda").

**Encadenado** (el Launch y la Ayuda dejan el micrófono abierto):

```
Vos:   "Alexa, abre qué onda"
Echo:  "¿Qué onda Pancho? Buenos días. Hoy… No tienes notas pendientes.
        ¿Quieres agregar o completar una nota?"     ← espera ~8 s
Vos:   "Agrega una nota comprar pan"                         ← sin decir "Alexa"
Echo:  "Anotado: comprar pan. Ahora tienes una nota pendiente."   ← cierra
```

- **Solo el Launch y la Ayuda** quedan escuchando; cada acción vuelve a cerrar.
  Para otra acción se invoca de nuevo.
- **Con pantalla APL (Echo Show)** las acciones también dejan la sesión abierta con
  un reprompt corto ("¿Quieres hacer algo más?"), así se encadenan varias notas o
  se tocan botones en la pantalla sin volver a invocar la skill.
- Si no decís nada, la sesión se cierra sola (~8 s). En la pantalla, cuando la
  sesión se cierra, los toques dejan de responder hasta reabrir la skill.
- "No" → "Listo. Que tengas un buen día." · "cancela"/"para" → "Hasta luego."
- Un pedido que no se reconoce en la ventana abierta cae en Fallback: dice qué
  puede hacer y cierra, para no insistir en un loop.

## Clima (Fase 1)

Fuente: **Open-Meteo** (`https://api.open-meteo.com/v1/forecast`), sin API key.
Coordenadas de Santa Fe y zona horaria fijas en `src/config.mjs`.

| Pedido | Campo | Uso |
|---|---|---|
| `current` | `temperature_2m`, `apparent_temperature`, `weather_code` | pantalla APL; la voz ya no dice "ahora hay X" |
| `daily` | `temperature_2m_max` | veredicto térmico y único número hablado |
| `daily` | `weather_code` | `condicionDia`: más representativo que el código actual a las 7 de la mañana |
| `hourly` | `temperature_2m` | si la noche baja 10° o más respecto de la tarde |
| `hourly` | `precipitation_probability` | ubica la lluvia: mañana / tarde / noche / todo el día |
| `daily` | `precipitation_probability_max` | nivel de lluvia cuando no hay detalle horario |
| `timezone` | `America/Argentina/Buenos_Aires` | "hoy" en hora de Santa Fe, no UTC |

La voz busca **una idea útil, no un parte meteorológico**: máximo dos oraciones
y ~20 palabras. Se omiten a propósito la sensación térmica, la mínima y los
porcentajes (siguen en los datos para la pantalla); se dice la máxima aproximada.

| Máxima | Veredicto |
|---|---|
| ≥ 34 | muy caluroso |
| 29–33 | caluroso |
| 24–28 | agradable |
| 18–23 | fresco |
| 12–17 | frío |
| < 12 | muy frío |

Lluvia: con ≥70 % → "va a llover"; con 40–69 % → "puede que llueva". Un
código WMO de lluvia sin probabilidad alta también da "puede que llueva": el
código dice que llovió en algún momento del día, no que vaya a llover todo el
día. Con detalle horario se dice cuándo; si las tres franjas superan el umbral,
"todo el día". La tormenta (WMO 95–99) gana sobre la lluvia. El cielo solo se
menciona si aporta (nublado, niebla): "despejado" no cambia ninguna decisión.

Ejemplos:

```
Hoy en Santa Fe estará caluroso, unos 31 grados.
Hoy en Santa Fe va a llover todo el día, unos 19 grados.
Hoy en Santa Fe puede que llueva hacia la tarde, unos 26 grados.
Hoy en Santa Fe estará agradable, unos 28 grados. A la noche refresca.
```

Diseño:

- `src/services/clima.mjs` devuelve **datos normalizados** (números redondeados,
  condición y franjas horarias), no frases. Así se testea sin Alexa y la pantalla
  de la Fase 4 reusa los mismos números.
- `src/lib/clima-voz.mjs` traduce esos datos a español neutro.
- `test/clima.test.mjs` cubre bandas, lluvia, refresco nocturno, casos borde y una
  regla de longitud: ninguna frase supera 20 palabras ni 2 oraciones.
- **Timeout de 4 s** (`AbortSignal.timeout`): Alexa corta alrededor de 8 s, así
  que la skill siempre alcanza a contestar. Si la API falla o tarda, el saludo
  sale igual, sin clima ("No pude consultar el clima ahora").
- Si falta el detalle horario, `franjas` es `null` y la frase cae al resumen
  diario; no se inventa el momento de la lluvia.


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
  Si el slot llega vacío, no se guarda nada: "No entendí qué quieres que anote".

Formato de lectura: máximo **3 notas** por respuesta (las más nuevas) y, si hay
más, "Y dos más". El texto se confirma al agregar ("Anotado: …") porque es la
única forma de detectar si Alexa transcribió mal.

## Completar (Fase 3)

Dos caminos para decir *cuál* nota, y por eso **dos intents**:

| Intent | Slot | Ejemplo |
|---|---|---|
| `CompletarPorTextoIntent` | `texto` (`AMAZON.SearchQuery`) | "completé comprar café" |
| `CompletarPorPosicionIntent` | `posicion` (`PosicionNota`) | "completá la primera" |

No pueden ser dos slots del mismo intent: `AMAZON.SearchQuery` no se combina con
otros slots y además el slot de posición necesita un tipo cerrado (`PosicionNota`)
para que Alexa reconozca "primera/segunda/última". Esa restricción es la que
explica la tabla.

**Posición:** la lista se lee con las más nuevas primero, así que "la primera" es
la última que agregaste y "la última" es la más vieja. `PosicionNota` cubre
primera…quinta y última; un ordinal fuera de rango responde "Solo tienes dos notas
pendientes" en lugar de fallar.

**Texto:** `src/lib/notas-busqueda.mjs` puntúa cada nota (idéntica = 1, contenida =
0.9, proporción de palabras en común ≤ 0.8). Detalles que importan:

- Se compara por **palabras**, no por substring, para que "el gas" encuentre
  "pagar el gas".
- Se normaliza (minúsculas, sin tildes, sin puntuación): "cafe" = "café". El NLU
  ya entrega el SearchQuery en minúsculas.
- Se ignoran artículos y preposiciones ("del", "la", "de"…): "la nota **del**
  café" encuentra "comprar café de colombia". Sin esto, el caso real fallaba.
- Si dos notas empatan (misma cantidad de palabras en común), **no se elige una al
  azar**: se pregunta "Hay dos notas parecidas: … Dime cuál con un poco más de
  texto". Equivocarse al completar es peor que preguntar.
- Debajo de 0.5 no hay coincidencia y se ofrecen las pendientes actuales.

**Defensa cruzada:** si el camino de texto recibe "la primera", se resuelve por
posición (el texto libre también acepta ordinales). Evita que "completa la primera"
termine completando una nota que casualmente contiene esas palabras.

`marcarHecha` conserva la nota en el documento (`hecha: true`, `hechaEn`) pero deja
de listarse. Completar es la única forma de sacar una nota de pendientes: no hay
borrado. Mantiene la clave `sha256(userId)` y `consistency: "strong"`, con la
misma política de última escritura gana.

## Pantalla APL (Fase 4)

Un único documento responsive `src/apl/pantalla.json` (APL `2024.3`), pensado para
el Echo Show 11 pero con viewports landscape del hub declarados en el manifiesto
(`ALEXA_PRESENTATION_APL`). Se manda inline en la directiva
`Alexa.Presentation.APL.RenderDocument` con un solo data source, `pantalla`.

**Qué muestra**

- Columna izquierda: saludo ("¿Qué onda, Pancho? Buenas tardes"), fecha ("Viernes, 18 de
  diciembre"), clima de hoy (temperatura actual, condición, máxima y mínima) o el
  aviso "No pude consultar el clima ahora" si falló Open-Meteo, y al pie una ayuda
  breve seguida de una animación Lottie en la esquina inferior izquierda
  (`VectorGraphic` `animacion`, 140×140 dp).
- Columna derecha: arriba el campo de texto (`EditText`) con el teclado en
  pantalla del Echo Show, el botón **Agregar** y el botón "listo" del teclado para
  sumar una nota sin hablar; debajo, todas las notas pendientes (no solo las 3 que
  lee la voz), con número, texto y botón **Completar**. Si no hay notas, lo dice;
  si falló Blobs, muestra un aviso.

**Interacción**

- `TouchWrapper` + `SendEvent`: cada botón manda `["completar", id]`; el campo de
  texto manda `["agregar", texto]` al enviar desde el teclado o al tocar
  **Agregar**.
- Todo llega como `Alexa.Presentation.APL.UserEvent` en
  `src/handlers/pantalla.mjs` y se valida antes de tocar Blobs
  (`src/apl/acciones.mjs`): acción conocida, `id` UUID v4, texto no vacío,
  recortado y de hasta **200 caracteres**.
- Después de cada acción se reenvía el documento completo con un banner de
  confirmación (o de error) y se responde en voz. En pantalla la sesión sigue
  abierta con reprompt "¿Quieres hacer algo más?"; `No`, `Cancel`, `Stop` y
  `Fallback` cierran. Sin APL el comportamiento de voz no cambia.
- El clima del Launch queda cacheado en los atributos de sesión
  (`climaPantalla`): los toques lo reusan para que la tarjeta no parpadee ni
  desaparezca si Open-Meteo falla justo en ese toque. Si no hay caché, se pide.
- Los textos de notas se escapan (`&`, `<`, `>` → entidades) antes de ir al APL,
  porque `Text` interpreta markup simple.

**Estilos y vista previa en la PC**

- Los colores, bordes, paddings y tipografías están centralizados en el bloque
  `styles` al inicio de `src/apl/pantalla.json`. Cada componente los aplica con
  `"style": "nombre"`; los estilos pueden heredar con `extends` (por ejemplo
  `tarjetaClima` y `tarjetaNota` extienden `tarjeta`) y los botones agregan
  `"when": "${state.pressed}"` con `inheritParentState: true` en el `Frame` y el
  `Text` del `TouchWrapper`. El layout (direcciones, `grow`, `spacing`,
  porcentajes) queda inline en cada componente. Para cambiar la paleta o los
  tamaños alcanza con editar `styles`.
- Vista previa sin desplegar: https://developer.amazon.com/alexa/console/ask/displays
  (APL Authoring Tool). En **APL Document** se pega `src/apl/pantalla.json` y en
  **Data JSON** la salida de:

  ```bash
  npm run apl:preview -- con-notas             # imprime el JSON
  npm run apl:preview -- sin-clima --copiar    # ademas lo copia al portapapeles (pbcopy)
  ```

  Escenarios: `con-notas` (default), `con-mensaje`, `vacia`, `sin-clima`,
  `sin-notas`. Los datos los arma `datosPantalla()` (el mismo código que el
  backend), así que el preview respeta el escapado y la forma real del data
  source. El authoring tool es solo para probar estilos: no guardar ni desplegar
  desde ahí; la fuente de verdad es `src/apl/pantalla.json` local.
- `scripts/apl-preview.mjs` no toca Blobs ni la red: solo importa `datosPantalla`
  y serializa datos de ejemplo. Tampoco corre los handlers del backend, así que
  los toques en el preview no actualizan la lista.
- El APL viaja en la respuesta del backend: un cambio de estilos se publica con
  `netlify deploy --alias dev` (no con `ask deploy`, que es solo metadata/modelo).
  La validación final de teclado y toques es en el Echo Show 11.

**Animación Lottie (esquina inferior izquierda)**

- Fuente: `assets/lottie-animation.json` (Bodymovin 4.8.0, lienzo 1000×1000,
  250 frames a 25 fps = 10 s en loop). Se convierte a AVG 1.2 con el conversor
  oficial `apl-translator-lottie` (devDependency):

  ```bash
  npm run apl:lottie   # assets/lottie-animation.json -> public/apl/animacion-v1.json
  ```

  El script `scripts/convertir-lottie.mjs` imprime el tamaño y los avisos del
  conversor. `test/animacion.test.mjs` verifica que el AVG versionado sea
  exactamente el que regenera el script.
- El AVG (`public/apl/animacion-v1.json`, ~134 KB minificado) **no viaja** en la
  respuesta `RenderDocument`: Netlify lo sirve como estático en
  `https://dev--morning-log.netlify.app/apl/animacion-v1.json` y
  `src/apl/pantalla.json` lo referencia por URL. `netlify.toml` agrega
  `Access-Control-Allow-Origin: *` y cache inmutable para `/apl/*` (el
  dispositivo lo baja una vez). El AVG trae su propio `bind` que calcula `frame`
  a partir de `elapsedTime`, así que el `VectorGraphic` no necesita `frame`.
- Si se cambia la animación, generar una versión nueva
  (`public/apl/animacion-v2.json`), actualizar la URL en `pantalla.json` y
  desplegar; no reutilizar la URL porque se cachea como inmutable. Si el archivo
  no carga (sin red o URL caída), la animación no aparece y el resto de la
  pantalla sigue funcionando.
- Avisos del conversor sobre este Lottie: versión de Bodymovin distinta de la
  recomendada (5.7.5), `Merge Paths`, `Repeater`, `skew transform` y un
  `Trim Paths` que falla dentro de un grupo no soportados. La conversión termina
  igual, pero puede diferir del original: conviene revisarla en el Echo Show 11.
  Para una fidelidad total, re-exportar desde After Effects con Bodymovin 5.7.5
  sin esas features y volver a correr `npm run apl:lottie`.
- En el APL Authoring Tool el preview intenta bajar la animación desde la URL
  pública; hace falta conexión a internet para verla.

**Privacidad de la pantalla:** el data source solo lleva saludo, fecha, clima,
textos de notas, IDs internos de nota, totales y mensajes. Nunca `userId`,
`deviceId`, `apiAccessToken` ni credenciales. El render de prueba local verifica
que la respuesta no contenga el `userId` del fixture.

**Límites de la fase**

- La pantalla solo existe durante la sesión de la skill (se refresca en cada
  request); no hay widget en la pantalla de inicio ni sincronización con las
  listas nativas ("Tareas"/"Compras"). Ambas cosas requieren skill certificada o
  APIs discontinuadas, por eso quedan fuera de una skill dev-only.
- El teclado en pantalla con `es-MX` y el timeout exacto de toques tras cerrar la
  sesión se validan en el Echo Show 11 real.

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
netlify dev               # http://localhost:8888
npm test                  # lógica y handlers, sin red (node --test)
```

```bash
curl -s -X POST http://localhost:8888/alexa \
  -H 'content-type: application/json' \
  --data-binary @fixtures/launch.json

# Simula un dispositivo con APL: la respuesta debe traer RenderDocument
curl -s -X POST http://localhost:8888/alexa \
  -H 'content-type: application/json' \
  --data-binary @fixtures/launch-apl.json

# Simula un toque/envío de texto desde la pantalla (requiere una nota real del sandbox)
curl -s -X POST http://localhost:8888/alexa \
  -H 'content-type: application/json' \
  --data-binary @fixtures/apl-agregar.json
```

Los fixtures usan IDs ficticios. Para depurar un caso real, copiar el request
desde **Skill I/O** del simulador y guardarlo como fixture (revisar que no queden
datos personales antes de commitear). La respuesta cruda puede traer tokens:
filtrar con `jq` o inspeccionar solo campos concretos, nunca pegarla completa en
un chat o issue.

`fixtures/launch.json` no declara `Alexa.Presentation.APL` (prueba el camino de
voz sin pantalla); `fixtures/launch-apl.json` sí lo declara y devuelve clima,
notas y directiva APL. `fixtures/apl-agregar.json` es un `UserEvent` de ejemplo
para el sandbox local.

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
  --input-content "abre qué onda" --device-locale es-MX
ask smapi get-skill-simulation --skill-id $S --stage development \
  --simulation-id <id>
```

La simulación manda un request **firmado de verdad** al endpoint, así que valida
firma, `applicationId` y respuesta de punta a punta. Requiere que la skill esté
habilitada para tu cuenta (`set-skill-enablement`).

Ejemplos útiles (el simulador resuelve intent + slot):

```bash
"abre qué onda"                                  # Launch: clima + notas
"qué onda"                                       # Launch por invocación directa
"abre qué onda y decime el clima"                # ConsultarClimaIntent
"abre qué onda y agregá una nota comprar café"   # AgregarNotaIntent
"abre qué onda y leéme las notas"                # ConsultarNotasIntent
"abre qué onda y completé comprar café"          # CompletarPorTextoIntent
"abre qué onda y completá la primera"            # CompletarPorPosicionIntent
"abre qué onda y ayuda"                          # Help (deja micro abierto)
"abre qué onda y cancela"                        # Cancel (cierra)
```

Ojo: la simulación **escribe en el store de producción** (no en el sandbox de
`netlify dev`). Las notas que agregues por ahí quedan de verdad.

La simulación de voz **no valida la pantalla APL**: sirve para comprobar que el
endpoint, el modelo y la respuesta hablada funcionan en producción, pero la
directiva `RenderDocument` y los toques se prueban con fixtures locales
(`launch-apl.json`) y, en definitiva, en el Echo Show 11 real.

## Modelo de interacción

`skill-package/interactionModels/custom/es-MX.json`. Un intent que no está
declarado ahí nunca dispara su handler, por más que exista en el código.

Hoy: `ConsultarClimaIntent`, `ConsultarNotasIntent`, `AgregarNotaIntent`,
`CompletarPorTextoIntent`, `CompletarPorPosicionIntent` (los dos últimos usan
`AMAZON.SearchQuery` y el tipo `PosicionNota`), `Help`, `No`, `Fallback`, `Cancel`
y `Stop`. `No` y `Fallback` agregados para el diálogo continuo: sin declararlos en el modelo,
Alexa nunca los manda. La invocation name es `qué onda` (el nombre visible sigue
siendo `Morning Log`): dos palabras, sin artículos ni preposiciones, sin frases de
lanzamiento y con acento en `qué`, como pide Amazon. Se invoca con "Alexa, abre
qué onda" o, en forma directa, con "Alexa, qué onda" (esa forma depende de que
Alexa reconozca el nombre). Si un cambio futuro de nombre falla la validación de
Amazon (`NAME_FREE_INTERACTION_BUILD`), hay que corregir el modelo y volver a
deployar antes de probar.

## Riesgos conocidos

- `ALEXA_PRESENTATION_APL` está declarado en el manifiesto y desplegado. La skill
  funciona solo con voz si el dispositivo no soporta APL; el render visual, el
  teclado en pantalla (`es-MX`) y el timeout de toques quedan por validar en el
  Echo Show 11 real.
- El endpoint apunta al alias `dev`; para publicar hay que cambiar el `uri` del
  manifiesto a producción.
- Las notas desde la pantalla se validan en el backend (UUID v4 y texto de hasta
  200 caracteres), pero un `UserEvent` solo se acepta durante una sesión abierta:
  pasados unos segundos de inactividad, hay que reabrir la skill para tocar de
  nuevo.
- No hay widget en la pantalla de inicio ni sincronización con listas nativas:
  requieren skill certificada/publicada o APIs discontinuadas.
