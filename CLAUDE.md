# matesLeveling

## Propósito

Estudio entre semana, tipo Anki pero dinámico, para un taller de matemáticas. Alumnos de
12 a 14 años, **mobile-first**. El profesor crea plantillas en `admin.html`; el alumno ve
su inicio en `index.html` y repasa en `study.html`.

## Stack

- HTML, CSS y JS puro (módulos ES), **sin build ni dependencias instaladas**. Se sirve con
  Live Server (puerto 5501, ver `.vscode/settings.json`, no versionado).
- KaTeX 0.19.1 y math.js 15.3.0 por CDN (jsDelivr, con `integrity`).
- **Prohibido `eval()` y `new Function()`**: las expresiones pasan por el parser propio de
  `math-engine.js`.
- Objetivo futuro: **Vercel + Supabase** (el proyecto ya existe; la app todavía no lo usa).
  Todo acceso a datos pasa por `storage.js`; la interfaz no toca `localStorage` directamente.
  Mantenerlo así.

## Mapa del proyecto

| Archivo | Responsabilidad |
|---|---|
| `index.html` + `assets/js/home.js` | Inicio del alumno: pendientes, rango, semana y totales |
| `study.html` + `assets/js/study.js` + `assets/css/study.css` | Sesión de estudio: interfaz de los tres modos, resumen y estado vacío |
| `admin.html` + `assets/js/admin.js` + `assets/css/admin.css` | Creador de tarjetas: Mazos, Agregar, Explorar |
| `assets/js/editor.js` | Editor de una tarjeta (se monta en Agregar y en Explorar) |
| `assets/js/storage.js` | Persistencia, esquema de plantilla y de perfil, ejemplos |
| `assets/js/math-engine.js` | Parser, fracciones exactas, render a TeX, instancias, valor de la respuesta |
| `assets/js/answer-checker.js` | Validar respuestas, elegir el modo, generar las 4 opciones |
| `assets/js/srs.js` | Repetición espaciada, cola del día y reencolado |
| `assets/js/gamification.js` | Rangos, puntos, semana y estrellas, Perfects, sesión abierta |
| `assets/js/ranks-theme.js` + `assets/css/ranks.css` | Aspecto de los rangos: paleta, emblema, marco, barra y subida |
| `assets/js/audio.js` + `assets/audio/` | Voces de la sesión de estudio |
| `assets/js/profile.js` | Diálogo de nombre y foto del inicio |
| `tests/` | Pruebas sin dependencias: `node --test` |
| `scripts/optimize-audio.mjs` | Recorta, comprime e iguala las voces (necesita `ffmpeg`) |
| `assets/js/decks.js` | Mazos y sub-mazos `Padre::Hijo` (funciones puras) |
| `assets/css/styles.css` | Tokens de color, tipografía y estilos del inicio |
| `supabase/` | Base de datos, **sin conectar a la app**: `DESIGN.md`, migración, semilla, Edge Function `admin-students`, `verify-live.mjs` y `tests/` (`npm install && npm test` ahí dentro; la función necesita Deno) |

`srs.js`, `gamification.js`, `answer-checker.js` y `decks.js` no tocan DOM ni almacenamiento.
En `audio.js` la elección de voz y la cola son funciones puras (se pueden probar con Node).

## Sistema de diseño

- Modo oscuro plano: fondo `#191919`, superficie `#242424`, acento `#7c8bff`.
- Botón principal `#333bac` con sombra `#1f246b` (inicio y estudio).
- Ámbar `#ffc629` para estrellas, foco y «casi»; esmeralda `#3ee6a8` para aciertos y
  `Perfects`; `#ff8a8a` para errores.
- `SuperMario256` solo en contadores (números del inicio y del resumen).
- Sin cajas anidadas.
- `admin.html`: utilitario, estilo Anki. Pantallas del alumno: limpias y mobile-first.
- Rangos: SVG generado y CSS, sin imágenes. Cada rango cambia de geometría, remates,
  textura y adornos, **no solo de color** (nada de `hue-rotate`). Toda animación va dentro
  de `prefers-reduced-motion: no-preference`.
