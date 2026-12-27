# matesLeveling

## Propósito

Estudio entre semana, tipo Anki pero dinámico, para un taller de matemáticas. Alumnos de
12 a 14 años, **mobile-first**. El profesor administra todo en `admin.html` (mazos, tarjetas, alumnos,
grupos, asignaciones, premios, paquetes, clases en video y ajustes); el alumno entra en
`login.html`, ve su inicio en `index.html`, repasa en `study.html`, colecciona logros en
`achievements.html` y criaturas en `pets.html`, cambia estrellas y compra cofres en `shop.html`, mira sus estrellas y paquetes de clases en `cards.html`, ve los videos de clase en `lessons.html` y a la gente de su grupo en `classmates.html`.

## Stack

- HTML, CSS y JS puro (módulos ES), **sin build ni dependencias instaladas**. Se sirve con
  Live Server (puerto 5501, ver `.vscode/settings.json`, no versionado).
- KaTeX 0.19.1, math.js 15.3.0 y supabase-js 2.121.0 por CDN (jsDelivr, versión fija e
  `integrity`: al subir de versión, recalcularlo en todas las páginas).
- **Prohibido `eval()` y `new Function()`**: las expresiones pasan por el parser propio de
  `math-engine.js`.
- **Supabase** para el alumno y para el panel. En `localStorage` solo quedan las sesiones y las
  preferencias de audio.
- Todo acceso a datos pasa por `student-api.js` (alumno), `admin-api.js` y `admin-students-api.js`
  (panel) o `storage.js` (audio); la interfaz no toca Supabase ni `localStorage` directamente.
  Mantenerlo así.
- Se publica en Vercel como sitio estático: preset *Other*, sin comando de build ni variables de
  entorno. `.vercelignore` deja fuera `supabase/`, `tests/`, `scripts/` y `dev/`.

## Mapa del proyecto

| Archivo | Responsabilidad |
|---|---|
| `login.html` + `assets/js/login.js` + `assets/css/login.css` | Entrada del alumno con usuario y contraseña |
| `index.html` + `assets/js/home.js` | Inicio del alumno: pendientes, familiar, rango y nivel, semana y totales |
| `cards.html` + `assets/js/cards.js` + `assets/css/cards.css` | «Mis tarjetas»: estrellas, canjes y paquetes de 8 clases |
| `achievements.html` + `assets/js/achievements.js` + `assets/css/achievements.css` | «Logros»: el álbum por categoría, con filtro |
| `assets/js/achievement-emblems.js` | Emblema SVG de cada logro, nombres de rareza y fechas (sin DOM) |
| `pets.html` + `assets/js/pets.js` + `assets/css/pets.css` | «Bestiario»: familiar equipado, cofres, esencia, probabilidades, colección con su filtro y ficha de cada especie |
| `assets/js/bestiary.js` + `assets/css/sprites.css` | Dibujo de criaturas, hábitats y cofres, su animación y las cuentas de etapas, experiencia, seguro y filtro (sin DOM) |
| `assets/js/pet-gestures.js` | Gestos y símbolos de las criaturas: cuadros, cuál toca y cada cuánto (sin DOM) |
| `assets/js/pet-motion.js` | Los ejecuta, y el botón que pausa a las criaturas |
| `assets/js/pet-card.js` + `assets/css/pet-card.css` | La carta de una especie, la misma en la ficha y al salir de un cofre: marco por rareza, inclinación con el cursor, destello y grito |
| `assets/pets/`, `assets/chests/` | Sprites del bestiario y los cofres. Los escribe `generate_bestiary.py`: no se editan a mano |
| `assets/habitats/` | El fondo de cada especie. Los escribe `generate_habitats.py`: no se editan a mano |
| `assets/habitats-card/` | El fondo vertical de su carta. Los escribe `generate_card_art.py`: no se editan a mano |
| `assets/js/celebrations.js` + `assets/css/celebrations.css` | Diálogo de celebraciones, paso a paso, y el aviso del inicio. Lo que arma las tarjetas son funciones puras |
| `shop.html` + `assets/js/shop.js` + `assets/css/shop.css` | «Tienda»: canje de cada 10 estrellas, cofres y esencia con Polvo Estelar, y sus ventanas |
| `assets/js/stardust.js` | Icono del Polvo Estelar, cuentas de las tarjetas de 10, si alcanza, la frase de cada cofre y textos de cada canje (sin DOM) |
| `assets/js/notice.js` | Cuánto dura el aviso breve: uno solo a la vez (sin DOM) |
| `assets/js/actions.js`, `odds.js` + `assets/css/odds.css` | Lo que comparten el Bestiario y la Tienda: aviso breve, una acción a la vez y el diálogo de probabilidades |
| `lessons.html` + `assets/js/lessons.js` + `assets/css/lessons.css` | «Clases y repaso»: temas desplegables con sus videos |
| `classmates.html` + `assets/js/classmates.js` + `assets/css/classmates.css` | «Compañeros»: la gente de su grupo con su foto, sin ranking, y la carta de su familiar de solo lectura |
| `assets/js/groups.js` | Código de grupo, nombre corto, orden alfabético y el renglón del inicio (sin DOM) |
| `assets/js/youtube.js` | Leer un enlace de YouTube y armar miniatura, reproductor y enlace (sin DOM) |
| `study.html` + `assets/js/study.js` + `assets/css/study.css` | Sesión de estudio: interfaz de los tres modos, resumen y estado vacío |
| `admin.html` + `assets/js/admin.js` + `assets/css/admin.css` | Panel del profesor: acceso y pestañas |
| `assets/js/admin-content.js` | Mazos, Agregar y Explorar |
| `assets/js/admin-filters.js` | Buscar, filtrar y contar las listas del panel: temas, mazos y tarjetas de sus sub-mazos (sin DOM) |
| `assets/js/admin-students.js` | Alumnos: lista con filtro de grupo, alta, detalle, su grupo y su cuenta |
| `assets/js/admin-assignments.js`, `admin-rewards.js`, `admin-packs.js` | Otras tres secciones del detalle |
| `assets/js/admin-achievements.js`, `admin-bestiary.js` | Las secciones «Logros» y «Bestiario» del detalle del alumno, de solo lectura |
| `assets/js/admin-shop.js` | «Tienda y canjes (Polvo Estelar)» del detalle: lo que falta entregar o tachar, y las compras |
| `assets/js/admin-sandbox.js` | «Pruebas / Vista previa» del detalle: criaturas, cofres, esencia, Polvo Estelar, rango y limpiar |
| `assets/js/admin-groups.js` | «Grupos»: lista, alta, archivar, y los alumnos, mazos y temas de cada uno |
| `assets/js/admin-lessons.js` | «Clases»: temas y videos, su orden, qué está habilitado y quién ve cada tema |
| `assets/js/admin-settings.js` | Ajustes: tope, vigencia, puntajes, repetición espaciada y clase cancelada |
| `assets/js/admin-ui.js`, `admin-forms.js` | Piezas comunes: errores, confirmaciones, listas, fechas, formularios, interruptores, secciones plegables, el encabezado pegajoso del detalle, la barra de búsqueda y filtro, y los tres estados de un tema |
| `assets/js/admin-auth.js`, `admin-client.js` | Sesión del profesor; errores en español, listas largas y envíos sin repetir |
| `assets/js/admin-api.js`, `admin-students-api.js` | Todas las lecturas y escrituras del panel |
| `assets/js/editor.js` | Editor de una tarjeta (se monta en Agregar y en Explorar) |
| `assets/js/supabase-config.js` | URL y llave **pública** del proyecto. Nunca una secreta |
| `assets/js/supabase-client.js` | Cliente, límite de espera y errores en español (`ApiError.kind`) |
| `assets/js/auth.js` | Usuario → correo interno, entrar, salir y `requireStudentSession()` |
| `assets/js/student-api.js` | Todas las lecturas, RPC y fotos del alumno |
| `assets/js/outbox.js` | Cola de respuestas por enviar: en orden y con el mismo UUID al reintentar |
| `assets/js/load-state.js` | Carga, error y «Reintentar» del inicio y de «Mis tarjetas» |
| `assets/js/storage.js` | `localStorage`: preferencias de audio, la pausa de las criaturas y la voz que se deja al inicio |
| `assets/js/templates.js` | La tarjeta: valores por defecto, fila de la base ↔ plantilla, y los ejemplos |
| `assets/js/assignments.js` | Qué tarjetas ve un alumno, con las de su grupo, igual que `private.effective_cards()` |
| `assets/js/math-engine.js` | Parser, fracciones exactas, render a TeX, instancias, valor de la respuesta |
| `assets/js/fractions.js` + `assets/css/fractions.css` | Fracción apilada en HTML con su nombre leído, y el hueco de las comparaciones (sin DOM) |
| `assets/js/math-view.js` | Pinta las partes de una tarjeta, igual en el estudio y en la vista previa del panel |
| `assets/js/answer-checker.js` | Validar respuestas, elegir el modo, generar las 4 opciones |
| `assets/js/srs.js` | Reglas de Anki: orden de la cola, intervalos de los botones, instancia nueva y día de México. `parity` lo compara con el SQL |
| `assets/js/gamification.js` | Semana para pintar y rangos de la vista previa; modelo de premios para `parity` |
| `assets/js/levels.js` | Nivel del 1 al 100: umbrales, avance, lo que se lee y cuándo se sube, `levelUp()` (sin DOM) |
| `assets/js/ranks-theme.js` + `assets/css/ranks.css` | Aspecto de los rangos: paleta, emblema, marco, barra y subida; y la placa y la barra del nivel |
| `assets/js/audio.js` + `assets/audio/` | Voces de la sesión de estudio y efectos del Bestiario y del nivel (`sfx/`, los escribe `generate_bestiary_sfx.py`) |
| `assets/js/profile.js` | Diálogo de nombre y foto del inicio |
| `tests/*.test.mjs` | Pruebas sin dependencias: `node --test` |
| `tests/screenshots-recorrido.mjs` + `tests/arnes/` | Capturas de todas las pantallas contra una base local (ver «Capturas») |
| `dev/audio-tour.html` | Recorrido local de las voces, con marcas y reporte. No se publica ni se enlaza |
| `dev/celebrations-tour.html` | Recorrido local de las celebraciones, con datos de ejemplo. Tampoco se publica ni se enlaza |
| `dev/chests-tour.html` | Recorrido local de cofres, cartas, evoluciones y subidas de nivel. Tampoco se publica ni se enlaza |
| `dev/sfx-tour.html` | Recorrido local de los efectos: cada archivo, la cadena completa y los gritos por etapa. Tampoco se publica ni se enlaza |
| `dev/bestiary-tour.html` | Galería del bestiario, los cofres y sus emblemas. Tampoco se publica ni se enlaza |
| `scripts/generate_bestiary.py` + `scripts/bestiary/` | Dibuja el bestiario y los cofres (necesita Python con Pillow y numpy) |
| `scripts/generate_habitats.py` + `scripts/habitats/` | Dibuja los 15 hábitats con el pincel de las criaturas (mismos requisitos) |
| `scripts/generate_card_art.py` + `scripts/habitats/cards/` | Dibuja los 15 fondos verticales de las cartas, con la paleta y las piezas de su hábitat |
| `scripts/generate_bestiary_sfx.py` + `scripts/audio/` | Sintetiza los efectos del Bestiario y el de subir de nivel (necesita Python con numpy, scipy y Pillow, y `ffmpeg`) |
| `scripts/optimize-audio.mjs` | Recorta, comprime e iguala las voces, sin tocar `sfx/` (necesita `ffmpeg`) |
| `assets/js/decks.js` | Árbol de mazos y rutas `Padre::Hijo` (funciones puras) |
| `assets/css/styles.css` | Tokens de color, tipografía y estilos del inicio |
| `supabase/` | Base de datos: `DESIGN.md`, migración, semilla, Edge Function `admin-students`, `verify-live.mjs` y `tests/` (`npm install && npm test` ahí dentro, o `npm test -- anki limits` para algunas; la función necesita Deno) |

