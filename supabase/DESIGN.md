# Base de datos de matesLeveling

Esquema para Supabase (PostgreSQL 17) en tercera forma normal. **Todavía no está conectado a
la app**: hoy todo sigue en `localStorage`.

| Archivo | Qué es |
|---|---|
| `migrations/20261222120000_esquema_inicial.sql` | Tablas, reglas, funciones, RLS, permisos y bucket |
| `seed.sql` | Los 8 rangos del Grimorio Arcano |

## 1. Decisiones principales

1. **El rol no es una columna.** Ser profesor es estar en `admins`; ser alumno, estar en
   `students`. No existe un campo `role` que alguien pueda intentar cambiarse.
2. **Asignar un mazo es una regla viva.** Las tarjetas que se agreguen después aparecen solas.
   Una regla por tarjeta la contradice cuando haga falta.
3. **El repaso no depende de la asignación.** Quitar una tarjeta no borra su progreso.
4. **Los totales no se guardan, se suman.** Puntos, estrellas, Perfects y rango salen de los
   movimientos, así que nunca se desajustan.
5. **Los topes son llaves primarias.** Dos estrellas por semana y un Perfect por día no
   dependen de que el código acierte: la base no admite la fila sobrante.
6. **El alumno no escribe en ninguna tabla.** Envía su respuesta a una función, y ella decide
   puntos, repaso y premios.

## 2. Diagrama

```mermaid
erDiagram
    AUTH_USERS ||--o| admins : "es"
    AUTH_USERS ||--o| students : "es"

    rank_themes ||--o{ ranks : "viste"
    ranks ||--|{ rank_names : "se llama"
    ranks |o--o{ students : "último celebrado"

    decks |o--o{ decks : "contiene"
    decks ||--o{ cards : "agrupa"
    cards ||--o{ card_variables : "sortea"
    cards ||--o{ card_constraints : "restringe"
    cards ||--o{ card_distractors : "confunde con"
    cards ||--o{ card_tags : ""
    tags ||--o{ card_tags : ""

    students ||--o{ deck_assignments : "recibe"
    decks ||--o{ deck_assignments : ""
    students ||--o{ card_assignments : "recibe"
    cards ||--o{ card_assignments : ""

    students ||--o{ card_progress : "repasa"
    cards ||--o{ card_progress : ""
    students ||--o{ study_sessions : "estudia"
    study_sessions ||--o{ study_answers : "registra"
    cards ||--o{ study_answers : ""

    students ||--o{ study_days : "día activo"
    study_sessions ||--o| perfect_awards : "gana"
    students ||--o{ weekly_star_awards : "gana"
    students ||--o{ manual_rewards : "recibe"
    manual_rewards ||--o| manual_reward_notes : "nota"
    students ||--o{ prize_redemptions : "canjea"

    students {
        uuid id PK
        text username UK
        text display_name
        gender gender
        text avatar_path UK
        smallint celebrated_rank_id FK
        timestamptz deactivated_at
    }
    ranks {
        smallint id PK
        int min_points UK
        text theme_key FK
    }
    rank_names {
        smallint rank_id PK, FK
        gender gender PK
        text name
    }
    decks {
        uuid id PK
        uuid parent_id FK
        text name
        timestamptz archived_at
    }
    cards {
        uuid id PK
        uuid deck_id FK
        card_type card_type
        text front
        back_mode back_mode
        text back
        card_answer_mode answer_mode
        text answer_value
        boolean require_simplified
        timestamptz archived_at
    }
    card_variables {
        uuid card_id PK, FK
        text name PK
        variable_type var_type
        numeric min_value
        numeric max_value
        text expression
    }
    card_progress {
        uuid student_id PK, FK
        uuid card_id PK, FK
        int repetitions
        int lapses
        smallint interval_days
        date due_on
        srs_status status "generada"
        numeric ease_factor "generada"
    }
    study_sessions {
        uuid id PK
        uuid student_id FK
        timestamptz started_at
        timestamptz completed_at
        date study_date "generada"
    }
    study_answers {
        uuid id PK
        uuid session_id FK
        uuid card_id FK
        used_answer_mode answer_mode
        answer_outcome outcome
        text instance_signature
        text response
        smallint points_awarded
    }
    perfect_awards {
        uuid student_id PK, FK
        date study_date PK, FK
        uuid session_id UK, FK
    }
    weekly_star_awards {
        uuid student_id PK, FK
        date week_start PK "generada"
        star_milestone milestone PK
        timestamptz awarded_at
        timestamptz delivered_at
    }
    manual_rewards {
        uuid id PK
        uuid student_id FK
        reward_kind kind
        int amount
        manual_origin origin
        date awarded_on
    }
    prize_redemptions {
        uuid id PK
        uuid student_id FK
        smallint stars_spent
        text prize
        date redeemed_on
    }
```