- En el estudio las fórmulas usan `\displaystyle` (fracciones a tamaño completo).
  KaTeX 0.19 nombra sus bloques `.katex-base`, no `.base`.

## Datos (`localStorage`)

**`matesLeveling.admin`**: `{ version, decks: [], templates: [] }`. Cada plantilla:
`id, type ('dynamic'|'static'), deck, front, backMode ('auto'|'manual'), back,
showDecimalHint, variables, constraints, requireIntegerResult,
answerMode ('auto'|'input'|'multiple_choice'|'self_grade'), answerValue,
requireSimplified (true), distractors (texto separado por comas), tags, createdAt,
srs { status ('new'|'learning'|'review'|'relearning'), intervalDays, easeFactor,
repetitions, lapses, dueAt (ISO), lastInstanceSignature }`.

**`matesLeveling.student`**: `{ version, name, avatarDataUrl, points, stars, perfects, lastSessionDate,
week: {id (lunes), days: {fecha: {solved, active, perfect}}, stars} | null, rankSeen,
sessions: [últimas 60 {date, graded, evaluable, firstTry, corrected, points, stars,
flawless, perfect, rankUp}], openSession: {date, cards: {id: 'almost'|'failed'}, hadFail,
graded, evaluable, firstTry, corrected, points, stars} | null }`.

`stars` es el total histórico. Los perfiles anteriores conservan el total (sus sesiones
tienen `star: true` y puede quedar `dailyStarAwardedOn`, ya sin uso) y la semana en curso se
arma con su historial.

**`matesLeveling.audio`**: `{ muted, last: {contexto: última voz} }`.

`load()` completa los campos que falten en plantillas antiguas. Datos dañados se respaldan
en `<clave>.respaldo`. No hay login.

**`sessionStorage` `matesLeveling.voz`**: voz que el estudio deja para que la diga el inicio.

### Perfil (nombre y foto)

- El avatar de `index.html` es un botón (lápiz en la esquina) que abre un `<dialog>` nativo:
  vista previa con el marco del rango, `Nombre`, subir/cambiar/quitar foto, Cancelar y
  Guardar. Nada se escribe hasta pulsar Guardar.
- La foto se recorta centrada a **256×256** y se guarda como data URL **WebP** (JPEG si el
  navegador no codifica WebP), calidad 0.82. Pesa unos pocos KB.
- Todo se guarda con `saveIdentity()` de `storage.js` (nombre de 24 caracteres como mucho).
  Con Supabase, `avatarDataUrl` pasará a ser la URL de Storage: cambiar `saveIdentity` e
  `isAvatar`, que hoy solo admite data URL.
- Nombre vacío → saludo «¡Hola!». `avatarDataUrl: null` → icono por defecto.

## Reglas implementadas

### Modo de respuesta (`resolveAnswer`)

- `auto`: estática → autoevaluación. Entero, decimal, negativo o fracción exacta → teclado.
  Raíz no exacta, `±`, expresión algebraica → opción múltiple. Sin valor comprobable →
  autoevaluación.
- Modo explícito imposible: teclado → opción múltiple → autoevaluación. El editor no deja
  guardar una tarjeta cuyo modo explícito no se pueda usar.
- Valor que se valida: `answerValue` si existe (`{{= x}}`, `x`, `2/3`, `x = {{= x}}`); si
  no, el cálculo automático; si el reverso es manual, solo cuando dice **un único**
  resultado (número, o `símbolo = número`).

### Validación (`checkAnswer`), comparación exacta

- `correct`: mismo valor y bien escrito.
- `almost`: mismo valor, pero fracción sin reducir, entero escrito como fracción, decimal
  cuando la respuesta es fracción, raíz sin simplificar, signos dobles o en el
  denominador, decimales dentro de una fracción, o la operación sin calcular (`7-3`).
- `requireSimplified = false` acepta fracciones, raíces y signos sin simplificar; el
  decimal por fracción y la operación sin calcular siguen siendo `almost`.
- `incorrect`: otro valor. Si no se entiende (`3/`, `1/0`) viene con `invalid: true` y la
  interfaz pide corregir **sin contarlo como fallo**.

### Opción múltiple