`srs.js`, `gamification.js`, `answer-checker.js`, `decks.js`, `templates.js`, `assignments.js`,
`bestiary.js`, `pet-gestures.js`, `achievement-emblems.js`, `fractions.js`, `groups.js`, `levels.js`, `notice.js`, `stardust.js`, `youtube.js` y `admin-filters.js` no tocan DOM ni almacenamiento.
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

## Inicio en tablet y computadora

Solo `index.html` (`.home-page`); las demás páginas siguen siendo una columna. Las reglas están juntas en `styles.css`, en
«Inicio en tablet y computadora», y todas son `min-width`: **el teléfono no cambia**.

| Ancho | Composición |
|---|---|
| hasta 699 px | Una columna de 26rem. `.home-identity` y `.home-progress` son `display: contents` |
| 700 a 959 px | Una columna de 44rem (704 px). Tienda y clases, estrellas y Perfects, semana y puntos, de dos en dos; Compañeros, a todo lo ancho |
| desde 960 px | 70rem (1120 px) en dos columnas: `.home-identity` (22.5rem; 25rem desde 1200) y `.home-progress`. El aviso de novedades, a todo lo ancho |

- **El HTML no se reordena por ancho**: foto, saludo, estudiar, familiar, Tienda, clases, Compañeros, rango, cifras y logros. En computadora la columna
  derecha enseña rango y cifras antes que esas tres tarjetas, con `order`. Sirve porque lo que recibe el foco se sigue viendo en el
  mismo orden: algo nuevo que se pueda enfocar y se mueva con `order` tiene que mantenerlo. Nunca `tabindex` positivo.
- **Familiar**: a 2× hasta 959 px y **a 3× desde 960** (192 px). El hábitat de 480×288 se recorta por los lados a lo que dé la columna;
  como el fundido es de la caja recortada, las orillas siguen siendo el fondo. Solo escalas enteras.
- **Las pestañas** miden y caen donde en las demás páginas; en el inicio solo su línea llega a las orillas del contenedor.
- Sin familiar (vista previa de rangos) no sale la línea divisoria de la columna izquierda.

## Alumno conectado a Supabase

- **El servidor manda**: puntos, repaso, premios, tope diario y tipo de sesión. El navegador solo
  decide si la respuesta es correcta. Las reglas de abajo están en SQL; `gamification.js` y
  `srs.js` las repiten para que `supabase/tests/parity.mjs` compare.
- Sin sesión, las páginas del alumno van a `login.html`; con una cuenta dada de baja o que no es
  de alumno, también, con `?motivo=`. La sesión se guarda en `localStorage` `matesLeveling.auth`.
- **Respuestas**: el veredicto se ve al momento y «Siguiente» espera a que `submit_answer()`
  confirme. Sin internet se reintenta una vez sola y luego con «Reintentar», siempre con el mismo
  UUID. `accepted: false` = ya no estaba pendiente: se vuelve a pedir la cola.
- **Sesiones**: `daily` siempre primero. `study.html?mode=extended` («Seguir estudiando») solo
  cuenta sin `daily` pendientes; no da Perfect y no se menciona, tampoco en las voces.