## 3. Tercera forma normal

- **1FN**: cada celda tiene un solo valor, sin listas ni columnas repetidas.
- **2FN**: con llave compuesta, todo depende de la llave completa.
- **3FN**: ninguna columna depende de otra que no sea llave.

| Entidad | Llave | 1FN | 2FN | 3FN |
|---|---|---|---|---|
| `admins` | `id` | Sí | Llave simple | Nombre y fecha describen a la persona |
| `students` | `id` (`username` también es única) | Sí | Llave simple | Rango actual y totales no están: dependen de los puntos |
| `rank_themes` | `key` | Seis colores con papeles distintos, no una lista | Llave simple | Los colores dependen del tema |
| `ranks` | `id` (`min_points` también) | Sí | Llave simple | Colores fuera (dependen del tema); sin columna de «nivel» (depende de los puntos) |
| `rank_names` | rango + género | Un nombre por fila, no `nombre_m`, `nombre_f` | El nombre necesita rango **y** género | Una sola columna aparte de la llave |
| `decks` | `id` | Sin la ruta `A::B::C`, que es una lista | Llave simple | La ruta se deduce de los padres |
| `cards` | `id` | Variables, restricciones, distractores y etiquetas en sus tablas | Llave simple | Solo el `deck_id`, sin datos del mazo |
| `card_variables` | tarjeta + nombre | Una variable por fila | El rango es de *esa* variable en *esa* tarjeta | Las columnas que no son de su tipo quedan vacías, por `CHECK` |
| `card_constraints`, `card_distractors` | tarjeta + posición | Uno por fila; antes era texto con comas | El texto necesita ambas | Una sola columna aparte de la llave |
| `tags` / `card_tags` | `id` / tarjeta + etiqueta | Una etiqueta por fila | `card_tags` es solo llave | El nombre está una sola vez |
| `deck_assignments`, `card_assignments` | alumno + mazo o tarjeta | Sí | El acceso es de *ese* alumno a *ese* contenido | Una sola columna aparte de la llave |
| `card_progress` | alumno + tarjeta | Sí | El repaso necesita ambos | Ver excepciones 1 y 2 |
| `study_sessions` | `id` | Sí | Llave simple | Aciertos y puntos se calculan; ver excepción 1 |
| `study_answers` | `id` | Una respuesta por fila | Llave simple | Sin `student_id`: depende de la sesión; ver excepción 3 |
| `study_days` | alumno + día | Sí | Es solo llave | Sin más columnas |
| `perfect_awards` | alumno + día (`session_id` también) | Sí | La sesión identifica por sí sola | Todo determinante es llave; ver excepción 4 |
| `weekly_star_awards` | alumno + semana + hito | Sí | Obtención y entrega son de esa estrella | Ver excepción 1 |
| `manual_rewards` | `id` | Un premio por fila | Llave simple | `awarded_on` es independiente de `created_at` (se puede capturar después) |
| `manual_reward_notes` | premio | Sí | Llave simple | Solo la nota |
| `prize_redemptions` | `id` | Un canje por fila | Llave simple | Sin saldo: se calcula |