4 opciones únicas y barajadas: la correcta, distractores del autor, errores de la
operación (sumar numeradores y denominadores, operación contraria) y cercanos (signo,
inversión, ±1, ±2). Con respuesta de texto hacen falta 3 distractores del autor.

### SRS (por plantilla)

- Cola: falladas, luego vencidas y luego nuevas. Sin límite de nuevas.
- `Bien`: intervalo 1 día, 3 días y después `intervalo × easeFactor` (máx. 365); vence a
  medianoche local.
- `Otra vez`: vence ya. Si venía de `review`: `lapses + 1` y `easeFactor − 0.2` (mín. 1.3).
- La fallada vuelve 3 tarjetas después (o a continuación si no quedan otras), sin límite
  de repeticiones.
- Cada instancia evita `lastInstanceSignature` (hasta 100 intentos; si solo hay una
  combinación, se repite).

### Puntos y premios

| Situación | Puntos |
|---|---|
| Acierto al primer intento | +10 |
| Acierto tras `almost` | +8 |
| Acierto de una fallada en la sesión | +4 |
| Autoevaluación `Bien` (también tras `Otra vez`) | +2 |
| Fallo | 0 (sin penalización) |

- **Perfect**: +1 al vaciar la cola sin ningún fallo, con al menos una tarjeta evaluable
  (teclado u opción múltiple; nunca solo autoevaluación) y **máximo uno por día**.
- Anti-farmeo: solo puntúan tarjetas vencidas; se relee el almacenamiento al calificar
  (dos pestañas no puntúan doble); los fallos del día persisten en `openSession`, así que
  salir y volver no recupera el Perfect ni los +10.

### Estrellas semanales (`WEEK` en `gamification.js`)

Semana de lunes a domingo; se reinicia el lunes. **Máximo 2 estrellas por semana** desde la
app, y solo cuentan los días de **lunes a viernes**.

- **Día activo**: vaciar la cola del día (con al menos una tarjeta calificada) **o** acertar
  `min(5, tarjetas cargadas)` tarjetas evaluables.
- **Primera estrella**: 3 días activos. **Segunda**: 5 días activos, o 4 si al menos 2
  fueron Perfect.
- Se entregan en cuanto se cumplen, aunque la sesión no termine.
- Un día sin tarjetas pendientes no se puede completar: con muy pocas tarjetas, el SRS
  puede dejar menos de 5 días posibles.
- El inicio muestra `Esta semana: X / 2` y los sellos `L M X J V`.

### Rangos del Grimorio Arcano (`RANKS` y `THEMES`, mismo orden)

| # | Puntos | Rango | Color | Emblema · barra y marco |
|---|---|---|---|---|
| 0 | 0 | Novicio del Cero | `#94a3b8` | Cero grabado · barra y anillo lisos |
| 1 | 100 | Trazador Arcano | `#38bdf8` | Compás y triángulo · puntas de bronce, muescas en 4 ejes |
| 2 | 250 | Tejedor de Cifras | `#34d399` | Nudo · muescas, hojas rúnicas, destello |
| 3 | 500 | Oráculo del Álgebra | `#4f7cff` | Ojo con `x` · facetas, estrellas, cristales y halo |
| 4 | 900 | Guardián de la Ecuación | `#a78bfa` | Balanza en rombo · nebulosa, doble aro, gema clave |
| 5 | 1500 | Arcano de los Números | `#e11d48` | Estrella de seis puntas y `π` · estandarte, hilos, crestas |
| 6 | 2300 | Sabio Astral | `#fbbf24` | Astrolabio · constelaciones, órbitas, partículas |
| 7 | 3500 | Archimago Matemático | `#fcd34d` + `#22d3ee` | `∞` coronado · cosmos, corona, alas, aura y pulso |

En el rango 7 la barra va al 100 % y dice «Rango máximo alcanzado».

**Unión emblema–barra**: el riel empieza bajo el centro del emblema (`z-index` por encima)
y el avance se mide desde su borde (`--cover`), así que no queda hueco y un porcentaje bajo
se ve. `--rank-progress` va de **0 a 1**, no en porcentaje.