- Al abrir `study.html` sin `daily` pendientes se llama a `complete_session()`: cierra una sesión
  que quedó respondida pero sin cerrar. El inicio lo ofrece como «VER MI RESULTADO».
- **Tarjeta rota** (sin instancia posible): se avisa con su mazo y su texto, y la sesión no se
  puede cerrar hasta que el profesor la corrija o archive.
- **Cuándo vuelve una tarjeta** lo dice `submit_answer()` (`still_today`, `due_in`): la página solo
  ordena lo que tiene con `pickNext()`. «Quedan N» cuenta tarjetas; la barra, pasos.
- Los días son de `America/Mexico_City` (`mexicoDay()`), no del dispositivo.

## Panel del profesor (`admin.html`)

- **Acceso**: correo real y contraseña, y su fila en `admins`. Sin sesión se ve el formulario; con
  otra cuenta, el rechazo y «Cerrar sesión». Lo que protege los datos es RLS, no la pantalla.
- Su sesión se guarda aparte (`matesLeveling.adminAuth`): en el mismo navegador pueden estar abiertos
  el panel y la vista del alumno. Si caduca a medio trabajo, se vuelve a entrar sin perder lo escrito.
- **Mazos** por `id` y `parent_id`; renombrar y mover es escribir otra ruta `Padre::Hijo`.
- **Archivar o eliminar**: solo se elimina lo que nadie ha estudiado. Un mazo archivado oculta sus
  sub-mazos y tarjetas; la confirmación dice cuántos. Se ven y restauran con «Ver archivados» (Mazos)
  y «Archivadas» (Explorar).
- «Cargar ejemplos» solo aparece mientras no haya tarjetas propias, y usa `id` fijos: no se duplican.
- **Asignaciones**: un control por mazo y tarjeta con lo que de verdad ve el alumno (heredado,
  incluido o excluido). Volver a «Heredar» borra la regla. Cada tarjeta dice en texto de dónde le llega (regla suya, mazo de su
  grupo o regla de un mazo), con el enunciado en hasta dos líneas.
- **Cuántas tarjetas**: un mazo dice `12 propias · 93 en sub-mazos` o `93 tarjetas en sub-mazos`, nunca `0 tarjetas` si reparte
  por sus sub-mazos (`deckCountText()`), igual en el detalle del alumno y en el del grupo.
- **Detalle de un alumno o de un grupo**: se abre desde arriba, con un encabezado pegajoso (nombre o código) y el foco en él. En
  pantallas angostas trae `Volver a la lista`; ahí las flechas de la tabla solo mueven el foco y `Enter` abre.
- **Con el dedo o en pantallas angostas** (`pointer: coarse` o hasta 52rem), todo lo que se toca mide 44 px. En computadora se
  conserva la densidad. Algo nuevo que se pueda tocar usa `--control`.
- **Quitar foto** (moderación): junto a la foto del alumno, solo cuando la tiene, y con un segundo toque en el mismo botón.
  Borra todos los archivos de su carpeta y después la ruta; su inicio y Compañeros vuelven a la silueta. Si tenía su página
  abierta y guarda su nombre, `saveProfile()` lo reintenta sin la foto.
- Premios, canjes, paquetes y recorridos llevan un `id` que genera el panel (`createAttempt()`):
  repetir tras un corte no los duplica.
- **Plantillas** (al lado de «Limpiar», en Agregar): cargan en el editor una dinámica de comparación o de mixta a impropia,
  con o sin negativos. No se guarda nada hasta pulsar «Agregar».
- **Clases**: temas y videos nacen ocultos y se encienden con su interruptor. Un tema oculto esconde también sus videos, y
  se avisa. «Subir» y «Bajar» guardan el orden completo. Se pega cualquier enlace de YouTube y solo se guarda su identificador.
  Hay un único formulario abierto a la vez, para no perder lo escrito.
  - Los temas entran **plegados** (título, videos, quién lo ve e interruptor) y lo de dentro se construye al abrirlos.
  - Arriba, buscador (sin mayúsculas ni acentos, en títulos de temas y de videos), filtro `Todos | Visibles | Ocultos | Para
    todos | Por grupos` y «Mostrando X de Y». La lista no cambia al encender algo, solo al cambiar la búsqueda o el filtro.
    Con búsqueda o filtro no se reordenan temas.
  - Un cambio repinta solo su tema (`renderTopic()`): no se pierden lo abierto, el desplazamiento ni el foco.
- **Quién ve un tema**: `Todos los grupos` o `Solo grupos seleccionados`, con tres estados por grupo (`Sin asignar | Oculto |
  Habilitado`), los mismos en «Clases» y en «Grupos» (`assignRow()`). Un tema nuevo nace en lo segundo y sin grupos: el panel
  avisa que nadie lo ve todavía. Quitarlo y volverlo a poner son dos estados distintos: nada reactiva en silencio uno `Oculto`.
  - Si el tema está oculto en «Clases», «Habilitado» se lee `En espera` y dice `Asignado, pero oculto en Clases`, con el enlace
    `Ver en Clases`. Ningún aviso promete que se ve.
  - En «Grupos», el detalle tiene buscador y filtro en Mazos (`Todos | Asignados`) y en Videos (`Todos | Asignados | Sin
    asignar | Ocultos`), con su contador.
- **Grupos**: ver «Grupos y compañeros». En «Alumnos» hay filtro (`Todos`, `Sin grupo` y cada grupo) y el código en cada fila; en el detalle,
  «Grupo y compañeros» cambia de grupo, el nombre corto y `Ocultar de Compañeros`. Con siete pestañas, a 360 px caben justas.
- **Tienda y canjes**: «Premio real por entregar» se cierra con «Marcar entregado»; «Canjeada en la app — tachar tarjeta física»,
  con «Tarjeta tachada». La nota es opcional y **el alumno la ve**. En la lista, «1 canje» sale solo si hay algo pendiente.
- **Pruebas / Vista previa** (última sección del detalle, cerrada de entrada): da las 15 bestias en una etapa, 4 cofres, esencia o Polvo Estelar,
  pone un rango y limpia el bestiario. Cambia datos de verdad: es para una cuenta de prueba. No evalúa logros si no se pide, pero
  los que cumpla se desbloquean en la siguiente evaluación. Reglas en «Herramientas de prueba» de `supabase/DESIGN.md`.
- **Ajustes, «Repetición espaciada (Anki)»**: pasos, intervalos, facilidad, orden de las nuevas y
  adelanto. Valen para todo el taller desde la siguiente respuesta. «Vista alumno» y «Cerrar sesión»
  están una sola vez: arriba en computadora, al final de Ajustes en el teléfono.
- La contraseña del alumno se ve al escribirla, pero después no se puede consultar.

### Plantilla (`templates.js`)

`id, type ('dynamic'|'static'), deckId, front, backMode ('auto'|'manual'), back, showDecimalHint,
variables, constraints, requireIntegerResult,
answerMode ('auto'|'input'|'multiple_choice'|'comparison'|'fraction'|'self_grade'),
answerValue, requireSimplified (true), distractors (texto separado por comas), choices (lista), tags, createdAt,
archivedAt`. `choices` son las opciones equivocadas de una estática de opción múltiple, y su correcta es `answerValue`. En la base, las listas son filas (`splitList`); se guarda con `save_card()`.

## Datos en el navegador

- `localStorage`: `matesLeveling.auth` y `matesLeveling.adminAuth` (sesiones) y
  `matesLeveling.audio`: `{ muted, last: {contexto: última voz} }`.