### Excepciones, y cómo sería la versión pura

1. **Columnas generadas** (`study_date`, `week_start`, `status`, `ease_factor`). Dependen de
   otra columna, pero las calcula PostgreSQL y nadie puede escribirlas, así que no hay
   anomalías posibles. Hacen falta para que las llaves e índices puedan usarlas.
   - Las dos últimas eran **dependencias transitivas escondidas** en el objeto `srs`: con las
     reglas de `srs.js`, `status` se deduce de `repetitions` y `lapses`, y
     `easeFactor = max(1.3, 2.5 − 0.2 × lapses)`.
   - *Pura*: quitarlas y repetir la expresión en cada consulta.
   - Si algún día hay más botones que «Otra vez» y «Bien», la facilidad dejará de deducirse:
     `alter column ease_factor drop expression` la convierte en columna normal sin perder datos.
2. **`interval_days` y `due_on`**. Se podrían recalcular repitiendo todo el historial con el
   algoritmo. Se guardan porque son el estado del repaso, y para que cambiar el algoritmo no
   mueva las fechas ya prometidas. *Pura*: solo respuestas, y recorrerlas en cada consulta.
3. **`points_awarded`**. Hoy se deduce de las respuestas y la tabla de puntos. Se guarda porque
   es un hecho: si mañana un acierto vale 12, los de ayer siguen siendo 10. *Pura*: una tabla
   de tarifas con vigencias.
4. **`student_id` y `study_date` en `perfect_awards`**. La sesión ya los determina, pero son la
   llave que impide dos Perfects el mismo día. Una llave foránea compuesta obliga a que
   coincidan con la sesión. *Pura*: solo `session_id`, y confiar el tope al código.
5. **Fórmulas como texto** (`front`, `expression`…). `{{a}}x + {{b}}` es un valor en el
   lenguaje de `math-engine.js`; la base no mira dentro. *Pura*: una tabla de nodos por
   fórmula, imposible de editar y sin ninguna ventaja aquí.
6. **`username` y el correo interno de Auth** dicen lo mismo en dos sistemas. Es el precio de
   entrar sin correo; solo el servidor cambia ambos (sección 5).

**No hay `JSONB` guardado** ni totales en caché. `save_card()` recibe un JSON, pero solo como
transporte: lo reparte en tablas.

## 4. Cómo se resuelve cada necesidad

### Asignación por alumno

Gana la regla más específica: **tarjeta > sub-mazo > mazo padre**. Sin regla, no se ve.

| Quiero… | Se guarda |
|---|---|
| Dar un mazo completo | `deck_assignments` · `included` |
| Darlo, menos un sub-mazo | Además, el sub-mazo · `excluded` |
| Darlo, menos una tarjeta | Además, `card_assignments` · `excluded` |
| Dar solo tarjetas concretas | `card_assignments` · `included` |

- **(a) Tarjetas nuevas en un mazo ya asignado**: aparecen solas, como nuevas. Para una
  selección fija, se asignan las tarjetas una por una en vez del mazo.
- **(b) Desasignar y reactivar**: el progreso está en `card_progress`, que no apunta a las
  asignaciones. Al volver conserva repeticiones, fallos e intervalo; si su fecha ya pasó, sale
  como vencida.
- **Retirar contenido**: `archived_at` en una tarjeta o un mazo (con todo lo que contiene) lo
  oculta a todos. Una tarjeta ya estudiada no se puede borrar, para no perder historial.

### Sesiones y puntos

`study_answers` guarda cada intento, incluidos los «casi». De ahí sale todo: primer intento,
casi corregido, fallo corregido y autoevaluación (vista `session_results`). `completed_at`
vacío significa que la dejó pendiente. Las reglas son las de `srs.js` y `gamification.js`.

### Estrellas, Perfects y su origen