**Vista previa**: `index.html?rank=0…7` (y `&progress=0…100`, 65 por defecto) muestra
cualquier rango con el aviso «Vista previa de rango», sin escribir en `localStorage` (salvo
que se guarde el perfil a propósito).

**Subida de rango**: el resumen de la sesión la celebra una sola vez (`rankSeen`).

## Voces (`assets/audio/`, `audio.js`)

| Carpeta | Cuándo suena |
|---|---|
| `card/correct/` | Acierto; «Bien» en autoevaluación |
| `card/corrected/` | Acierto de una tarjeta que hoy fue fallo o «casi» |
| `card/almost/` + `simplify/` o `format/` | «Casi»: 70 % la del motivo, 30 % la general |
| `card/incorrect/` | Fallo («Otra vez» usa solo `ups`) |
| `session/retry/` | **No es un resultado**: segundo fallo seguido de una tarjeta, o salir a medias |
| `session/perfect/` | Fin: sin fallos y con alguna evaluable |
| `session/comeback/` | Fin: dos o más corregidos, o ninguno a la primera y todo corregido |
| `session/good/` | Fin: mayoría bien al primer intento |
| `session/ok/` | Fin: el resto |
| `milestone/rank_up/`, `milestone/star/` | Subida de rango y estrella, después del resultado |

- Los resultados (`perfect`, `comeback`, `good`, `ok`) se evalúan en ese orden
  (`sessionPool`). Una sesión terminada tiene todo corregido: **nunca** suena `retry`.
- **Racha de fallos** (`verdictPool`): desde el segundo fallo seguido de la misma tarjeta,
  `session/retry` **sustituye** a la voz de error (también con «Otra vez»). Acertarla o
  cambiar de día reinicia la racha; fallar tarjetas distintas no cuenta.
- **Abandono**: al pulsar `← Salir` con un fallo sin corregir se encarga una voz de `retry`
  y la dice `index.html` (la navegación la cortaría). Si el navegador no permite
  reproducirla, no pasa nada.
- Nunca dos voces a la vez: la de una tarjeta corta a la anterior; las del final se
  encadenan con 320 ms de pausa. No se repite la última voz de cada contexto.
- Web Audio con caché en memoria (tarjetas primero) y `<audio>` de reserva. Si algo falla,
  no se muestra nada.
- Botón de silencio (`aria-pressed`) en `study.html`, persistido.

**Agregar o cambiar una voz**: copiar el MP3 en su carpeta, sumarlo a `POOLS` si es nuevo y
ejecutar `node scripts/optimize-audio.mjs` (mono, 44,1 kHz, 64 kbps, −16 LUFS, sin silencios
en los extremos). Los originales quedan en `.audio-originals/`, fuera de git: no borrarlos.

## Convenciones

- **Commits atómicos**, un cambio lógico por commit, mensajes en español (Conventional
  Commits). **Sin coautoría de IA**: nada de `Co-Authored-By`, `Generated with …`, enlaces
  ni menciones a IA en ningún mensaje.
- Al tocar interfaz usar las skills `frontend-design`, `impeccable` (modo herramienta) y
  `design:accessibility-review`.
- Verificar en **360 px, 390 px y 1280 px** y auditar con axe: **0 infracciones WCAG 2.2 AA**
  en `index.html`, `study.html` y `admin.html`, sin errores propios en consola.
- **No añadir enlaces visibles a `admin.html` desde `index.html`.**

## Pendientes y notas

- `supabase/`: leer `DESIGN.md` antes de tocar el esquema. La migración inicial ya está aplicada
  en el proyecto real: los cambios van en migraciones nuevas. Las reglas de repaso y premios
  están repetidas en SQL: si cambian `srs.js`, `gamification.js` o los rangos, cambiar ambos
  lados. A propósito, la base ya tiene puntajes 3 / 2 / 1 / 1 y tope diario; la app los tomará al
  conectarse.
- Algunos mensajes de `math-engine.js` dicen «Bloque» aunque la interfaz dice «Variables».
- No hay `favicon.ico`; las tres páginas declaran `star.webp` como icono.
- `admin.html` no tiene acceso protegido y comparte `localStorage` con el alumno.
- Las pruebas del repositorio solo cubren la elección de voz (`tests/audio.test.mjs`).