- `matesLeveling.criaturas`: `pausa` si el alumno detuvo a las criaturas.
- `matesLeveling.admin` y `matesLeveling.student` son anteriores a Supabase: nadie los lee, no se
  importan y no se borran.

- `sessionStorage` `matesLeveling.voz`: voz que el estudio deja para que la diga el inicio.

### Perfil (nombre y foto)

- El avatar de `index.html` es un botón (lápiz en la esquina) que abre un `<dialog>` nativo:
  vista previa con el marco del rango, `Nombre` (de 1 a 24 caracteres), subir/cambiar/quitar
  foto, Cancelar, Guardar y Cerrar sesión. Nada se escribe hasta pulsar Guardar.
- La foto se recorta centrada a **256×256**, en **WebP** (JPEG si el navegador no lo codifica) y
  siempre por debajo de los 200 KB del bucket privado `avatars`.
- `saveProfile()` sube el archivo nuevo (`<id>/<uuid>.webp`), llama a `update_my_profile()` y borra
  el anterior, en ese orden. Se muestra con URL firmada de 5 minutos; sin foto, el icono.

## Reglas implementadas

### Modo de respuesta (`resolveAnswer`)

- `auto`: estática → autoevaluación. Entero, decimal, negativo o fracción exacta → teclado.
  Raíz no exacta, `±`, expresión algebraica → opción múltiple. Sin valor comprobable →
  autoevaluación.
- `comparison` y `fraction` solo se usan si el profesor los elige. `resolveAnswer` devuelve además `widget`: la primera se
  registra como `multiple_choice` y la segunda como `input`, así que puntos, repaso y logros no cambian.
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

### Notación de las fórmulas nuevas

| Se escribe | Es |
|---|---|
| `$2 1/3$`, `$-2 1/3$` | Mixta: entero, espacio y fracción. El signo es de toda ella (−7/3, no −5/3) |
| `$mixed({{w}}, {{n}}, {{d}})$` | Mixta con variables |
| `$5 _ 1$` | Hueco para `<`, `=` o `>`. También con fracciones, operaciones y variables |

### Comparación y fracción

- **Comparación**: tres botones, siempre `<`, `=`, `>`; el elegido se ve en el hueco. Teclas `<`, `=`, `>` o 1 a 3, y Enter.
  Acierto o fallo, sin «casi». El signo correcto se calcula: no se guarda.
- **Fracción**: dos casillas (`checkFraction`) y un botón `±`, porque el teclado numérico del iPhone no trae el signo menos.
  `14/6` por `7/3` es «casi» («Equivalente, pero simplifícala.»). Casilla vacía o denominador 0: aviso, sin contar.
- Al fallar una mixta se ve el paso corto: `(2 × 3 + 1) / 3 = 7/3`.
- **El servidor comprueba el veredicto** de estos dos modos y de la opción múltiple estática cuando los valores son
  números sueltos (`study_answers_verify`). Con operaciones manda el navegador.

### Opción múltiple

**Estática**: de 2 a 4 opciones que escribe el profesor (texto, números o signos), barajadas en cada presentación. Si todas son
`<`, `=`, `>`, van siempre en ese orden. El Reverso es opcional.

**Dinámica**: 4 opciones únicas y barajadas: la correcta, distractores del autor, errores de la
operación (sumar numeradores y denominadores, operación contraria) y cercanos (signo,
inversión, ±1, ±2). Con respuesta de texto hacen falta 3 distractores del autor.

### Repetición espaciada, como Anki (por alumno y tarjeta)

Las reglas completas están en «Repetición espaciada» de `supabase/DESIGN.md`. Entre paréntesis, los
valores por defecto; se cambian en Ajustes.

- **Ninguna tarjeta caduca**: `dueOn` dice desde cuándo toca, sin límite de atraso. En la interfaz una
  tarjeta nunca está «vencida»; eso es solo de los paquetes de clases.
- **Nueva** (pasos `1m 10m`): `Otra vez` 1 min, `Difícil` 5.5 min (se ve `6m`), `Bien` 10 min y luego
  1 día, `Fácil` 4 días. Por eso una nueva sale dos veces el primer día.
- **Repaso**: `Difícil` × 1.2 y facilidad −0.15; `Bien` × facilidad (2.5); `Fácil` × facilidad × 1.3 y
  +0.15. El atraso alarga `Bien` y `Fácil`. Máx. 365 días; facilidad mín. 1.3.
- **Repaso fallado**: facilidad −0.20, un paso de `10m` y vuelve a 1 día.
- **Evaluables**: se califican solas (`autoRating`). Fallo → `Otra vez`; tras «casi» → `Difícil`;
  acierto → `Bien`.
- **Autoevaluación**: cuatro botones con su próximo intervalo debajo, también con las teclas 1 a 4.
- **Cola**: pasos cuya hora llegó, repasos y nuevas, hasta el tope diario (10); el resto es de la
  sesión extendida. Sin nada más, los pasos a 20 min o menos se adelantan.
- Cada instancia evita `lastInstanceSignature` (hasta 100 intentos; si solo hay una
  combinación, se repite).

### Puntos y premios

| Situación | Puntos |
|---|---|
| Acierto al primer intento | +3 |
| Acierto tras `almost` | +2 |
| Acierto de una fallada ese día | +1 |
| Autoevaluación `Difícil`, `Bien` o `Fácil` (también tras `Otra vez`) | +1 |
| Los demás pasos de una tarjeta que hoy ya se acertó | 0 |
| Fallo | 0 (sin penalización) |

Los valores están en la tabla `point_rules` y el profesor los puede cambiar.

- **Perfect**: +1 al terminar la sesión diaria sin ningún fallo, con al menos una tarjeta evaluable
  (teclado u opción múltiple; nunca solo autoevaluación) y **máximo uno por día**.
- El inicio separa los Perfects de la app de los que da el profesor en clase; al atajo semanal
  solo llegan los de la app.
- Anti-farmeo: solo puntúan tarjetas pendientes, una vez al día cada una; los fallos del día están en el
  servidor, así que salir y volver no recupera el Perfect ni los +3.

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

### Rangos del Grimorio Arcano

Nombre (con género; sin especificar, el masculino), umbral y colores vienen de la base. El
**dibujo se elige por `theme_key`** (`THEME_KEYS` en `ranks-theme.js`), nunca por el número de
rango; `data-rank` en el CSS es la posición del dibujo. Un tema desconocido usa el primero.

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
cualquier rango con datos de ejemplo y el aviso «Vista previa de rango»; `&gender=female` usa los
nombres femeninos. No pide sesión, no consulta Supabase y no guarda nada.

**Subida de rango**: se celebra una sola vez (ver «Celebraciones»). `complete_session()` solo la indica;
`celebrated_rank_id` se anota al verla.

### Niveles (`levels.js`)

Del 1 al 100, para que algo se mueva casi cada día mientras falta mucho para el siguiente rango. **No se guarda y no da puntos ni
premios**; subir sí se celebra. Se calcula en la página con los puntos totales y el `min_points` del último rango de la base.

- `umbral(n) = round(último × ((n − 1) / 99) ^ 1.45)`, y como mínimo `n − 1` para que nunca haya dos iguales. El último rango se lee
  de `ranks` en cada carga: si el profesor lo mueve, los niveles se reacomodan solos. Más allá de él, `Nivel máximo`.
- Con 3500: nivel 2 en 4 puntos, 5 en 33, 10 en 108, 25 en 448, 50 en 1262, 75 en 2295, 90 en 2999, 99 en 3449 y 100 en 3500.
- Un último rango de menos de 99 puntos cuenta como 99. Sin catálogo de rangos, `levelFor()` da `null` y no se muestra.
- Se ve en la tarjeta de rango del inicio (placa, barra fina y «Faltan 18 puntos para el nivel 58») y en el panel, en el
  encabezado del detalle del alumno, junto al rango y los puntos.