| Origen | Dónde | Tope |
|---|---|---|
| App: puntos | `study_answers.points_awarded` | Un acierto por tarjeta y sesión |
| App: Perfect | `perfect_awards` | 1 por día, por llave primaria |
| App: estrella | `weekly_star_awards` | 2 por semana: los hitos `habit` y `constancy`, una vez cada uno |
| Clase | `manual_rewards` · `class` | Sin tope; siempre positivo |
| Corrección | `manual_rewards` · `adjustment` | Puede restar, sin dejar el total en negativo |

Los premios manuales no se editan ni se borran: un error se corrige con otro movimiento.
`reward_history` los muestra juntos y `student_totals` los suma. La nota va en su propia tabla
porque RLS protege filas, no columnas: el alumno ve el premio, **no la nota**.

### Tarjetita física y canjes

`student_totals.stars` es todo lo ganado y nunca baja al canjear. La vista `star_cards` dice lo
que hay en la tarjetita:

**en la tarjetita = ganadas − por entregar − canjeadas**

- **Estrellas de la app**: nacen *por entregar*. En clase, el profesor las marca como entregadas
  (`delivered_at`); se puede deshacer.
- **Estrellas de clase**: se pegan en el momento, así que cuentan de inmediato.
- **Canje**: `redeem_prize()` descuenta 10 (o las que se indiquen) y anota el premio. No deja
  canjear más de las que hay, ni dos veces por doble clic. Un canje mal capturado se borra y las
  estrellas vuelven.
- **Al empezar**: las estrellas que cada alumno ya tenga en papel se cargan una vez con
  `grant_reward()` y la nota «saldo inicial».

### Rangos

El rango actual se calcula desde los puntos (`student_ranks`). Agregar, renombrar, mover
umbrales o cambiar colores es editar filas. **Un emblema nuevo sí necesita código**: los dibujos
están en `ranks-theme.js`, y `theme_key` dirá cuál usar. Debe existir siempre un rango en 0.
Con género «no especificado» se usa el nombre masculino (el de hoy), salvo que se agregue un
tercer nombre, por ejemplo «Aprendiz del Cero», como fila `unspecified`.

### Fechas

El servidor trabaja en UTC, donde a las 18:00 de México ya es el día siguiente. Todo día pasa
por `America/Mexico_City` (`private.local_date()` y las columnas generadas); nunca se usa
`current_date`. La hora la pone el servidor: cambiar el reloj del celular no sirve de nada.

### Doble clic y pestañas simultáneas

1. Cada función bloquea la fila del alumno: sus premios pasan de uno en uno.
2. Respuestas, premios manuales y canjes llevan un `id` creado por el navegador: reenviarlos no
   duplica, tampoco si se cortó la conexión.
3. Si lo anterior fallara, quedan las llaves únicas.

## 5. Acceso

### Usuario y contraseña sin correo

Supabase Auth pide un correo, así que se le da uno interno que nadie ve:
`ana.lopez` → `ana.lopez@alumnos.mateslevelling.invalid`. La terminación `.invalid` está
reservada y nunca puede recibir mensajes. El formulario pide «Usuario» y arma el correo.

- **Normalización**, igual al dar de alta y al entrar: sin espacios alrededor, minúsculas, sin
  acentos y `ñ` → `n`. La base solo admite ese formato (3 a 20 letras o números, con `.`, `-` o
  `_` en medio), por eso basta un `UNIQUE`: «Ana» y «ana» no pueden coexistir.
- El usuario de un alumno dado de baja sigue reservado.

**Ajustes obligatorios del proyecto** (Authentication):

| Ajuste | Valor | Por qué |
|---|---|---|
| Allow new users to sign up | **Apagado** | Sin registro público |
| Anonymous sign-ins | **Apagado** | Igual |
| Confirm email y Secure email change | **Encendidos** | Si no, un alumno podría cambiar su correo interno desde DevTools |

Aun con el registro abierto por error, una cuenta sin fila en `students` no ve nada salvo los
nombres de los rangos.