- **Subir se celebra** (`level_up`) sin nada en la base: `levelUp({ total, gained, later })` compara el nivel antes y después de los puntos
  que se están celebrando. En el estudio, los de esa sesión; en el inicio, los de clase por ver. `later` aparta los que ya están en el total
  pero se celebrarán en otro momento, así cada tramo sale una vez. Varios niveles de golpe son un solo paso (`Nivel 1 → Nivel 3`).
- Un ajuste o un rango de prueba no se celebran: solo mueven el punto de partida. Sus límites están en «Celebraciones» de `supabase/DESIGN.md`.

### Logros del Grimorio

32 insignias con rareza (común, raro, épico, legendario) y un secreto. **No dan puntos ni estrellas**
ni cambian el repaso. La regla exacta de cada una está en «Logros» de `supabase/DESIGN.md`.

- Las desbloquea el servidor (`private.evaluate_achievements()`): al cerrar la sesión
  (`complete_session()` devuelve `new_achievements`) y cuando el profesor premia, canjea o sella. No se
  retiran.
- El catálogo es de la base (`achievements`); la página solo pone el emblema según `icon_key`. **La
  rareza cambia la forma del sello**, no solo el color. Un logro nuevo necesita su regla en SQL y su
  emblema (`tests/achievements.test.mjs` lo comprueba).
- Un secreto sin desbloquear llega sin nombre, condición ni icono: se ve `??? · Logro secreto`.
- Se muestran en `achievements.html`, en «Últimos logros» del inicio (hasta 3), en el resumen de la
  sesión y en el panel (`Logros (X / 32)`, cerrada de entrada). El total sale del catálogo activo.
- Las páginas del alumno tienen tres pestañas: `Inicio`, `Logros` y `Mis tarjetas`. Al Bestiario se entra desde
  el botón «Abrir Bestiario» del inicio.

### Celebraciones

Puntos de clase, Perfect, estrella, nivel, rango, cofre y logros, en ese orden, en un `<dialog>` de una tarjeta por
paso (`1 / 4`, «Siguiente», «Listo», «Saltar» o Esc). Las reglas están en «Celebraciones» de
`supabase/DESIGN.md`.

- **El servidor sabe qué falta**: `get_pending_celebrations()` da las tarjetas y
  `acknowledge_celebrations()` marca las que se vieron, al cerrar el diálogo (también con «Saltar»). Nada
  se guarda en el navegador.
- **Inicio**: aviso «Tienes novedades en tu Grimorio». No se abre solo ni suena hasta pulsar «Abrir».
- **Estudio**: al terminar se celebra solo lo ganado en esa sesión; lo de clase espera en el inicio. Lo que
  se celebra aquí no vuelve a salir allá, y si se cierra la pestaña antes de verlo, sí.
- Premios del mismo tipo y origen van en una tarjeta. Más de 3 logros se juntan en una lista.
- Nunca se muestra la nota del profesor: la respuesta no la trae.
- **Cofre**: se abre **tocando el cofre**, que es un `<button>` de 192 px; no hay botón debajo. Llama a
  `open_chest()` una sola vez y muestra lo que salió: hasta entonces no aparece «Siguiente». Los logros que dé se
  suman a los pasos siguientes. Hasta 3 por diálogo. «Saltar» lo deja sin abrir y sigue avisando. Sin internet
  sigue cerrado y se puede volver a tocar. El recién comprado en la Tienda (`committed`) no trae «Saltar» ni se cierra con Escape
  hasta abrirlo; si falla, sí. Invita con tres latidos (menos de 5 s, WCAG 2.2.2) y se queda quieto.
- **Lo que sale**: una especie nueva, en su carta (`speciesCard()`), con «¡Nueva especie!» donde la ficha dice la etapa y sin nada que elegir.
  El diálogo crece antes de pintarla (`has-card`) y cabe entera desde 320×568. Se inclina, destella y se toca como en la ficha. Una repetida
  sigue en su tarjeta pequeña, con «+10 de Esencia».
- **Nivel**: placa con el número nuevo, `Nivel X → Nivel Y` y su barra; más breve que el rango. En el 100, «¡Nivel máximo!» en oro.
- Mientras se ve una criatura hay un botón de pausa junto al silencio (WCAG 2.2.2).
- La evolución usa el mismo diálogo, pero la arma `pets.js`; y la subida de nivel, `levels.js`: no son algo pendiente del servidor.
- Movimiento reducido: mismas tarjetas, sin animación.

## Grupos y compañeros

Un grupo es una cohorte (`GRUPO090127`). Cada alumno está en uno a la vez, o en ninguno. Las reglas están en «Grupos» y «Compañeros»
de `supabase/DESIGN.md`.

- **Mazos**: lo que ve un alumno es lo de su grupo más lo suyo, y **su regla propia gana siempre**, también para quitar. Lo decide
  `private.effective_cards()`; no se copia nada por alumno. En el panel se lee «Incluido (grupo)» y «Como su grupo».
- **Archivar pausa los mazos del grupo** y nada más: sus videos y sus compañeros se siguen viendo, con «Grupo finalizado». Cambiar de grupo,
  quitar un mazo o archivar **nunca borra historial**: al volver, cada tarjeta sigue donde iba.
- **`get_classmates()` es lo único que se sabe de otro alumno**: nombre corto, foto, rango, nivel y familiar. Nunca puntos, estrellas, rachas,
  experiencia ni usuario. Agregar un campo ahí es una decisión de privacidad, y la prueba revisa las llaves.
- **Foto**: el bucket sigue privado. Cada quien lee la foto vigente de quien le sale en la lista, y nada más; `avatar_path` lleva el `id` de su
  dueño, así que no se muestra ni se guarda. Los enlaces se piden todos juntos (`getPhotoUrls()`) sin detener la página; si uno falla se pide otro
  una vez y luego queda la silueta del inicio. Va **junto al nombre**, no sobre el hábitat: ahí taparía las patas de la criatura.
- **Sin ranking**: orden alfabético, que pone el servidor. Prohibido numerar, coronar, ordenar o filtrar por nivel o rango, y los «me gusta».
- **Nombre corto**: «Sofía Martínez» es «Sofía M.» (la inicial es la de la última palabra). El profesor puede escribir otro.
- **`Ocultar de Compañeros`** es para la cuenta de prueba: no le sale a nadie, pero ella sí ve al grupo.
- Se entra desde la tarjeta «Compañeros» del inicio. Arriba siguen siendo **tres pestañas**. Si no se puede pedir, la tarjeta no sale.
- **Cuadrícula**: 2 columnas, 3 desde 704 px y 4 desde 896. Tocar a alguien abre la carta de su familiar (`createCard()`) sin equipar,
  evolucionar, etapas ni experiencia, y suena su grito. Quien no tiene familiar es una tarjeta que no se abre.
- Los gestos son los de la colección (`grid`): uno a la vez, cada 12 a 20 s.

## Clases y repaso (`lessons.html`)

Videos de YouTube por tema, en desplegables (`<details>`). **No dan puntos ni premios** y no se registra quién los vio.

- Se entra desde la tarjeta «Clases y repaso» del inicio, que dice cuántos temas hay. Arriba siguen siendo **tres pestañas**.
- Lo oculto y lo de otros grupos no llega al navegador: lo filtra RLS. Sin grupo, solo se ven los temas para todos. Un tema sin videos habilitados se ve, y lo dice.
- **Nada del reproductor se carga hasta tocar un video**: antes solo está la miniatura de `i.ytimg.com`. Al tocarla entra un
  `<iframe>` de `www.youtube-nocookie.com` con `sandbox`. Nunca hay dos: abrir otro, plegar el tema o «Cerrar video» lo quita.
- Si la miniatura falla queda el fondo con el botón, y el video se puede abrir igual.
- YouTube responde 404 con una imagen gris de 120 px cuando no conoce un video: el panel la usa para avisar.
- Algunos videos de música no se dejan insertar desde `127.0.0.1`; con `localhost` y con un dominio sí.
- El sitio no tiene `vercel.json` ni CSP. Si se agrega una, hacen falta `img-src https://i.ytimg.com` y
  `frame-src https://www.youtube-nocookie.com`.

## Voces (`assets/audio/`, `audio.js`)

| Carpeta | Cuándo suena |
|---|---|
| `card/correct/` | Acierto; «Bien» en autoevaluación |
| `card/corrected/` | Acierto de una tarjeta que hoy fue fallo o «casi» |
| `card/almost/` + `simplify/` o `format/` | «Casi»: 70 % la del motivo, 30 % la general |
| `card/incorrect/` | Fallo («Otra vez» usa solo `ups`) |
| `session/retry/` | **No es un resultado**: segundo fallo seguido de una tarjeta, o salir a medias |
| `session/perfect/` | Fin de la diaria: sin fallos y con alguna evaluable |
| `session/comeback/` | Fin: dos o más corregidos, o ninguno a la primera y todo corregido |
| `session/good/` | Fin: mayoría bien al primer intento |
| `session/ok/` | Fin: el resto |
| `milestone/rank_up/`, `milestone/star/` | Subida de rango y estrella, después del resultado |
| `milestone/achievement/` | Uno o más logros nuevos: una sola vez, al final de todo |
| `synth/chime` | Puntos de clase: dos notas hechas con Web Audio, sin archivo |

- Los resultados (`perfect`, `comeback`, `good`, `ok`) se evalúan en ese orden
  (`sessionPool`). Una sesión terminada tiene todo corregido: **nunca** suena `retry`.
- **Racha de fallos** (`verdictPool`): desde el segundo fallo seguido de la misma tarjeta,
  `session/retry` **sustituye** a la voz de error (también con «Otra vez»). Acertarla o
  cambiar de día reinicia la racha; fallar tarjetas distintas no cuenta.
- **Abandono**: al pulsar `← Salir` con un fallo sin corregir se encarga una voz de `retry`
  y la dice `index.html` (la navegación la cortaría). Si el navegador no permite
  reproducirla, no pasa nada.
- **Celebraciones**: cada tarjeta dice la suya. Perfect usa `session/perfect/perfecto`, salvo en el estudio,
  donde ya lo dijo la voz del resultado. «Siguiente» corta la anterior; «Saltar» y Esc callan.
- Nunca dos voces a la vez: la de una tarjeta corta a la anterior; las del final se
  encadenan con 320 ms de pausa. No se repite la última voz de cada contexto.
- Web Audio con caché en memoria (tarjetas primero) y `<audio>` de reserva. Si algo falla,
  no se muestra nada.
- Botón de silencio (`aria-pressed`) en `study.html`, persistido.

### Efectos del Bestiario y del nivel (`assets/audio/sfx/`)

Sintetizados en Python, estilo 16 bits, sin grabaciones: mono, 80 kbps, −17 LUFS. Están en `SFX`, no en `POOLS`:
**ninguna página los descarga de entrada**; se piden con `sound.prepare()` al saber que van a sonar.

| Momento | Cadena |
|---|---|
| Tocar un cofre | `chest/shake_<cofre>` → `chest/reveal_<rareza>` → grito de la cría, o `chest/essence_gain` si es repetida → al pasar a la tarjeta del logro, su voz |
| Subir de nivel | `level/level_up` (1.1 s) |
| Evolucionar | `evolution/evolve_s2` o `evolve_s3` → grito en la nueva etapa |
| Tocar una criatura en `pets.html` (colección, ficha o familiar) al familiar del inicio o a la que acaba de salir de un cofre | Su grito, con salto y destello |

- Un solo archivo por especie. La etapa cambia la velocidad y con ella el tono (`CRY_RATES`: 1.14, 1, 0.88); se
  pide con `cryOf(especie, etapa)`, que da `sfx/pets/<especie>@<etapa>`.
- Van en la misma cola que las voces: nunca se enciman. Tocar algo corta lo anterior.
- El silencio también está arriba en `pets.html`, y vale para el inicio.
- **Cambiar uno**: editar su función en `scripts/audio/` (`chests.py`, `evolutions.py`, `cries.py`, `levels.py`) y ejecutar
  `python scripts/generate_bestiary_sfx.py <nombre>` (`--check` para medir sin escribir). Revisa duración, volumen,
  pico y que se oiga en un teléfono; deja `medidas.md` y los espectrogramas en `.impeccable/capturas/sonidos-cofre/`.
- El acorde de la evolución coincide con la aparición (`BURST_AT` en `celebrations.js`): si se mueve, cambiar ambos. Igual, la última
  nota de `level_up` entra a los 0.34 s, cuando aparece el número nuevo (`level-in` en `celebrations.css`).
- **Escucharlos**: `http://127.0.0.1:5501/dev/sfx-tour.html`.

**Agregar o cambiar una voz**: copiar el MP3 en su carpeta, sumarlo a `POOLS` si es nuevo y
ejecutar `node scripts/optimize-audio.mjs` (mono, 44,1 kHz, 64 kbps, −16 LUFS, sin silencios
en los extremos). Los originales quedan en `.audio-originals/`, fuera de git: no borrarlos.

**Escucharlas**: con Live Server, `http://127.0.0.1:5501/dev/audio-tour.html`. Reproduce cada archivo y
las secuencias de una sesión con el mismo `audio.js` (`sound.play()` y `voiceEvents` existen para eso),
y «Copiar reporte» lista los marcados.

## Bestiario y cofres

15 especies con 3 etapas y 4 cofres. **No dan puntos ni estrellas** ni cambian el repaso, y nada se pierde por
faltar. Las reglas, las probabilidades y el seguro están en «Bestiario y cofres» de `supabase/DESIGN.md`.

- **Cofre**: uno por sesión diaria terminada, según el rango; con Perfect, el del nivel siguiente. La extendida da
  uno de Pergamino al día con 70 % o más a la primera.
- **Experiencia**: cada punto nuevo (app o clase) es 1 XP del familiar equipado; 150 para la etapa 2 y 700 para la
  3, en total. Una repetida da esencia (10, 20, 40, 80), que se invierte 1 a 1.
- Las especies sin descubrir llegan sin nombre: se ven en silueta, con `???` y su rareza, en un pedestal liso `#2a2a2a`. Nunca
  se enseña su hábitat, tampoco en su ficha.
- **En el inicio no lleva caja**: la escena entera (320×192, criatura a 2×; en computadora, a 3×) se funde con `#191919` en sus cuatro orillas. Son
  degradados del color de fondo sobre el hábitat (`.familiar-art .habitat::after`), no una máscara. Debajo: nombre, especie y etapa,
  barra, cofres solo si hay, y el botón «Abrir Bestiario» con su tomo (SVG propio en `index.html`). Sin criaturas, el cofre de Pergamino.
- Los nombres salen de la base; el dibujo se elige por su llave. La rareza de una criatura es común, rara, épica o
  **mítica** (la de un logro, legendario).
- El profesor solo lo mira, salvo con las herramientas de prueba del panel.
- Las criaturas se mueven sin parar, así que donde salen hay un botón de pausa (WCAG 2.2.2).