**El profesor** es uno solo, y un índice único impide agregar un segundo por error. Crear su usuario en el panel de Supabase con correo real y ejecutar una vez
`insert into public.admins (id, display_name) values ('<uuid>', 'Profe');`.

### Qué se hace en cada lugar

| Operación | Dónde | Por qué |
|---|---|---|
| Ver lo propio | Consulta directa | RLS filtra |
| `get_study_queue`, `submit_answer`, `complete_session`, `update_my_profile` | RPC `SECURITY DEFINER` | El alumno no puede escribir tablas. Ninguna acepta un id de alumno: lo toman de la sesión |
| `grant_reward`, `redeem_prize` | RPC `SECURITY DEFINER` | Comprueban que llama el profesor y bloquean al alumno |
| Marcar estrellas entregadas, borrar un canje | Consulta directa del profesor | RLS y permiso solo sobre esa columna |
| `save_card` | RPC normal | Guarda la tarjeta completa o nada; decide RLS |
| Mazos, asignaciones, rangos, género y nombre | Consulta directa del profesor | RLS solo se lo permite a él |
| Alta, cambio de usuario, contraseña, baja y borrado | **Servidor** | Usan la API de administración de Auth |

Las funciones que sí reciben un alumno están en el esquema `private`, que la API no publica y
que el navegador no tiene permiso de ejecutar.

### Operaciones del servidor

Recomiendo **una Edge Function de Supabase** en lugar de Vercel: la llave secreta ya está ahí y
no hay que copiarla a otro servicio. Primero valida el token de quien llama y que esté en
`admins`. La llave (`service_role`, o *secret key* en los proyectos nuevos) **nunca** va al
navegador ni a git.

- **Alta**: `createUser({ email, password, email_confirm: true })` y luego la fila en
  `students`. Si la segunda falla, borra el usuario recién creado.
- **Contraseña**: `updateUserById(id, { password })`. Cierra todas las sesiones del alumno; un
  token ya emitido sigue sirviendo hasta que caduca (1 hora por defecto).
- **Cambio de usuario**: primero el correo interno, después `username`; si falla, se revierte.
- **Baja**: llena `deactivated_at` y bloquea con `ban_duration`. Lo primero corta el acceso a
  los datos **al instante**, aunque la sesión siga viva. Reactivar es deshacer ambos.
- **Borrado definitivo**, por ejemplo si lo pide su familia: borrar sus fotos, su fila de
  `students` (arrastra todo su historial) y su usuario de Auth, en ese orden.

### Row Level Security

| | Sin sesión | Alumno | Profesor |
|---|---|---|---|
| Rangos | — | Lee | Todo |
| Tarjetas, variables, restricciones, distractores | — | Lee **las asignadas** | Todo |
| Mazos | — | Lee los de sus tarjetas | Todo |
| Etiquetas y asignaciones | — | — | Todo |
| `students` | — | Lee su fila | Lee; edita nombre, género y foto |
| Repaso, sesiones, respuestas y premios | — | Lee lo suyo | Lee; marca entregas |
| Canjes | — | Lee los suyos | Lee y borra |
| Notas de premios | — | — | Lee |

Sin política, está prohibido. Los permisos se conceden uno por uno, porque los proyectos nuevos
de Supabase ya no exponen las tablas por sí solos y los antiguos conceden de más.

### Fotos

Bucket `avatars` **privado**, 200 KB como máximo, solo WebP y JPEG. Ruta
`<id del alumno>/<uuid>.webp`: cada quien lee, sube y borra solo en su carpeta; el profesor, en
todas. Se muestran con URL firmada de corta duración. Cambiarla es: subir archivo nuevo →
`update_my_profile()` → borrar el anterior.

### Lo que este diseño no impide