### Colección y ficha

- **Experiencia**: `experience()` da la cifra, el porcentaje y los textos de la barra en la colección y en la ficha. Es el total
  acumulado sobre la meta (390 de 700 es 55 %), igual que con el familiar. Las barras llevan el color de la rareza.
- **Rareza**: un solo botón que recorre `Todas`, `Común`, `Rara`, `Épica`, `Mítica` y vuelve (`nextRarity()`), de ancho fijo. Se
  combina con los tres de estado. Sin coincidencias, `emptyCollection()` dice por qué y «Ver todas» quita los dos filtros.
- **Tarjeta**: `.pet-face` abre la ficha y `Equipar` es otro botón, a su lado. No anidarlos.
- **Ficha**: es una carta vertical de 5 a 7 (`createCard()` de `pet-card.js`; lo propio de la ficha, en `pets.css`), con su fondo de `assets/habitats-card/` de orilla a orilla y las acciones
  fuera, debajo. A 2.5 px por píxel del dibujo en el teléfono de 360 (300×420, criatura de 160 px) y a 3 donde caben (360×504, 192 px).
  Entera y sin deslizar en 360×740. Arriba, etapa, nombre y rareza; abajo, leyenda, experiencia, las tres etapas y la fecha.
- La tira de etapas cambia la criatura y suena en su tono; las que faltan son siluetas deshabilitadas. «Evolucionar» sale aunque no
  esté equipada.
- **Marco**: un metal por rareza (`--metal`, `--halo`, `--foil`): plata mate, zafiro con vetas, prisma violeta, y oro con magenta y halo.
- **Destello**: cruza una vez (menos de 1 s) al abrirla y al tocar a la criatura. **Inclinación**: hasta 6° y solo con ratón; el
  reflejo va detrás de la criatura y del texto. Al cursor lo escucha `.pet-card-spot`, que no se inclina: si fuera la carta, temblaría.
- **Sin descubrir**: marco de su rareza, niebla, silueta de la etapa 1 y `???`. Con movimiento reducido no hay entrada, destello ni inclinación.

### Gestos

Micro-gestos al azar sobre los mismos sprites, con `Element.animate()` y solo `transform` y `opacity`. **El ritmo se cambia en
`TIMING`, al inicio de `pet-gestures.js`.**

| Dónde | Cada cuánto | Qué |
|---|---|---|
| Familiar (inicio y Bestiario) y la del escenario de la ficha | 7 a 16 s (`hero`) | `hop`, `tilt`, `wiggle` y `bounce_double`; las que vuelan, `float_bob` en vez del último. La mitad trae un símbolo (`emoteChance`) |
| Colección | 12 a 20 s (`grid`) | Una sola criatura obtenida, de las que se ven: `tilt`, y `hop` o `float_bob`. Sin símbolos |
| Al tocarla | Al momento | `cheer`: salto y destello del color de su rareza |
| Más de 45 s sin tocar nada (`sleepyAfter`) | Como el familiar | Gestos tranquilos y `zZ` |

- Nunca el mismo gesto dos veces seguidas. Cada uno empieza y termina en `transform: none`. **Prohibido voltear en espejo**
  (`scaleX(-1)`): varias especies no son simétricas.
- En pausa, con la pestaña oculta o con movimiento reducido no queda ningún temporizador, y tocarla solo suena. Con un diálogo
  abierto, lo de atrás no se mueve.
- En la colección cada una respira a destiempo (`idleDelay()`).
- **Un gesto nuevo**: sus cuadros en `GESTURES` y su nombre en `REPERTOIRE`; un símbolo, su dibujo en `EMOTES`. Se prueban sin
  esperar en `http://127.0.0.1:5501/dev/bestiary-tour.html`, sección «Gestos» (ahí falta ponerles nombre en `GESTURE_NAMES`).

### Dibujos

- **Criaturas**: `assets/pets/<especie>_s<1|2|3>.webp`, 256×64 (4 cuadros de 64×64). Se animan con CSS y
  `steps(4)`. **Cofres**: `assets/chests/<cofre>.webp`, 144×48 (cerrado, grieta, abierto; cuadros de 48×48).
- Se muestran a escala entera (1×, 2×, 3×) con `image-rendering: pixelated`. La sombra va en CSS, nunca en el dibujo.
- **Estilo de las criaturas** (`scripts/bestiary/brush.py`): masas de color limpias y sin contorno, de perfil o tres
  cuartos, mirando a la derecha. **Prohibidas las líneas oscuras por dentro**: donde una parte tapa a otra del mismo
  color, la de atrás baja un tono de su rampa (`RAMPS`). Lo casi negro es solo para ojos, nariz y boca. Los 64 px
  están para que quepan alas y colas: no hay que llenarlos. Los cofres usan el motor anterior (`engine.py`).
- **Redibujar**: editar `scripts/bestiary/species/<especie>.py` (o `chests.py`) y ejecutar
  `python scripts/generate_bestiary.py <especie>` (`<especie>:2` para una etapa, `--check` para no escribir,
  `--compare <commit>…` para la comparativa contra otras versiones, `--sheet <nombre>` para nombrarla). Revisa alto, suelo (`y = 60`), de 5 a 11 colores,
  bordes del lienzo, contraste sobre `#191919` y `#242424`, y que los cuadros sean distintos.
- **Hábitats**: `assets/habitats/<especie>.webp`, 160×96, sin animación. Van detrás de la criatura, a su misma escala, dentro de un
  `.scene` (`sprites.css`) con 4 píxeles del dibujo de aire abajo (`--air`): así pisa el suelo pintado (fila 88). `is-faded` funde
  las orillas con `--fade`. La colección solo enseña unas 75 columnas del centro: lo que identifica al lugar va cerca de ahí.
- **Redibujar un hábitat**: editar `scripts/habitats/scenes/<especie>.py` y ejecutar `python scripts/generate_habitats.py <especie>`
  (`--check` para no escribir). Detrás de la criatura va oscuro y casi liso: revisa luz, detalle y contraste contra sus tres
  etapas. Sin argumentos deja `habitats-15.png` y `habitats-con-bestias.png` en `.impeccable/capturas/bestiario-habitats/`.
- **Fondos de las cartas**: `assets/habitats-card/<especie>.webp`, 120×168. La criatura pisa la fila 104, en las columnas 28 a 91. Arriba
  (filas 0 a 32) va el nombre y abajo (de la 112) la leyenda: masas tranquilas, nada que brille. Lo que cuenta el lugar, a los lados y
  entre las filas 12 y 50.
- **Redibujar una**: editar `scripts/habitats/cards/<especie>.py` y ejecutar `python scripts/generate_card_art.py <especie>` (`--check` para no
  escribir). Mide lo mismo que los hábitats. Sin argumentos deja `fullart-15.png` y `fullart-fondos.png` en `.impeccable/capturas/fullart-tienda/`.
  Los colores del marco están repetidos en `FRAMES`, solo para esa lámina.
- Las hojas de contacto quedan en `.impeccable/capturas/bestiario-refs/`. `node tests/screenshots-bestiario.mjs`
  revisa la galería con axe y deja ahí sus capturas; no necesita base de datos.

## Tienda y Polvo Estelar

Cada 10 estrellas se cambian por 100 de Polvo Estelar o por un premio en clase. **No da puntos ni estrellas** ni toca el
repaso, las probabilidades o las evoluciones. Las reglas están en «Tienda y Polvo Estelar» de `supabase/DESIGN.md`.

- **Tres cifras distintas**: «Estrellas totales» son todas las ganadas y no baja nunca; «en tu tarjeta» resta las que están por entregar y las
  canjeadas (con el profesor o en la app); lo disponible en la Tienda sí incluye las que están por entregar. Todo se recorta a 0.