**Un alumno con conocimientos técnicos puede hacer trampa en sus propias tarjetas.** Las
respuestas se corrigen en el navegador, que recibe la fórmula y la solución y le dice al servidor
si acertó. El daño está acotado: solo tarjetas asignadas y pendientes, una vez cada una, y
nunca más de 2 estrellas por semana. Quedan guardados los números y lo que escribió, así que se
puede revisar.

Para cerrarlo haría falta una Edge Function que genere el ejercicio y lo corrija con el mismo
`math-engine.js`. Las tablas ya sirven para eso. Para un taller con trato directo no lo haría
ahora.

## 6. Al conectar la app

- `storage.js` es el único módulo de datos, pero sus funciones pasarán a ser asíncronas:
  `home.js`, `study.js` y `admin.js` tendrán que esperarlas.
- Los puntos y premios los calculará el servidor. `srs.js` y `gamification.js` quedan para
  pintar; al cambiar una regla, cambiarla en ambos lados.
- **Una tarjeta rota impide cerrar la sesión.** Hoy la app la omite; el servidor la sigue viendo
  pendiente. El editor prueba 25 combinaciones antes de guardar, así que debería ser raro; se
  resuelve corrigiéndola o archivándola.
- El diálogo de perfil permite dejar el nombre vacío; la base pide de 1 a 24 caracteres.
- Los `id` pasan de `tpl_…` a UUID y las listas con comas a filas (`splitList` ya las separa).
- Los emblemas se eligen hoy por número de rango; habrá que elegirlos por `theme_key`.

## 7. Más adelante, sin tablas todavía

- **Ranking semanal**: los datos ya están. Haría falta un apodo y una casilla para participar en
  `students`, y una función que devuelva solo el Top 3 y la posición propia.
- **Asistencia**: una tabla alumno + fecha.
- **Fuera de alcance**: cobros y pagos.

## 8. Qué se probó

En **PostgreSQL 17.10 real**, temporal y fuera del proyecto, con los roles y esquemas de Supabase
imitados y la migración ejecutada sin superusuario:

- La migración y la semilla se aplican; repetir la semilla no duplica.
- **Mismas reglas que la app**: alumnos simulados durante 4 semanas, con miles de respuestas y la
  mitad de las sesiones de noche, pasaron a la vez por el JavaScript actual y por el SQL. Cola,
  puntos, estrellas, Perfects, repaso y rango: 0 diferencias.
- **RLS, permisos y fotos**: 90 comprobaciones, incluidos los intentos de escritura desde DevTools.
- **Asignación, integridad y premios**: 56.
- **Entregas y canjes**: 25, incluidos 12 canjes a la vez.
- **Concurrencia**: 6, con 12 conexiones simultáneas.
- **Velocidad** con 40 alumnos y 200 000 respuestas: menos de 50 ms el inicio del alumno y
  unos 0,1 s la lista del profesor.

**Sin probar**: un proyecto de Supabase de verdad. Faltan ahí el inicio de sesión, la API, las
URL firmadas y los límites del bucket. El comportamiento de contraseñas y bloqueos se leyó en el
código fuente de Supabase Auth, no se ejecutó.

## 9. Decisiones confirmadas

Confirmadas por el profesor el 22 de diciembre de 2026.

1. Los Perfects de clase **no** cuentan para el atajo de 4 días: solo los de la app.
2. Las tarjetas nuevas de un mazo asignado aparecen solas.
3. El alumno puede cambiar su nombre visible y su foto sin aprobación. El profesor siempre ve su
   usuario.
4. Con género «no especificado» se usa el nombre de rango masculino.
5. El alumno no puede leer la nota de un premio.
6. Las estrellas de la app van a la tarjetita física, y se registran entregas y canjes.
7. Un día sin tarjetas pendientes no puede ser activo, aunque con pocas tarjetas no haya 5 días
   posibles en la semana.
8. Hay un solo profesor. Si algún día hay más, basta quitar el índice `admins_single_key`; todos
   verían a todos los alumnos.
9. Los datos de quien deja el taller se guardan hasta que el profesor los borre.