- El servidor hace las cuentas (`private.star_blocks()`); `starBlocks()` solo las explica.
- **Se entra** desde la tarjeta «Tienda» del inicio y el enlace del Bestiario, junto a «Probabilidades». Arriba siguen siendo tres pestañas.
- **El saldo** se queda fijo arriba a la derecha. Violeta y dorado es solo del Polvo Estelar; el celeste, de la Esencia.
- **Un artículo** son dos botones hermanos: el de arriba (nombre y dibujo) abre su información; el del precio compra. En la tarjeta no
  va ningún otro texto. No anidarlos.
- **Información**: la frase de un cofre sale de sus pesos reales (`oddsPhrase()`), con las cuatro probabilidades, el seguro y su propio
  botón de compra. La tabla completa está en la «i» de Cofres y en el Bestiario.
- **Sin saldo** el precio se apaga pero **no lleva `disabled`**: al tocarlo sale `Te faltan 25` 2.2 s (`glance()`). Repetir reinicia el
  mismo aviso. Dentro de una ventana, el aviso es el de esa ventana: lo de atrás no se lee en voz alta.
- **Comprar siempre confirma** en una ventana con el costo y el saldo de antes y después. El foco empieza en «Cancelar».
- **Un cofre comprado se abre en ese momento** con el diálogo y los sonidos de siempre: no se puede dejar para después. Si se corta la
  conexión, sigue suyo y avisa en el inicio y en el Bestiario.
- Las opciones de la tarjeta de 10 estrellas confirman en su lugar, sin ventana, y pesan lo mismo: ninguna se recomienda.
- Precios y textos de los artículos vienen de `shop_items`.

## Capturas

`npm install` una vez en `tests/arnes` y en `supabase/tests`; después `node tests/screenshots-recorrido.mjs [filtro]` desde
la raíz. Necesita Chrome y `tests/arnes/bin/postgrest` (o `POSTGREST` con su ruta). Con `logros` como
filtro, las imágenes y su índice quedan en `.impeccable/capturas/logros/`; con `celebraciones`, en
`.impeccable/capturas/celebraciones/`; con `bestiario-sistema`, en `.impeccable/capturas/bestiario-sistema/`;
con `sonidos-cofre`, en `.impeccable/capturas/sonidos-cofre/`; con `bestiario-vivo-sandbox`, en
`.impeccable/capturas/bestiario-vivo-sandbox/`; con `tarjetas-clases`, en
`.impeccable/capturas/tarjetas-clases/`; con `bestiario-habitats`, en
`.impeccable/capturas/bestiario-habitats/`; con `tienda-polvo-estelar`, en
`.impeccable/capturas/tienda-polvo-estelar/`; con `inicio-familiar-niveles`, en
`.impeccable/capturas/inicio-familiar-niveles/` (mide en los píxeles que ningún hábitat deje ver su orilla); con `fullart-tienda`, en
`.impeccable/capturas/fullart-tienda/` (cartas y Tienda); con `fullart-desbloqueo-nivel`, en
`.impeccable/capturas/fullart-desbloqueo-nivel/` (la carta al salir de un cofre y la subida de nivel); con `inicio-escritorio`, en
`.impeccable/capturas/inicio-escritorio/` (el inicio a 360, 390, 768, 1024, 1280 y 1440 px: composición, orden de Tab, hábitats a 3×
y las demás páginas a 1280); con `grupos-companeros`, en `.impeccable/capturas/grupos-companeros/` (el profesor arma los grupos en el
panel y entran un alumno de cada uno, otro sin grupo, el de un grupo archivado y la cuenta oculta); con `companeros-avatares`, en `.impeccable/capturas/companeros-avatares/` (fotos cuadradas,
panorámicas y verticales, sin foto, la que falla y la carta); con `panel-agil`, en `.impeccable/capturas/panel-agil/` (abrir un segundo
grupo en el teléfono, un tema oculto en Clases, «Clases» plegada y con búsqueda, mazos con sub-mazos, el origen de cada tarjeta, los
botones a 44 px y «Quitar foto» de punta a punta). En `tarjetas-clases` el profesor crea las tarjetas y los videos en el panel y un
alumno los usa.
YouTube es imitado en todas las capturas.
Con otro `ARNES_PORT` caben varias corridas a la vez.

- Levanta PostgreSQL, PostgREST y un Auth imitado en 127.0.0.1, con datos de ejemplo. Nunca toca el
  proyecto real.
- Deja las imágenes y `INDICE.md` en `.impeccable/capturas/recorrido/` (fuera de git). El índice solo se
  escribe sin filtro.
- Falla si en alguna pantalla hay infracciones de axe, desborde o errores en consola.

## Convenciones

- **Commits atómicos**, un cambio lógico por commit, mensajes en español (Conventional
  Commits). **Sin coautoría de IA**: nada de `Co-Authored-By`, `Generated with …`, enlaces
  ni menciones a IA en ningún mensaje.
- Al tocar interfaz usar las skills `frontend-design`, `impeccable` (modo herramienta) y
  `design:accessibility-review`.
- Verificar en **360 px, 390 px y 1280 px** (`index.html`, también en 768, 1024 y 1440) y auditar con axe: **0 infracciones WCAG 2.2 AA**
  en `login.html`, `index.html`, `study.html`, `cards.html`, `achievements.html`, `pets.html`, `shop.html`, `lessons.html`, `classmates.html` y `admin.html`,
  sin errores propios en consola.
- **No añadir enlaces visibles a `admin.html` desde las páginas del alumno.**
- No dejar usuarios ni filas de prueba en el proyecto real de Supabase.

## Pendientes y notas

- `supabase/`: leer `DESIGN.md` antes de tocar el esquema. La migración inicial ya está aplicada
  en el proyecto real: los cambios van en migraciones nuevas. Las reglas de repaso y premios
  están repetidas en SQL: si cambian `srs.js`, `gamification.js` o los rangos, cambiar ambos
  lados (`parity` lo comprueba).
- Algunos mensajes de `math-engine.js` dicen «Bloque» aunque la interfaz dice «Variables».
- No hay `favicon.ico`; todas las páginas declaran `star.webp` como icono.
- Al publicar en otro dominio hay que sumarlo al secreto `ALLOWED_ORIGINS` de `admin-students`; si no,
  el panel no puede crear, dar de baja ni borrar alumnos.
- El profesor confirmó el 27 de diciembre de 2026 que ya aplicó en el proyecto real todas las migraciones, hasta
  `20261228120000_tienda_polvo_estelar.sql`.
  `migration list --remote` lo dice con certeza.
- **Faltan por aplicar**, en este orden y **antes** de publicar la página, `20261229120000_grupos_y_companeros.sql` (sin ella, «Grupos»,
  «Alumnos» y «Clases» del panel no cargan) y `20261230120000_companeros_avatares.sql` (sin ella, Compañeros sale sin fotos).
- Una variable de tipo «Fracción» con denominador mínimo negativo hace fallar la tarjeta («Invalid argument»). Es anterior a
  los formatos nuevos.
- `node --test` cubre los formatos de tarjeta, los niveles, las cuentas de la Tienda, los códigos de grupo y nombres cortos, el aviso breve, la inclinación de la carta, los enlaces de YouTube, el repaso, la elección de voz, la
  regla de usuario, los errores, los datos del alumno, la cola de envíos y lo que el panel calcula
  (mazos, reglas, tarjetas, búsqueda, filtros y conteos). De la interfaz contra Supabase solo quedan en el repositorio las capturas.
