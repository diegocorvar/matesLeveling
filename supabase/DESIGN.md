# Base de datos de matesLeveling

Esquema para Supabase (PostgreSQL 17) en tercera forma normal. Lo usan las páginas del alumno
(`login.html`, `index.html`, `study.html`, `cards.html`,
`achievements.html`, `pets.html`, `shop.html`, `lessons.html` y `classmates.html`) y el panel del profesor (`admin.html`).

La semilla y las migraciones hasta la de la Tienda **ya están aplicadas en el proyecto real** (lo confirmó el profesor el
27 de diciembre de 2026): un cambio de esquema va en una migración nueva, no editando una anterior.

| Archivo | Qué es |
|---|---|
| `migrations/20261222120000_esquema_inicial.sql` | Tablas, reglas, funciones, RLS, permisos y bucket |
| `migrations/20261223180000_srs_anki.sql` | Repetición espaciada como la de Anki y sus ajustes. |
| `migrations/20261223213000_logros_grimorio.sql` | Logros: catálogo, desbloqueos, evaluación y su historial previo. |
| `migrations/20261223230000_celebraciones_grimorio.sql` | Celebraciones: qué premios ya vio cada alumno y cuáles faltan. |
| `migrations/20261224120000_bestiario_cofres.sql` | Bestiario: especies, cofres, esencia, evoluciones y 15 logros más. |
| `migrations/20261226120000_tarjetas_y_clases.sql` | Comparaciones y fracciones, veredicto comprobado, temas y videos de clase. |
| `migrations/20261227120000_admin_sandbox.sql` | Herramientas de prueba del panel |
| `migrations/20261228120000_tienda_polvo_estelar.sql` | Tienda: Polvo Estelar, canje por bloques de 10 estrellas, compras y su catálogo. |
| `migrations/20261229120000_grupos_y_companeros.sql` | Grupos con sus mazos y sus temas de video, y Compañeros. **Sin aplicar todavía en el proyecto real** |
| `migrations/20261230120000_companeros_avatares.sql` | La foto de cada quien en Compañeros. Va después de la anterior. **Sin aplicar todavía en el proyecto real** |
| `seed.sql` | Puntajes de la app y los 8 rangos del Grimorio Arcano. Los catálogos de logros, del Bestiario y de la Tienda van en sus migraciones |
| `functions/admin-students/` | Edge Function para altas, contraseñas, bajas y borrado de alumnos |
| `verify-live.mjs` | Comprueba esa función en el proyecto real con un alumno de prueba |
| `tests/` | Pruebas en un PostgreSQL 17 temporal (`npm install && npm test` dentro de esa carpeta) |

## 1. Decisiones principales

1. **El rol no es una columna.** Ser profesor es estar en `admins`; ser alumno, estar en
   `students`. No existe un campo `role` que alguien pueda intentar cambiarse.
2. **Asignar un mazo es una regla viva.** Las tarjetas que se agreguen después aparecen solas.
   Una regla por tarjeta la contradice cuando haga falta.
3. **El repaso no depende de la asignación ni caduca.** Quitar una tarjeta no borra su progreso, y
   una atrasada espera los días que haga falta.
4. **Los totales no se guardan, se suman.** Puntos, estrellas, Perfects y rango salen de los
   movimientos, así que nunca se desajustan.
5. **Los topes son llaves primarias.** Dos estrellas por semana y un Perfect por día no
   dependen de que el código acierte: la base no admite la fila sobrante.
6. **El alumno no escribe en ninguna tabla.** Envía su respuesta a una función, y ella decide
   puntos, repaso y premios.
7. **Lo ajustable son datos, no código.** Rangos, puntajes y tope diario se cambian editando
   filas.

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

    decks |o--o{ lesson_topics : "se practica con"
    lesson_topics ||--o{ lesson_videos : "agrupa"

    groups |o--o{ students : "reúne"
    groups ||--o{ group_decks : "recibe"
    decks ||--o{ group_decks : ""
    groups ||--o{ group_lesson_topics : "ve"
    lesson_topics ||--o{ group_lesson_topics : ""

    students ||--o{ deck_assignments : "recibe"
    decks ||--o{ deck_assignments : ""
    students ||--o{ card_assignments : "recibe"
    cards ||--o{ card_assignments : ""

    students ||--o{ card_progress : "repasa"
    cards ||--o{ card_progress : ""
    students ||--o{ study_sessions : "estudia"
    study_sessions ||--o{ study_answers : "registra"
    cards ||--o{ study_answers : ""

    achievement_categories ||--o{ achievements : "agrupa"
    students ||--o{ student_achievements : "desbloquea"
    achievements ||--o{ student_achievements : ""
    study_sessions |o--o{ student_achievements : "disparó"
    student_achievements ||--o| achievement_celebrations : "ya visto"

    pet_rarities ||--o{ pet_species : "clasifica"
    pet_species ||--|{ pet_species_stages : "se llama"
    chest_types ||--|{ chest_rarity_odds : "reparte"
    pet_rarities ||--o{ chest_rarity_odds : ""
    students ||--o{ student_pets : "colecciona"
    pet_species ||--o{ student_pets : ""
    students ||--o| student_bestiary_state : "lleva"
    student_pets |o--o| student_bestiary_state : "familiar"
    students ||--o{ student_chests : "gana"
    chest_types ||--o{ student_chests : ""
    study_sessions |o--o| student_chests : "dio"
    pet_species |o--o{ student_chests : "salió"
    students ||--o{ essence_ledger : "mueve"

    students ||--o{ study_days : "día activo"
    study_sessions ||--o| perfect_awards : "gana"
    students ||--o{ weekly_star_awards : "gana"
    students ||--o{ manual_rewards : "recibe"
    manual_rewards ||--o| manual_reward_notes : "nota"
    manual_rewards ||--o| manual_reward_celebrations : "ya visto"
    perfect_awards ||--o| perfect_award_celebrations : "ya visto"
    weekly_star_awards ||--o| weekly_star_celebrations : "ya visto"
    students ||--o{ prize_redemptions : "canjea"
    students ||--o{ star_redemptions : "canjea en la app"
    admins |o--o{ star_redemptions : "atendió"
    chest_types ||--o{ shop_items : "se vende"
    students ||--o{ shop_purchases : "compra"
    shop_items ||--o{ shop_purchases : ""
    student_chests |o--o| shop_purchases : "es"
    students ||--o{ stardust_ledger : "mueve"
    star_redemptions |o--o| stardust_ledger : "dio"
    shop_purchases |o--o| stardust_ledger : "costó"

    students ||--o{ class_packs : "compra"
    class_packs ||--o{ class_stamps : "sella"
    pack_extensions ||--o{ pack_extension_packs : "alcanza"
    class_packs ||--o{ pack_extension_packs : ""

    students {
        uuid id PK
        text username UK
        text display_name
        gender gender
        text avatar_path UK
        smallint daily_card_limit "null = el general"
        smallint celebrated_rank_id FK
        uuid group_id FK "uno a la vez; null = sin grupo"
        boolean hide_from_classmates
        text display_name_short "null = automático"
        timestamptz deactivated_at
    }
    groups {
        uuid id PK
        text code UK "GRUPO090127"
        text name
        date starts_on
        date ends_on
        boolean is_archived
        timestamptz created_at
        timestamptz updated_at
    }
    group_decks {
        uuid group_id PK, FK
        uuid deck_id PK, FK
        timestamptz assigned_at
    }
    group_lesson_topics {
        uuid group_id PK, FK
        uuid topic_id PK, FK
        boolean is_enabled
        timestamptz assigned_at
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
    lesson_topics {
        uuid id PK
        text title
        text description
        uuid deck_id FK "opcional"
        int sort_order
        boolean is_enabled "oculto de entrada"
        text audience "all o groups"
        timestamptz created_at
        timestamptz updated_at
    }
    lesson_videos {
        uuid id PK
        uuid topic_id FK
        text title
        text description
        text youtube_video_id "11 caracteres"
        text duration_label "6:40"
        int sort_order
        boolean is_enabled "oculto de entrada"
        timestamptz created_at
        timestamptz updated_at
    }
    card_progress {
        uuid student_id PK, FK
        uuid card_id PK, FK
        int repetitions
        int lapses
        smallint interval_days
        date due_on "desde qué día toca"
        srs_status status "learning, review o relearning"
        numeric ease_factor
        smallint step "paso de aprendizaje"
        timestamptz due_at "null en un repaso"
    }
    study_sessions {
        uuid id PK
        uuid student_id FK
        session_kind kind "daily o extended"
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
        srs_rating rating "again, hard, good, easy"
        boolean is_step "ya acertada ese día"
        smallint points_awarded
        srs_status prior_status "antes de responder; null = nueva"
    }
    achievement_categories {
        text key PK
        text title UK
        smallint sort_order UK
    }
    achievements {
        text key PK
        text category_key FK
        text title UK
        text description
        achievement_rarity rarity
        text icon_key
        boolean is_secret
        smallint sort_order
        boolean is_active
    }
    student_achievements {
        uuid student_id PK, FK
        text achievement_key PK, FK
        timestamptz unlocked_at
        uuid source_session_id FK "null si no salió de una sesión"
    }
    achievement_celebrations {
        uuid student_id PK, FK
        text achievement_key PK, FK
        timestamptz celebrated_at
    }
    perfect_awards {
        uuid student_id PK, FK
        date study_date PK, FK
        uuid session_id UK, FK
    }
    perfect_award_celebrations {
        uuid session_id PK, FK
        timestamptz celebrated_at
    }
    weekly_star_awards {
        uuid student_id PK, FK
        date week_start PK "generada"
        star_milestone milestone PK
        timestamptz awarded_at
        timestamptz delivered_at
    }
    weekly_star_celebrations {
        uuid student_id PK, FK
        date week_start PK, FK
        star_milestone milestone PK, FK
        timestamptz celebrated_at
    }
    manual_rewards {
        uuid id PK
        uuid student_id FK
        reward_kind kind
        int amount
        manual_origin origin
        date awarded_on
    }
    manual_reward_celebrations {
        uuid reward_id PK, FK
        timestamptz celebrated_at
    }
    prize_redemptions {
        uuid id PK
        uuid student_id FK
        smallint stars_spent
        text prize
        date redeemed_on
    }
    star_redemptions {
        uuid id PK
        uuid student_id FK
        int block_number "única por alumno"
        int stars_spent "10"
        star_redemption_choice choice "stardust o physical_reward"
        int stardust_granted
        star_redemption_status status "pending o settled"
        text note
        timestamptz settled_at
        uuid settled_by FK
    }
    shop_items {
        text key PK
        shop_item_kind kind "chest o essence"
        text chest_type FK
        int essence_amount
        text title
        text description
        int price_stardust
        smallint sort_order UK
        boolean is_active
    }
    shop_purchases {
        uuid id PK "lo genera la página"
        uuid student_id FK
        text item_key FK
        int price_stardust
        uuid chest_id FK
        int essence_granted
    }
    stardust_ledger {
        uuid id PK
        uuid student_id FK
        int delta
        stardust_reason reason "star_block_conversion, shop_purchase o admin_grant"
        uuid redemption_id FK
        uuid purchase_id FK
        timestamptz created_at
    }
    class_packs {
        uuid id PK
        uuid student_id FK
        date starts_on
        date expires_on "propuesto: inicio + 42 días"
    }
    pack_extensions {
        uuid id PK
        smallint days
        text reason
        timestamptz created_at
    }
    pack_extension_packs {
        uuid extension_id PK, FK
        uuid pack_id PK, FK
    }
    class_stamps {
        uuid pack_id PK, FK
        smallint slot PK "1 a 8"
        date attended_on
        text note
    }
    point_rules {
        achievement achievement PK
        smallint points
    }
    pet_species {
        text key PK
        text name UK
        text rarity FK
        text description
        boolean is_active
    }
    pet_species_stages {
        text species_key PK, FK
        smallint stage PK
        text name UK
    }
    chest_rarity_odds {
        text chest_type PK, FK
        text rarity PK, FK
        smallint weight
    }
    student_pets {
        uuid student_id PK, FK
        text species_key PK, FK
        smallint stage
        int xp
        int times_obtained
        timestamptz first_obtained_at
    }
    student_bestiary_state {
        uuid student_id PK, FK
        text equipped_species_key FK
        int pity_epic_counter
        int pity_mythic_counter
        int essence_balance
        int stardust_balance
    }
    student_chests {
        uuid id PK
        uuid student_id FK
        text chest_type FK
        chest_source source "daily, extended, perfect_upgrade, admin_grant o shop"
        uuid source_session_id FK
        date awarded_on
        timestamptz opened_at "null = por abrir"
        text result_species_key FK
        boolean result_is_duplicate
        int result_essence
        text triggered_pity_rarity FK
    }
    essence_ledger {
        uuid id PK
        uuid student_id FK
        essence_reason reason "chest_duplicate, invest_evolution, admin_grant o shop_purchase"
        int delta
        text species_key FK
        timestamptz created_at
    }
    app_settings {
        boolean id PK "siempre true"
        smallint daily_card_limit
        smallint class_pack_days
        smallint stardust_per_star "10"
        smallint star_block_size "siempre 10"
        text learning_steps "1m 10m"
        text relearning_steps "10m"
        smallint graduating_interval_days
        smallint easy_interval_days
        numeric starting_ease
        numeric min_ease
        numeric interval_modifier
        new_card_order new_card_order
        smallint learn_ahead_minutes
    }
```

## 3. Tercera forma normal

- **1FN**: cada celda tiene un solo valor, sin listas ni columnas repetidas.
- **2FN**: con llave compuesta, todo depende de la llave completa.
- **3FN**: ninguna columna depende de otra que no sea llave.

| Entidad | Llave | 1FN | 2FN | 3FN |
|---|---|---|---|---|
| `admins` | `id` | Sí | Llave simple | Nombre y fecha describen a la persona |
| `students` | `id` (`username` también es única) | Sí | Llave simple | Rango actual y totales no están: dependen de los puntos. El tope queda vacío si usa el general, sin copiarlo; el nombre corto, si es el automático. Del grupo, solo su llave |
| `groups` | `id` (`code` también) | Sí | Llave simple | Cuántos alumnos, mazos y temas tiene se cuentan |
| `group_decks` | grupo + mazo | Un mazo por fila | La fecha es de *ese* mazo en *ese* grupo | Una sola columna aparte de la llave |
| `group_lesson_topics` | grupo + tema | Un tema por fila | Habilitado y fecha son de *ese* tema en *ese* grupo | Ninguna depende de la otra |
| `rank_themes` | `key` | Seis colores con papeles distintos, no una lista | Llave simple | Los colores dependen del tema |
| `ranks` | `id` (`min_points` también) | Sí | Llave simple | Colores fuera (dependen del tema); sin columna de «nivel» (depende de los puntos) |
| `rank_names` | rango + género | Un nombre por fila, no `nombre_m`, `nombre_f` | El nombre necesita rango **y** género | Una sola columna aparte de la llave |
| `decks` | `id` | Sin la ruta `A::B::C`, que es una lista | Llave simple | La ruta se deduce de los padres |
| `cards` | `id` | Variables, restricciones, distractores y etiquetas en sus tablas | Llave simple | Solo el `deck_id`, sin datos del mazo. El signo de una comparación no está: se deduce del anverso |
| `card_variables` | tarjeta + nombre | Una variable por fila | El rango es de *esa* variable en *esa* tarjeta | Las columnas que no son de su tipo quedan vacías, por `CHECK` |
| `card_constraints`, `card_distractors` | tarjeta + posición | Uno por fila; antes era texto con comas. Las opciones equivocadas de una estática también van aquí | El texto necesita ambas | Una sola columna aparte de la llave |
| `tags` / `card_tags` | `id` / tarjeta + etiqueta | Una etiqueta por fila | `card_tags` es solo llave | El nombre está una sola vez |
| `deck_assignments`, `card_assignments` | alumno + mazo o tarjeta | Sí | El acceso es de *ese* alumno a *ese* contenido | Una sola columna aparte de la llave |
| `card_progress` | alumno + tarjeta | Sí | El repaso necesita ambos | Ver excepciones 1 y 2 |
| `study_sessions` | `id` | Sí | Llave simple | Aciertos y puntos se calculan; ver excepción 1 |
| `study_answers` | `id` | Una respuesta por fila | Llave simple | Sin `student_id`: depende de la sesión; ver excepciones 3 y 9 |
| `study_days` | alumno + día | Sí | Es solo llave | Sin más columnas |
| `perfect_awards` | alumno + día (`session_id` también) | Sí | La sesión identifica por sí sola | Todo determinante es llave; ver excepción 4 |
| `weekly_star_awards` | alumno + semana + hito | Sí | Obtención y entrega son de esa estrella | Ver excepción 1 |
| `manual_rewards` | `id` | Un premio por fila | Llave simple | `awarded_on` es independiente de `created_at` (se puede capturar después) |
| `manual_reward_notes` | premio | Sí | Llave simple | Solo la nota |
| `prize_redemptions` | `id` | Un canje por fila | Llave simple | Sin saldo: se calcula |
| `class_packs` | `id` | Los sellos van aparte, no en 8 columnas | Llave simple | Sin estado ni clases restantes: dependen de los sellos y de la fecha de hoy |
| `class_stamps` | paquete + casilla | Un sello por fila | La fecha es de *esa* casilla de *ese* paquete | La nota no depende de la fecha; el alumno se deduce del paquete |
| `pack_extensions` | `id` | Un recorrido por fila | Llave simple | Días y motivo son de la operación, no de cada paquete; no se guarda a cuántos alcanzó |
| `pack_extension_packs` | recorrido + paquete | Un paquete por fila | Es solo llave | Sin más columnas |
| `point_rules` | logro | Un puntaje por fila, no cuatro columnas | Llave simple | Una sola columna aparte de la llave |
| `achievement_categories` | `key` (`title` y `sort_order` también) | Sí | Llave simple | Nombre y orden de la categoría, una sola vez |
| `achievements` | `key` (`title` también) | Sí | Llave simple | Solo la llave de la categoría; sin cuántos lo tienen |
| `student_achievements` | alumno + logro | Un desbloqueo por fila | Fecha y sesión son de *ese* logro de *ese* alumno | Ver excepción 10; sin contador «X de 32» |
| `manual_reward_celebrations` | premio | Una marca por fila | Llave simple | Solo cuándo se vio; de quién es lo dice el premio |
| `perfect_award_celebrations` | sesión (llave de `perfect_awards`) | Igual | Llave simple | Igual |
| `weekly_star_celebrations` | alumno + semana + hito | Igual | La fecha es de *esa* estrella | Una sola columna aparte de la llave |
| `achievement_celebrations` | alumno + logro | Igual | La fecha es de *ese* desbloqueo | Una sola columna aparte de la llave |
| `pet_rarities` | `key` (`name` y `sort_order` también) | Sí | Llave simple | La esencia de una repetida depende de la rareza, no de la especie |
| `pet_species` | `key` (`name` también) | Sí | Llave simple | Solo la llave de su rareza |
| `pet_species_stages` | especie + etapa (`name` también) | Un nombre por fila, no tres columnas | El nombre necesita ambas | Una sola columna aparte de la llave |
| `chest_types` | `key` (`name` y el rango también) | Sí | Llave simple | Nada depende de otra columna |
| `chest_rarity_odds` | cofre + rareza | Un porcentaje por fila, no cuatro columnas | El peso es de *esa* rareza en *ese* cofre | Una sola columna aparte de la llave |
| `student_pets` | alumno + especie | Sí | Todo es de *esa* criatura de *ese* alumno | Ver excepción 11; sin nombre ni rareza |
| `student_bestiary_state` | alumno | Sí | Llave simple | Ver excepción 12 |
| `student_chests` | `id` (`source_session_id` también, si hay) | Un cofre por fila | Llave simple | Ver excepción 13; sin la rareza que salió: es de la especie |
| `essence_ledger` | `id` | Un movimiento por fila | Llave simple | Solo se agrega |
| `star_redemptions` | `id` (alumno + número de tarjeta también) | Un bloque por fila | Llave simple | Lo que dio es un hecho de ese día: cambiar el ajuste no lo reescribe. Sin saldo ni «cuántos lleva» |
| `shop_items` | `key` (`sort_order` también) | Un artículo por fila | Llave simple | Solo la llave del cofre. Sus probabilidades siguen en `chest_rarity_odds`, no se copian |
| `shop_purchases` | `id` (`chest_id` también, si hay) | Una compra por fila | Llave simple | Precio y esencia son de ese día, como en un recibo. Ver excepción 14 |
| `stardust_ledger` | `id` (`redemption_id` y `purchase_id` también, si hay) | Un movimiento por fila | Llave simple | Solo se agrega. Ver excepción 14 |
| `lesson_topics` | `id` | Sin lista de videos | Llave simple | Solo la llave del mazo. Cuántos videos tiene se cuenta |
| `lesson_videos` | `id` | Un video por fila | Llave simple | Solo el identificador de YouTube: la dirección y la miniatura se arman con él. Que no se vea por tener el tema oculto se deduce |
| `app_settings` | `id` (una sola fila) | Los pasos son una lista: ver excepción 8 | Llave simple | Cada ajuste es independiente |

### Excepciones, y cómo sería la versión pura

1. **Columnas generadas** (`study_date`, `week_start`). Dependen de otra columna, pero las calcula
   PostgreSQL y nadie puede escribirlas, así que no hay anomalías posibles. Hacen falta para que
   las llaves e índices puedan usarlas. *Pura*: repetir la expresión en cada consulta.
   - `status` y `ease_factor` también lo eran mientras solo había «Otra vez» y «Bien». Con cuatro
     botones ya no se deducen de los aciertos y fallos: son columnas normales.
2. **El estado del repaso** (`status`, `step`, `interval_days`, `ease_factor`, `due_on`, `due_at`).
   Se podría recalcular repitiendo todo el historial con el algoritmo. Se guarda para que cambiar el
   algoritmo o un ajuste no mueva las fechas ya prometidas. *Pura*: solo respuestas, y recorrerlas
   en cada consulta.
   - `due_on` se deduce de `due_at` mientras se aprende, pero en un repaso no hay hora: es el único
     dato. Un `CHECK` obliga a que coincidan.
3. **`points_awarded`**. Hoy se deduce de las respuestas y la tabla de puntos. Se guarda porque
   es un hecho: si mañana un acierto vale 5, los de ayer siguen siendo 3. *Pura*: una tabla
   de tarifas con vigencias.
4. **`student_id` y `study_date` en `perfect_awards`**. La sesión ya los determina, pero son la
   llave que impide dos Perfects el mismo día. Una llave foránea compuesta obliga a que
   coincidan con la sesión. *Pura*: solo `session_id`, y confiar el tope al código.
5. **Fórmulas como texto** (`front`, `expression`…). `{{a}}x + {{b}}` es un valor en el
   lenguaje de `math-engine.js`; la base no mira dentro. *Pura*: una tabla de nodos por
   fórmula, imposible de editar y sin ninguna ventaja aquí.
6. **`expires_on`**. Es inicio más vigencia más los recorridos, pero se guarda porque se puede
   editar a mano. Es la fecha pactada de *ese* paquete, y cambiar la vigencia general no la mueve.
   *Pura*: guardar solo ajustes y sumarlos en cada consulta, con la edición manual como otro ajuste.
7. **`username` y el correo interno de Auth** dicen lo mismo en dos sistemas. Es el precio de
   entrar sin correo; solo el servidor cambia ambos (sección 5).
8. **Pasos como texto** (`learning_steps`, `relearning_steps`). «1m 10m» es una lista ordenada en
   una celda. Se escribe y se lee siempre entera, como en Anki, y un `CHECK` valida el formato.
   *Pura*: una tabla tipo de paso + posición + segundos, con hasta 10 filas por ajuste.
9. **`is_step`**. Se deduce de si hay un acierto anterior de esa tarjeta el mismo día. Se guarda para
   que el índice único que impide puntuar dos veces pueda usarla. *Pura*: buscarlo en cada consulta.
10. **`student_id` en `student_achievements` con `source_session_id`**. La sesión ya dice de quién
    es, pero el alumno es parte de la llave que impide desbloquear dos veces y muchos logros no
    tienen sesión. Una llave foránea compuesta obliga a que coincidan.
11. **`stage` en `student_pets`**. Se deduce de si hay fecha en `evolved_s2_at` y `evolved_s3_at`; un
    `CHECK` obliga a que coincidan. *Pura*: solo las fechas.
12. **`essence_balance`, `stardust_balance` y los dos contadores del seguro**. El saldo es la suma de `essence_ledger`, y los
    contadores se podrían contar en los cofres abiertos. Se guardan porque abrir un cofre los lee y los
    cambia con la fila bloqueada, y un `CHECK` impide un saldo negativo. Solo `private.move_essence()`
    mueve el saldo, y siempre junto con su movimiento. El de Polvo Estelar es igual: la suma de
    `stardust_ledger`, y solo lo mueve `private.move_stardust()`. *Pura*: sumar y contar en cada apertura.
13. **`student_id` en `student_chests` con `source_session_id`**. Como en la 10: una llave foránea compuesta
    obliga a que coincidan. `result_is_duplicate` y `result_essence` no son excepción: son hechos de ese
    momento, y cambiar la tabla de esencia no reescribe lo ya dado.
14. **`student_id` en `shop_purchases` y `stardust_ledger`**. El cofre, el canje o la compra ya dicen de
    quién es, pero no todas las filas tienen uno (una compra de esencia, un regalo de prueba). Como en la 10
    y la 13, llaves foráneas compuestas obligan a que coincidan.

`study_answers.prior_status` no es una excepción: es un hecho de ese momento (cómo estaba la tarjeta
al responderla), y `card_progress` lo pisa enseguida.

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
  asignaciones. Al volver conserva repeticiones, fallos e intervalo; si su fecha ya pasó, toca
  repasarla.
- **Retirar contenido**: `archived_at` en una tarjeta o un mazo (con todo lo que contiene) lo
  oculta a todos. Una tarjeta ya estudiada no se puede borrar, para no perder historial.
- **Alguien faltó a clase**: se le excluye solo la tarjeta nueva. Los demás la reciben y él
  conserva el resto del mazo. Cuando se ponga al día, se borra la exclusión; si ya la había
  repasado, sigue donde iba.

- **Los mazos de su grupo se suman** a los suyos: ver «Grupos».

### Grupos

Un grupo es una cohorte del taller (`GRUPO090127`). Reúne a sus alumnos, les da mazos y decide qué temas de video ven.
Cada alumno está en **uno a la vez**, o en ninguno: `students.group_id`.

**La unión de mazos está en `private.effective_cards()`**, el único lugar que decide qué tarjetas ve alguien: la cola, el
envío de respuestas y RLS le preguntan a ella. Para cada tarjeta gana lo primero que exista:

| Orden | Regla | Resultado |
|---|---|---|
| 1 | Suya para esa tarjeta (`card_assignments`) | Incluida o excluida |
| 2 | Suya para el mazo más cercano (`deck_assignments`) | Incluida o excluida |
| 3 | Un mazo de su grupo que la contenga (`group_decks`), si el grupo no está archivado | Incluida |
| 4 | Ninguna | No se ve |

- Así se da refuerzo a una sola persona, y también se le quita algo que el resto del grupo sí recibe. Una tarjeta que llega
  por los dos lados sale una vez.
- Dar un mazo al grupo da también sus sub-mazos y lo que se agregue después. **No se copia nada por alumno**: no hay filas
  que limpiar al moverlo.
- **Nada del grupo toca el historial.** `card_progress`, las sesiones, los puntos, los premios, los logros, el Bestiario y el Polvo
  Estelar cuelgan del alumno, nunca del grupo. Al cambiar de grupo, quitar un mazo o archivar, la tarjeta deja de salir y su
  repaso se queda donde iba; si vuelve, sigue desde ahí. Borrar un grupo solo vacía `group_id`.

**Archivar** (`is_archived`) termina el grupo sin deshacerlo:

| Con el grupo archivado | |
|---|---|
| Sus mazos | Dejan de llegar: ni nuevas ni repasos. Las asignaciones propias siguen |
| Historial de cada quien | Intacto |
| Sus temas de video | Se siguen viendo |
| Compañeros | Se siguen viendo entre ellos, con «Grupo finalizado». Nadie de otro grupo los ve |
| Alumnos nuevos | No acepta. Para seguir repasando, se les mueve a otro |

Al reactivarlo todo vuelve: cada tarjeta toca según la fecha que ya tenía.

- `code` va en mayúsculas y sin espacios (`^[A-Z0-9_-]{3,32}$`); `admin_save_group()` lo arregla antes de guardar.
- El panel repite la unión en `assignments.js`, y `assignments` comprueba que coinciden.

### Compañeros

`get_classmates()` es lo único que un alumno puede saber de otro. RLS sigue igual de cerrada: nadie lee la fila, las criaturas ni
los puntos de alguien más.

- **Devuelve** `group` (`code`, `name`, `is_archived`, o `null`) y `members`. De cada quien: `display_name`, `is_self`, `avatar_path`, `rank_name`,
  `theme_key` (qué emblema dibujar), `level` y `equipped_pet` (`species_key`, `species_name`, `stage`, `stage_name`, `rarity`,
  `description`, o `null`).
- **Nunca**: puntos, estrellas, Perfects, rachas, esencia, Polvo Estelar, cofres, experiencia, usuario, nombre completo ni correo.
  `groups_classmates` revisa la lista de llaves.
- **La foto** es la vigente, o `null`. Quién puede leer el archivo está en «Fotos».
- **`avatar_path` lleva dentro el `id` de su dueño** (`<id>/<uuid>.webp`), y el enlace firmado también. Es el único identificador que sale,
  y hace falta para pedir el enlace. Con él no se abre nada: ninguna función del alumno acepta un id, RLS no deja leer ni escribir filas
  ajenas, y no es el usuario ni el correo con que se entra. Sí es estable: reconocería a la misma persona aunque cambie de nombre. Los
  demás campos siguen sin identificar a nadie.
- **No es una tabla de posiciones**: el orden es alfabético en español (`es-x-icu`) y lo pone el servidor.
- **Quién sale** (`private.visible_classmates()`, la misma regla para la lista y para las fotos): los activos de su mismo grupo. `hide_from_classmates` quita a alguien de lo que ven los demás, pero esa cuenta sí
  ve al grupo y a sí misma: sirve para la de prueba. Sin grupo, la lista va vacía. Una cuenta dada de baja, o la del profesor,
  recibe `null`.
- **Nombre corto**: `private.short_name()` toma la primera palabra y la inicial de la última: «Sofía Martínez» es «Sofía M.». Con dos
  apellidos sale la del segundo («Sofía Martínez López», «Sofía L.»), porque el nombre es un solo texto y no se sabe dónde
  acaba. El profesor puede escribir otro en `display_name_short`; vacío, vuelve al automático. `groups.js` repite la regla para
  la vista previa del panel.
- El rango y el nivel sí dejan estimar entre qué puntos está alguien: es lo que se pidió enseñar.

### Formatos de respuesta

`cards.answer_mode` dice cómo se contesta. Lo que se registra (`used_answer_mode`) sigue teniendo tres
valores, así que puntos, repaso, Perfect y logros (`pentasello` incluido) tratan a los nuevos como a los demás.

| `answer_mode` | El alumno | Se registra como | La respuesta correcta está en |
|---|---|---|---|
| `multiple_choice`, dinámica | Elige una de 4 | `multiple_choice` | El cálculo, o `answer_value` |
| `multiple_choice`, estática | Elige una de 2 a 4 | `multiple_choice` | `answer_value`; las equivocadas, en `card_distractors` |
| `comparison` | Elige `<`, `=` o `>` | `multiple_choice` | Ninguna columna: se calcula con los dos lados del anverso |
| `fraction` | Llena numerador y denominador | `input` (admite «casi») | El anverso, o `answer_value` |

- **Por qué dos valores nuevos en el enum y no tablas**: son formas de contestar la misma tarjeta. Mazo, variables,
  repaso y asignación no cambian. Un `CHECK` impide guardar el signo de una comparación.
- **Opción múltiple estática**: antes la base la aceptaba, pero hacían falta exactamente 4 opciones y se
  escribían separadas por comas. No hizo falta ninguna columna. Las opciones se barajan, salvo si todas son signos: esas
  salen siempre como `<`, `=`, `>`.
- **Reverso**: en una estática de estos tres formatos es opcional, y sirve de explicación.
- **Notación**: `$2 1/3$` y `$-2 1/3$` (el signo es de toda la mixta: −7/3), `mixed({{w}}, {{n}}, {{d}})` con variables y `$5 _ 1$`
  para el hueco. `mixed` queda reservado como nombre de variable.

**El servidor comprueba el veredicto** (disparador `study_answers_verify`): con la firma de la instancia y lo que
contestó el alumno, `private.expected_outcome()` rehace la cuenta. Si el navegador dijo otra cosa, o la firma trae
números que la tarjeta no puede sortear, la respuesta se rechaza y no da puntos. Alcanza cuando cada lado es un número
(entero, decimal, fracción o mixta, con variables o sin ellas). Si hay una operación, `{{= …}}` o una variable
calculada, la base no la resuelve y manda el navegador, como en el resto de las tarjetas.

### Repetición espaciada

Las reglas de Anki (planificador v3, SM-2), en `private.schedule()` y `private.study_queue()`. Las
repite `assets/js/srs.js` para los botones y el orden en pantalla; `parity` comprueba que coincidan.

**Ninguna tarjeta caduca.** `due_on` dice desde cuándo toca, nunca hasta cuándo: no hay límite de
atraso ni estado «vencida». Lo único que vence en la app son los paquetes de clases.

| Está en… | Otra vez | Difícil | Bien | Fácil |
|---|---|---|---|---|
| Aprendizaje (nueva), pasos `1m 10m` | Primer paso (1 min) | Promedio de los dos primeros (5.5 min); en los demás, repite el paso | Siguiente paso; en el último, 1 día | 4 días |
| Repaso | A reaprender, facilidad −0.20 | Intervalo × 1.2, facilidad −0.15 | (Intervalo + atraso ÷ 2) × facilidad | (Intervalo + atraso) × facilidad × 1.3, facilidad +0.15 |
| Reaprendizaje, paso `10m` | Primer paso | Repite el paso | Vuelve a repaso con 1 día | Vuelve a repaso con 2 días |

- **El atraso cuenta a favor**: si la recordó después de más tiempo, su siguiente intervalo crece más.
- En repaso, cada botón da al menos un día más que el anterior, y siempre más que el intervalo que
  tenía. El máximo son 365 días y la facilidad no baja de 1.3.
- **Un solo paso** (`10m`): «Difícil» espera una vez y media ese paso.
- Un paso que cruza la medianoche toca desde que empieza ese día.
- **Las evaluables se califican solas**: fallo → «Otra vez», acierto tras «casi» → «Difícil»,
  acierto → «Bien». El navegador solo puede elegir botón en la autoevaluación.
- **Orden**: pasos cuya hora ya llegó, repasos (primero los más atrasados) y nuevas. Si no queda otra
  cosa, los pasos a los que les faltan 20 minutos o menos se adelantan: nadie espera un reloj.
- **Lo que no se copió de Anki**: la variación al azar de los intervalos, porque el botón diría una
  cosa y pasaría otra.

Los ajustes están en `app_settings` y el profesor los cambia en Ajustes. Valen desde la siguiente
respuesta, sin mover fechas ya puestas.

### Tope diario y «Seguir estudiando»

El tope es `students.daily_card_limit` o, si está vacío, el general de `app_settings` (10).
Cambiar el general alcanza a todos los que no tengan uno propio. Admite de 1 a 100.

`get_study_queue()` devuelve todas las pendientes de hoy con su `session_kind`:

| | `daily` | `extended` |
|---|---|---|
| Qué tarjetas | Las primeras, hasta completar el tope | El resto de las pendientes |
| Cuándo | Siempre primero | Solo si ya no queda nada de la diaria |
| Puntos | Sí | Sí |
| Perfect | Sí | **No**: quien falló en la diaria no tiene segunda oportunidad |
| Dejarla a medias | Queda pendiente | No penaliza; los puntos ya son suyos |

- **Quién decide el tipo es el servidor**, no el navegador.
- **Qué gasta el tope**: una tarjeta *empezada*, no cada respuesta. Conserva su lugar en la diaria
  hasta que deja de tocar ese día, aunque le falten varios pasos.
- **Terminar la diaria hace activo el día**, aunque queden tarjetas para la extendida.
- **Sin farmeo**: una tarjeta da puntos una vez al día. Los demás pasos de aprendizaje la afianzan
  y dan 0 (`is_step`).
- «Pendientes» incluye las nuevas, igual que en la app: si no, quien reciba 30 tarjetas nuevas no
  podría seguir después de 10.
- El tope se cuenta por día de Ciudad de México y empieza de cero a medianoche.

### Sesiones y puntos

`study_answers` guarda cada intento, incluidos los «casi». De ahí sale todo: primer intento,
casi corregido, fallo corregido y autoevaluación (vista `session_results`). `completed_at`
vacío significa que la dejó pendiente. Las reglas son las de `srs.js` y `gamification.js`, más el
tope diario, que solo existe aquí.

### Puntajes

Están en `point_rules`. Cambiarlos afecta a las respuestas siguientes, no a lo ya ganado.

| Logro | Antes | Ahora |
|---|---|---|
| Acierto a la primera | 10 | **3** |
| «Casi» corregido | 8 | **2** |
| Error corregido | 4 | **1** |
| Autoevaluación | 2 | **1** |

**Por qué**: en clase cada buena a la primera vale 1 punto. Con 10, una tarjeta del celular valía
como diez ejercicios en el taller; con 3, la clase vuelve a pesar.

**Cuánto se tarda en llegar a Archimago/a** (3500 puntos), con todo a la primera:

| Por semana | Antes | Ahora |
|---|---|---|
| **40 tarjetas + 30 puntos de clase** (2 días de taller con 15 buenas) | 1.9 meses | **5.4 meses** |
| 50 tarjetas + 30 puntos de clase | 1.5 | 4.5 |
| 20 tarjetas (2 días de app con tope 10) + 30 puntos de clase | 3.5 | 8.9 |
| 20 tarjetas, sin puntos de clase | 4.0 | 13.4 |

La estimación de 5.4 meses supone la primera fila. Dos condiciones para que se cumpla:

- **Los puntos de clase hay que registrarlos** con `grant_reward()`; no llegan solos.
- **Hacen falta unas 160 tarjetas distintas** en ese tiempo: al espaciarse, cada una da puntos solo
  unos 6 días en 5 meses.

### Estrellas, Perfects y su origen

| Origen | Dónde | Tope |
|---|---|---|
| App: puntos | `study_answers.points_awarded` | Un acierto por tarjeta y día |
| App: Perfect | `perfect_awards` | 1 por día, por llave primaria |
| App: estrella | `weekly_star_awards` | 2 por semana: los hitos `habit` y `constancy`, una vez cada uno |
| Clase | `manual_rewards` · `class` | Sin tope; siempre positivo |
| Corrección | `manual_rewards` · `adjustment` | Puede restar, sin dejar el total en negativo |

Los premios manuales no se editan ni se borran: un error se corrige con otro movimiento.
`reward_history` los muestra con su origen y `student_totals` los suma; de los Perfects da además
`app_perfects` y `manual_perfects`. Al atajo semanal solo llegan los de la app: el cálculo lee
`perfect_awards`, donde los de clase no están. La nota va en su propia tabla
porque RLS protege filas, no columnas: el alumno ve el premio, **no la nota**.

### Tarjetita física y canjes

`student_totals.stars` es todo lo ganado y nunca baja al canjear. La vista `star_cards` dice lo
que hay en la tarjetita:

**en la tarjetita = ganadas − por entregar − canjeadas**

Canjeadas son las dos clases juntas: las que anota el profesor (`prize_redemptions`) y los bloques de 10 que el
alumno canjea en la Tienda (`star_redemptions`). Así la misma estrella no se paga dos veces.

- **Estrellas de la app**: nacen *por entregar*. En clase, el profesor las marca como entregadas
  (`delivered_at`); se puede deshacer.
- **Estrellas de clase**: se pegan en el momento, así que cuentan de inmediato.
- **Canje**: `redeem_prize()` descuenta 10 (o las que se indiquen) y anota el premio. No deja
  canjear más de las que hay, ni dos veces por doble clic. Un canje mal capturado se borra y las
  estrellas vuelven.
- **Al empezar**: las estrellas que cada alumno ya tenga en papel se cargan una vez con
  `grant_reward()` y la nota «saldo inicial».
- **Puede dar negativo, y se ve 0**: en la Tienda se canjean también las estrellas por entregar, que aún no están en
  el papel, y una corrección puede dejar menos ganadas que canjeadas. Las páginas lo recortan a 0; en la base no
  se borra ni se ajusta nada, y vuelve a subir solo al entregar o ganar.

### Tienda y Polvo Estelar

Cada 10 estrellas forman un bloque que el alumno cambia, en `shop.html`, por **100 de Polvo Estelar** o por un
**premio real en clase**. El Polvo compra cofres y esencia. **No cambia puntajes, el tope semanal de estrellas, el repaso,
las probabilidades ni lo que pide cada evolución.**

**Las cuentas** están en un solo lugar, `private.star_blocks()`:

| Dato | Cómo sale |
|---|---|
| `earned_stars` | `student_totals.stars`: **la misma cifra que «Estrellas totales»** del inicio (app, clase y ajustes) |
| `redeemed_stars` | Suma de `star_redemptions.stars_spent` |
| `prize_stars` | Suma de `prize_redemptions.stars_spent`: lo ya canjeado con el profesor, antes o después de la Tienda |
| `available_stars` | `greatest(earned − redeemed − prize, 0)` |
| `ready_blocks`, `stars_in_current_block` | Cociente y residuo entre `star_block_size` (10) |

- **Lo ganado nunca baja.** «Estrellas totales», «Arca llena» y «Seis lunas» no miran los canjes: canjear no los quita ni los
  atrasa. Si un ajuste deja menos ganadas que canjeadas, lo disponible se ve en 0 **sin borrar historial ni
  Polvo**, y vuelve a contar cuando las ganadas superen a las canjeadas.
- **Las que están por entregar también cuentan** para juntar un bloque: ya se ganaron.
- **`block_number`** es la cuenta de tarjetas canjeadas en la app («Tarjeta #3»), no de las que llevó en papel antes.
- **Los dos canjes quedan pendientes en clase** (`status = 'pending'`): entregar el premio, o tachar la tarjeta de papel que ya
  se convirtió. El Polvo se da al momento, sin esperar. El profesor cierra con `admin_settle_star_redemption()` y una
  nota opcional **que el alumno ve**. No hay deshacer.
- **«Cosecha de estrellas»** sigue saliendo solo con `redeem_prize()`: un premio pedido en la Tienda no lo desbloquea.
- `star_block_size` tiene un `CHECK` en 10, como la tarjeta de papel. `stardust_per_star` (10) sí se puede cambiar, y
  lo ya canjeado conserva lo que dio.

| Artículo | Da | Precio |
|---|---|---|
| Cofre de Pergamino, de Cuarzo, Astral y Mítico | Un cofre sin abrir (`source = 'shop'`) | 25, 40, 60 y 100 |
| 5, 30 y 150 de Esencia | Esencia, con su renglón `shop_purchase` | 5, 25 y 100 |

- **Un cofre comprado es un cofre normal**: mismas probabilidades y mismo seguro, y se abre con `open_chest()`. No cuenta
  como el de la sesión ni como el de «Seguir estudiando». La Tienda lo abre en cuanto se compra; si se corta la
  conexión antes, queda sin abrir y avisa en el inicio y en el Bestiario.
- **Sin cobros dobles.** `redeem_star_block(p_choice, p_block_number)` recibe la tarjeta que se veía, así que un doble toque
  devuelve el mismo canje y no toma el siguiente bloque. `buy_shop_item(p_item_key, p_purchase_id)` devuelve la misma
  compra si el `id` se repite. Las dos bloquean al alumno y su saldo antes de contar.
- **El saldo no puede quedar en negativo**: lo comprueba la función y lo impide un `CHECK`.
- **Cambiar el catálogo**: precios, textos e `is_active` son datos (con la llave de servicio; el panel solo los lee). Lo
  comprado conserva el precio que tuvo.

### Paquete de 8 clases

`class_packs` es cada paquete comprado y `class_stamps`, sus sellos. Sin precios ni cobros: el
paquete siempre cuesta lo mismo y guardarlo no ayuda a identificarlo.

- **Casillas del 1 al 8**, sin repetir: la casilla es parte de la llave primaria.
- **Estado**, calculado en `class_pack_status`: `agotada` con 8 sellos; si no, `vencida` cuando ya
  pasó `expires_on`; si no, `activa`. El último día todavía vale.
- **Fechas de los sellos**: dentro de la vigencia y nunca futuras. Se puede capturar tarde una
  clase de cuando el paquete valía. Para aceptar una posterior, se amplía el vencimiento.
- **Fecha y nota son opcionales.** Sin indicar fecha se usa hoy; se puede dejar vacía al pasar
  sellos de una tarjeta de papel. **El alumno ve la nota**, a diferencia de las de los premios.
- **Varios paquetes**: cada compra es una fila nueva y las anteriores quedan de historial. Se
  permite comprar el siguiente antes de terminar el actual.

#### Vigencia

- **Por defecto, 6 semanas**: sin indicar `expires_on`, es `starts_on + 42 días`; sin indicar
  `starts_on`, es hoy en México. El último día cuenta.
- La duración está en `app_settings.class_pack_days` y el profesor la puede cambiar. Los paquetes
  ya creados conservan su fecha.
- **Excepciones**: el profesor edita `expires_on` de un paquete. No se puede dejar fuera un sello.

#### Cancelar una clase

`extend_active_packs(id, días, motivo)` recorre de una vez el vencimiento de todos los paquetes
`activa`. Los `agotada` y `vencida` no cambian. Devuelve a cuántos alcanzó.

- Solo suma: de 1 a 90 días. El motivo es opcional.
- El `id` lo genera el panel: un doble clic o un reintento no suma dos veces.
- **Se guarda** el recorrido y a qué paquetes alcanzó, porque quién estaba activo ese día no se
  puede reconstruir después.
- **Hay que hacerlo antes o el mismo día**: un paquete que venció entretanto ya no está activo.
- También alcanza a los comprados por adelantado, que cuentan como activos.
- No hay deshacer: un número equivocado se corrige paquete por paquete, así que el panel debe
  pedir confirmación.

### Consultas para «Mis tarjetas»

La tarjetita de estrellas. `on_card` son las disponibles para canjear:

```sql
select earned, pending_delivery, spent, on_card, on_card >= 10 as can_redeem
from public.star_cards
where student_id = auth.uid();
```

Los paquetes con sus 8 casillas, primero el que está en uso:

```sql
select p.pack_id, p.starts_on, p.expires_on, p.status, p.remaining,
       n.slot, s.slot is not null as stamped, s.attended_on, s.note
from public.class_pack_status p
cross join generate_series(1, 8) as n (slot)
left join public.class_stamps s on s.pack_id = p.pack_id and s.slot = n.slot
where p.student_id = auth.uid()
order by p.status = 'activa' desc, p.starts_on desc, p.pack_id, n.slot;
```

Desde el navegador bastan tres lecturas, porque RLS ya filtra: `star_cards`,
`class_pack_status` y `class_stamps`; las casillas vacías las pinta la interfaz.

Para el profesor, a quién le debe estrellas y quién necesita paquete nuevo:

```sql
select st.display_name, sc.on_card, sc.pending_delivery,
       (select count(*) from public.class_pack_status p
        where p.student_id = st.id and p.status = 'activa') as active_packs
from public.students st
join public.star_cards sc on sc.student_id = st.id
where st.deactivated_at is null
order by st.display_name;
```

### Rangos

El rango actual se calcula desde los puntos (`student_ranks`). Agregar, renombrar, mover
umbrales o cambiar colores es editar filas. **Un emblema nuevo sí necesita código**: los dibujos
están en `ranks-theme.js`, y `theme_key` dice cuál usar. Debe existir siempre un rango en 0.
Con género «no especificado» se usa el nombre masculino (el de hoy), salvo que se agregue un
tercer nombre, por ejemplo «Aprendiz del Cero», como fila `unspecified`.

**El nivel (1 a 100) no se guarda**, a propósito: depende por completo de `student_ranks.points` y de
`max(ranks.min_points)`, y no decide nada (ni puntos, ni premios, ni logros, ni cofres). Lo calcula `assets/js/levels.js`
en el inicio y en el panel. Mover o agregar un último rango reacomoda los niveles de todos: el 100 es siempre ese umbral,
así que subirlo puede bajar de nivel a un alumno sin quitarle ningún punto.

`private.level_for()` repite la fórmula en SQL solo para «Compañeros»: ahí el servidor manda el nivel para no mandar los
puntos. Si cambia `levels.js`, cambian los dos; `groups_classmates` los compara en todos los umbrales.

### Logros

32 insignias. **Son prestigio y nada más**: no dan puntos ni estrellas y no cambian la repetición
espaciada. Los desbloquea el servidor, una sola vez, y **no se retiran**: borrar un canje o un sello
mal capturado devuelve la estrella o la casilla, pero la insignia se queda.

«Primer intento» significa sin fallo ni «casi» anterior de esa tarjeta ese día. Todos los días y
semanas (de lunes a domingo) son de Ciudad de México.

| Logro | Categoría · rareza | Regla exacta |
|---|---|---|
| `pentasello` | Racha · raro | 5 aciertos al primer intento en una misma sesión, con teclado u opción múltiple. Cualquier fallo o «casi» reinicia la cuenta, también un «Otra vez». Un segundo paso, una corrección o una autoevaluación acertada ni suman ni reinician |
| `folio_intacto` | Racha · raro | Diaria terminada sin fallos con al menos 10 tarjetas distintas acertadas; si el tope del alumno es de 5 a 9, con las de su tope. Con un tope menor a 5 no se puede. Vale el tope de hoy. Como en el Perfect, un fallo en una diaria anterior del mismo día también cuenta |
| `tinta_dorada` | Racha · épico | 5 filas en `perfect_awards`. Los Perfects de clase no están ahí |
| `ciclo_inquebrantable` | Constancia · épico | 5 `study_days` de lunes a viernes en una semana y las 2 estrellas de esa semana |
| `llama_perenne` | Constancia · legendario | 3 semanas seguidas con al menos una estrella de la app |
| `mas_alla_del_margen` | Constancia · común | Una sesión extendida terminada (se vació la cola extra) |
| `mente_del_alba` | Constancia · común | Una diaria con `completed_at` antes de las 11:00, hora de México (de 00:00 a 10:59) |
| `fenix_del_abaco` | Superación · raro | Sesión terminada con al menos un fallo, y cada tarjeta fallada acertada después en esa misma sesión |
| `nudo_desatado` | Superación · épico | Un acierto de una tarjeta con 2 o más fallos en días anteriores. Se cuentan en `study_answers`, no en `lapses` (que solo cuenta los olvidos en repaso) |
| `retorno_al_grimorio` | Superación · común | Sesión terminada tras 7 días completos sin `study_days` (el día activo anterior está 8 o más días antes). Quien nunca había tenido un día activo no «vuelve» |
| `runa_grabada` | Maestría · raro | Una tarjeta con `interval_days` de 21 o más |
| `memoria_ancestral` | Maestría · legendario | Acierto de una tarjeta que estaba en repaso, vista por última vez hace 30 días o más y sin fallos ese día. «En repaso» es `prior_status = 'review'`; en respuestas anteriores a esa columna, que lo último calificado fuera un acierto |
| `pluma_del_maestro` | Taller · común | Un `manual_rewards` con `kind = 'perfects'` y `origin = 'class'`. Un ajuste no cuenta |
| `cosecha_de_estrellas` | Taller · común | Una fila en `prize_redemptions` |
| `octavo_sello` | Taller · raro | Un paquete en estado `agotada` (8 sellos) |
| `trono_del_cero_al_infinito` | Rango · legendario | Puntos acumulados en el umbral más alto de `ranks`, y que hoy se sigan alcanzando: un premio mal capturado y corregido no lo regala después |
| `alquimista_mixto` | Secreto · raro | Aciertos de tarjetas de 3 mazos distintos en una misma semana. Cuenta el mazo que tiene la tarjeta (`cards.deck_id`), sea raíz o sub-mazo |
| `folio_tras_folio` | Constancia · común | 20 `study_days`, seguidos o no |
| `seis_lunas` | Constancia · épico | Como `llama_perenne`, con 6 semanas |
| `centuria_arcana` | Constancia · legendario | 80 `study_days` |
| `pluma_de_obsidiana` | Racha · épico | 10 filas en `perfect_awards` |
| `sello_de_bronce` | Maestría · raro | 50 tarjetas en repaso (`status = 'review'`) a la vez. Las que se están reaprendiendo no cuentan |
| `archivo_viviente` | Maestría · épico | 15 tarjetas en repaso con `interval_days` de 45 o más a la vez |
| `doble_sello` | Taller · raro | 2 paquetes en estado `agotada` |
| `arca_llena` | Taller · raro | 30 estrellas ganadas entre la app y la clase. Canjearlas no resta; las correcciones no suman ni restan |
| `primer_pacto` | Bestiario · común | Un cofre abierto |
| `bestiario_en_marcha`, `guardian_del_bestiario`, `cronista_del_taller` | Bestiario · común, raro y legendario | 5, 10 y 13 especies distintas |
| `metamorfosis`, `ascenso_mitico` | Bestiario · raro y legendario | Una criatura evolucionada a la etapa 2, y a la 3 |
| `vinculo_mitico` | Bestiario · legendario | Una especie de rareza mítica |

- **Cómo se evalúa**: `private.evaluate_achievements(alumno)` bloquea su fila, lee todo el historial y
  añade lo que ya se cumpla (`on conflict do nothing`). `unlocked_at` es cuándo se cumplió, no cuándo
  se evaluó. Se llama desde `complete_session()`, que devuelve los nuevos en `new_achievements`, y con
  disparadores al otorgar un premio, registrar un canje o sellar una casilla. `open_chest()` y
  `evolve_pet()` también la llaman y devuelven los nuevos.
- **Una diaria que `submit_answer()` cierra sola** (al empezar la extendida) se evalúa en el
  siguiente `complete_session()`.
- **Retroactivo**: la migración evalúa a todos los alumnos al terminar, sin celebración en pantalla.
  Sobre lo anterior, `runa_grabada` solo ve el intervalo actual y `folio_intacto` usa el tope de hoy.
  Los sellos no guardan cuándo se pusieron: la fecha de `octavo_sello` y `doble_sello` es la de la última
  clase. `sello_de_bronce` y `archivo_viviente` llevan la de la última respuesta.
- **Secretos**: el álbum (`achievement_album`) devuelve un secreto sin desbloquear sin llave, nombre,
  condición, rareza ni icono, y la tabla `achievements` ni siquiera muestra la fila. El código de la
  página sí es público: el dibujo de su emblema está en `achievement-emblems.js`, sin su nombre ni su
  condición.
- **Cambiar el catálogo**: título, descripción, rareza, orden y `is_active` son datos. Un logro nuevo
  sí necesita código: su regla en `private.achievement_evidence()` o
  `private.bestiary_evidence()`, y su emblema.

### Bestiario y cofres

**No da puntos ni estrellas y no cambia el repaso**, y una criatura no se enferma, no decae ni se pierde:
faltar no cuesta nada. Todo lo decide el servidor; el navegador solo pide.

**Ganar un cofre** (`private.award_chest()`, desde `finish_session()`):

| Sesión | Cofre | `source` |
|---|---|---|
| Diaria terminada | El de su rango de hoy: Pergamino (rangos 1 y 2), Cuarzo (3 y 4), Astral (5 y 6) o Mítico (7 en adelante) | `daily` |
| Diaria con Perfect | El del nivel siguiente. Con Mítico ya no hay otro: sigue siendo `daily` | `perfect_upgrade` |
| Extendida con 70 % o más de sus tarjetas acertadas sin fallarlas antes | Pergamino, uno al día | `extended` |

En la Tienda se compran más, del tipo que sea (`source = 'shop'`, ver «Tienda y Polvo Estelar»).

- Es uno **por sesión diaria terminada** (índice único por sesión): si el profesor asigna más tarjetas y
  ese día se cierra otra, da otro. Repetir `complete_session()` no.
- El 70 % se mide en tarjetas distintas. Acertar tras un «casi» cuenta; los segundos pasos, no.
- El rango se mira por su posición (`min_rank_position`), así que cambiar los puntos de un rango no rompe
  nada.

**Abrir** (`open_chest(id)`): bloquea al alumno, sortea la rareza con los pesos de `chest_rarity_odds` y
después una especie activa de esa rareza, todas con la misma probabilidad.

| Cofre | Común | Rara | Épica | Mítica |
|---|---|---|---|---|
| Pergamino | 70 % | 24 % | 5 % | 1 % |
| Cuarzo | 45 % | 38 % | 14 % | 3 % |
| Astral | 20 % | 40 % | 32 % | 8 % |
| Mítico | 0 % | 30 % | 50 % | 20 % |

- **Seguro**: tras 9 cofres sin épica ni mítica, el siguiente trae al menos una épica; tras 34 sin mítica, el
  siguiente la trae. Los topes (10 y 35) están en `app_settings`. Si tocan los dos, gana el de la mítica.
  `triggered_pity_rarity` solo se anota cuando el seguro cambió el resultado.
- **Repetida**: 10, 20, 40 u 80 de esencia según su rareza (`pet_rarities.duplicate_essence`).
- La primera criatura queda equipada sola. Abrir dos veces el mismo cofre devuelve lo mismo y no da nada más.

**Crecer**: cada punto nuevo de la app o de clase es 1 XP para el familiar equipado (disparadores en
`study_answers` y `manual_rewards`; las correcciones no cuentan). `invest_essence()` cambia esencia por XP,
1 a 1, sin pasar de lo que pide la etapa 3; la pantalla ofrece hasta la siguiente etapa. La etapa 2 pide 150 XP en total y la 3, 700
(`app_settings`). `evolve_pet()` la sube cuando el alumno quiere. En la etapa 3 ya no recibe nada.

- **Retroactivo**: la migración desbloquea los logros nuevos que ya se cumplían, sin celebrarlos. No regala
  cofres por sesiones anteriores.
- **Lo que falta por descubrir no se revela**: de esas especies `get_bestiary()` manda solo la llave y la rareza. La página
  enseña la silueta de la etapa 1 en un pedestal liso; el hábitat se ve al obtenerla.
- **`evolve_pet()` no pide que esté equipada**: la ficha de cualquier criatura que ya llegó a su meta ofrece «Evolucionar».
- **La barra de experiencia es el total acumulado sobre la meta** (`xp` entre `stage2_xp` o `stage3_xp`): 390 de 700 es 55 %, no
  el avance desde 150. La cifra, el porcentaje y «Faltan 310 XP» salen de `experience()`, en `bestiary.js`.
- **Cambiar el catálogo**: nombres, textos, pesos, esencia e `is_active` son datos (con la llave de
  servicio; el panel solo los lee). Una especie nueva necesita sus dibujos en `assets/pets/`, su
  hábitat en `assets/habitats/` y su sombra en `bestiary.js`.

### Herramientas de prueba

«Pruebas / Vista previa», en el detalle de un alumno, sirve para ver la app con cualquier bestiario o rango sin esperar
semanas. **Cambia los datos de verdad**: es para una cuenta de prueba. Solo las usa el profesor
(`private.sandbox_student()` lo comprueba y bloquea al alumno).

| Función | Qué hace |
|---|---|
| `admin_grant_pets(p_student_id, p_stage, p_grant_chests, p_essence_bonus, p_evaluate_achievements)` | Deja las 15 especies al menos en esa etapa, con la experiencia que pide. No baja ninguna, y si no tiene familiar equipa el Dragón del Infinito. Opcionales: un cofre sin abrir de cada tipo, de 1 a 10 000 de esencia, y evaluar logros |
| `admin_set_student_rank(p_student_id, p_rank_id)` | Deja sus puntos justo en el mínimo de ese rango, con un ajuste. Devuelve el rango anterior, el nuevo y la diferencia |
| `admin_grant_stardust(p_student_id, p_amount)` | De 1 a 10 000 de Polvo Estelar, sin gastar estrellas. Devuelve el saldo |
| `admin_reset_student_bestiary(p_student_id)` | Borra sus criaturas, cofres, esencia, familiar y seguros. No toca puntos, sesiones, repaso, logros, canjes ni **Polvo Estelar**. No se puede deshacer |

- **`p_stage` null** no toca las criaturas: así se dan solo cofres o solo esencia.
- **El rango es `ranks.id`**, no `theme_key`: dos rangos pueden compartir dibujo.
- Lo regalado queda marcado con `admin_grant` en `student_chests.source`, `essence_ledger.reason` y `stardust_ledger.reason`. Esos cofres no cuentan como
  el de la sesión ni como el de «Seguir estudiando».
- **Un ajuste normal sí evalúa logros** (lo hace el disparador de `manual_rewards`). El de `admin_set_student_rank()` no: lo apaga
  con `mates.sandbox` mientras inserta. Tampoco alimenta al familiar.
- **Los logros quedan para después, no se evitan.** La siguiente vez que se evalúen (al terminar una sesión, con un premio, un
  canje o un sello) se desbloquean los que cumpla: los del bestiario completo, o «Trono del cero al infinito» si sigue en el rango
  más alto. Un logro no se retira.
- Subir de rango se celebra en su inicio, como cualquier subida; bajarlo y volverlo a subir no lo repite.
- Dar cofres, esencia o Polvo Estelar dos veces da dos veces. Las criaturas y el rango, repetidos, no cambian nada.

### Clases en video

Temas con videos de YouTube, en `lessons.html`. **No dan puntos, estrellas, logros ni cofres**, y no se guarda quién vio qué.

- **Se guarda solo el identificador** de 11 caracteres, con un `CHECK`. Nunca una dirección ni HTML: `youtube.js` lee el
  enlace que pega el profesor y arma las tres direcciones que se usan (miniatura, reproductor y YouTube).
- **Todo nace oculto** (`is_enabled = false`). Un alumno lee un video solo si están habilitados el video **y** su tema: lo
  decide RLS, así que lo oculto no llega al navegador.
- **Quién ve un tema** (`audience`): `all`, todos, también quien no tiene grupo; `groups`, solo los grupos que lo tengan en
  `group_lesson_topics` con `is_enabled`. Asignado pero sin habilitar deja listo un tema que un grupo avanzado ya ve y otro
  todavía no. Un tema nuevo nace en `groups`; los que ya existían quedaron en `all`.
- **En el panel, un tema tiene tres estados por grupo**: sin asignar (no hay fila), oculto (`is_enabled = false`) y habilitado
  (`is_enabled = true`). Con el tema apagado en `lesson_topics`, lo habilitado queda «En espera» y se dice.
- La regla está una sola vez, en `private.my_topic_ids()`, y la usan las políticas de temas y de videos. `is_enabled` del
  tema manda sobre todo: apagado, no lo ve nadie.
- **Orden**: `sort_order`, y `created_at` si empatan. `reorder_lesson_topics()` y `reorder_lesson_videos()` lo guardan
  completo en una sola operación. Corren con los permisos de quien llama: a un alumno RLS no le deja cambiar nada.
- **Borrar** un tema borra sus videos (`on delete cascade`): sin él no se verían en ningún lado, y no hay historial que
  perder. Borrar el mazo relacionado solo vacía `deck_id`.
- El mazo se nombra en `lessons.html` solo si el alumno también lo tiene asignado (RLS de `decks`).

### Celebraciones

Los puntos y premios de clase, los Perfects, las estrellas, la subida de rango, los cofres y los logros se
celebran **una vez**, se esté donde se esté y desde cualquier celular. Es solo aviso: no cambia puntos, estrellas,
repaso ni logros.

| Tipo (`celebration_kind`) | Qué entra | Marca de «ya visto» |
|---|---|---|
| `points_class` | `manual_rewards` de puntos con `origin = 'class'` | `manual_reward_celebrations` |
| `perfect` | `perfect_awards` (`app`) y premios de Perfects (`class`) | `perfect_award_celebrations` y `manual_reward_celebrations` |
| `star` | `weekly_star_awards` (`app`) y premios de estrellas (`class`) | `weekly_star_celebrations` y `manual_reward_celebrations` |
| `rank_up` | El rango actual, si supera a `celebrated_rank_id` | `students.celebrated_rank_id` |
| `chest` | `student_chests` sin abrir | Abrirlo: `opened_at` |
| `achievement` | `student_achievements` de logros activos | `achievement_celebrations` |

- **Una tabla de marcas por origen**, con la llave del premio. Una sola tabla con «tipo» e «id» no podría
  tener llave foránea. No es una columna en el premio porque `manual_rewards` es de solo agregar.
- **`get_pending_celebrations()`** devuelve una fila por tarjeta, en el orden en que se muestran. Junta los
  premios del mismo tipo y origen: `amount` es la suma, y `awarded_on` y `refs` traen la fecha y el
  identificador de cada uno. **La nota del profesor no sale**: la función no lee `manual_reward_notes`.
- **`acknowledge_celebrations(refs)`** marca exactamente lo que se mostró y es del alumno; lo demás lo
  ignora. Un premio dado con las tarjetas abiertas no está en la lista y sigue pendiente. Repetirla no
  cambia nada.
- **Un cofre no se da por visto: se abre**, tocándolo. `acknowledge_celebrations()` ignora los suyos, y sigue
  saliendo hasta que el alumno lo abra, aquí o en el Bestiario. Varios toques son una sola llamada a
  `open_chest()`.
- **Correcciones** (`adjustment`): no se celebran.
- **La subida de rango se anota al verla.** Antes la anotaba `complete_session()`, y quien cerraba la
  pestaña se la perdía. Ahora solo la anuncia. `celebrated_rank_id` nunca baja: perder un rango por una
  corrección y recuperarlo no lo repite. Si se subieron varios, se celebra el actual.
- **La subida de nivel no está aquí.** La base no guarda niveles, así que `level_up` la calcula la página (`levelUp()` en
  `levels.js`) y va después de las estrellas y antes del rango. No necesitó migración. Compara el nivel con y sin los
  puntos que se están celebrando: los de la sesión recién cerrada, en el estudio; los de `points_class` pendientes, en el
  inicio. Los que ya están en el total pero se celebran en otro momento (los de clase sin ver o los de una sesión de hoy sin
  terminar) se apartan, y así cada tramo sale una vez. Una corrección solo mueve el punto de partida. Por no guardarse:
  - si se cierra la pestaña antes de ver el diálogo del estudio, esa subida ya no sale en el inicio (el Perfect, la
    estrella, el rango, el cofre y los logros sí);
  - los puntos de una sesión que se dejó a medias y no se terminó ese día suben el nivel sin celebrarlo;
  - si una corrección baja el nivel, volver a subirlo se celebra otra vez.

  Si algún día importa, basta una columna `students.celebrated_level`, como `celebrated_rank_id`.
- **Retroactivo**: la migración da por visto todo lo ganado hasta ese momento y pone a cada alumno en su
  rango de hoy, para no inundar a quien ya usa la app.

### Fechas

El servidor trabaja en UTC, donde a las 18:00 de México ya es el día siguiente. Todo día pasa
por `America/Mexico_City` (`private.local_date()` y las columnas generadas), también el tope
diario y el vencimiento de los paquetes; nunca se usa
`current_date`. La hora la pone el servidor: cambiar el reloj del celular no sirve de nada.

### Doble clic y pestañas simultáneas

1. Cada función bloquea la fila del alumno: sus premios pasan de uno en uno.
2. Respuestas, premios manuales, canjes y compras llevan un `id` creado por el navegador: reenviarlos no
   duplica, tampoco si se cortó la conexión. Un canje de la Tienda lleva el número de su tarjeta.
3. Si lo anterior fallara, quedan las llaves únicas.

## 5. Acceso

### Usuario y contraseña sin correo

Supabase Auth pide un correo, así que se le da uno interno que nadie ve:
`ana.lopez` → `ana.lopez@alumnos.matesleveling.invalid`. La terminación `.invalid` está
reservada y nunca puede recibir mensajes. El formulario pide «Usuario» y arma el correo.

- **Normalización**, igual al dar de alta y al entrar: sin espacios alrededor, minúsculas, sin
  acentos y `ñ` → `n`. La base solo admite ese formato (3 a 20 letras o números, con `.`, `-` o
  `_` en medio), por eso basta un `UNIQUE`: «Ana» y «ana» no pueden coexistir. La regla y el
  dominio están en `functions/_shared/username.ts`.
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
| Ver el álbum de logros | Vista `achievement_album` | Oculta los secretos sin desbloquear |
| `get_pending_celebrations`, `acknowledge_celebrations` | RPC `SECURITY DEFINER` | Las marcas no se leen ni se escriben desde el navegador. El alumno sale de la sesión |
| `get_study_queue`, `submit_answer`, `complete_session`, `update_my_profile` | RPC `SECURITY DEFINER` | El alumno no puede escribir tablas. Ninguna acepta un id de alumno: lo toman de la sesión |
| `get_bestiary`, `open_chest`, `equip_pet`, `invest_essence`, `evolve_pet` | RPC `SECURITY DEFINER` | El sorteo y la esencia son del servidor. `get_bestiary()` no nombra las especies sin descubrir |
| `get_shop`, `redeem_star_block`, `buy_shop_item` | RPC `SECURITY DEFINER` | Las cuentas de estrellas, los precios y los saldos son del servidor. Ninguna acepta un id de alumno |
| `admin_settle_star_redemption`, `admin_grant_stardust` | RPC `SECURITY DEFINER` | Comprueban que llama el profesor. Nadie escribe directo en las tablas de la Tienda |
| `grant_reward`, `redeem_prize` | RPC `SECURITY DEFINER` | Comprueban que llama el profesor y bloquean al alumno |
| `admin_grant_pets`, `admin_set_student_rank`, `admin_reset_student_bestiary` | RPC `SECURITY DEFINER` | Igual. Nadie escribe directo en las tablas del Bestiario, tampoco el profesor |
| `get_classmates` | RPC `SECURITY DEFINER` | Lo único que se sabe de otro alumno. No acepta un id; el único que devuelve va dentro de la ruta de la foto |
| `admin_save_group`, `admin_archive_group`, `admin_set_student_group`, `admin_set_classmate_profile`, `admin_set_group_deck`, `admin_set_group_topic` | RPC `SECURITY DEFINER` | Comprueban que llama el profesor. Nadie escribe directo en las tablas de grupos |
| Temas y videos de clase | Consulta directa | RLS: el alumno lee lo habilitado para él; el profesor, todo |
| `reorder_lesson_topics`, `reorder_lesson_videos` | RPC normal | El orden completo o nada; decide RLS |
| `extend_active_packs` | RPC `SECURITY DEFINER` | Comprueba que llama el profesor y bloquea los paquetes |
| Marcar estrellas entregadas, borrar un canje | Consulta directa del profesor | RLS y permiso solo sobre esa columna |
| `save_card` | RPC normal | Guarda la tarjeta completa o nada; decide RLS |
| Mazos, asignaciones, rangos, puntajes, topes, vigencia, paquetes, sellos, género y nombre | Consulta directa del profesor | RLS solo se lo permite a él |
| Alta, cambio de usuario, contraseña, baja y borrado | **Servidor** | Usan la API de administración de Auth |

Las funciones que sí reciben un alumno están en el esquema `private`, que la API no publica y
que el navegador no tiene permiso de ejecutar.

### Operaciones del servidor

Las hace la Edge Function **`admin-students`**: está en Supabase y no en Vercel porque la llave
secreta ya está ahí y no hay que copiarla a otro servicio. Primero valida el token de quien
llama y que esté en `admins` (sin sesión, 401; otra cuenta, 403). La llave (`service_role`, o
*secret key* en los proyectos nuevos) **nunca** va al navegador ni a git.

- **Alta**: `createUser({ email, password, email_confirm: true })` y luego la fila en
  `students`. Si la segunda falla, borra el usuario recién creado.
- **Contraseña**: `updateUserById(id, { password })`. Cierra todas las sesiones del alumno; un
  token ya emitido sigue sirviendo hasta que caduca (1 hora por defecto).
- **Cambio de usuario**: primero el correo interno, después `username`; si falla, se revierte.
- **Baja**: llena `deactivated_at` y bloquea con `ban_duration`. Lo primero corta el acceso a
  los datos **al instante**, aunque la sesión siga viva. Reactivar es deshacer ambos.
- **Borrado definitivo**, por ejemplo si lo pide su familia: borrar sus fotos, su fila de
  `students` (arrastra todo su historial) y su usuario de Auth, en ese orden.

Se llama con `POST /functions/v1/admin-students`, la sesión del profesor en `Authorization` y
un cuerpo JSON:

| `action` | Campos | Responde |
|---|---|---|
| `create` | `username`, `password`, `display_name`; opcionales `gender`, `daily_card_limit` | 201 `{ student }` |
| `reset_password` | `id`, `password` | 200 `{ id }` |
| `change_username` | `id`, `username` | 200 `{ student }` |
| `deactivate`, `reactivate` | `id` | 200 `{ student }` |
| `delete` | `id` | 200 `{ deleted }` |

- Los errores llegan como `{ error, message }`, con un mensaje en español para mostrar.
- La contraseña va de 6 caracteres a 72 bytes.
- Solo actúa sobre alumnos: con el id de cualquier otra cuenta responde 404.
- `half_done` significa que quedó a medias; el mensaje dice cómo terminar, casi siempre
  repitiendo la acción.
- La llave secreta se usa para la API de Auth y para lo que la sesión del profesor no puede
  escribir en `students` (alta, `username`, `deactivated_at` y borrado). Las lecturas y las
  fotos van con su sesión, bajo RLS.
- Lee la llave `default` de `SUPABASE_SECRET_KEYS` y `SUPABASE_PUBLISHABLE_KEYS`; solo si faltan,
  `SUPABASE_SERVICE_ROLE_KEY` y `SUPABASE_ANON_KEY`, que Supabase retirará. La función desplegada
  antes de este cambio las leía al revés: **hay que redesplegarla antes de desactivarlas**.
- **CORS**: admite Live Server (`localhost` y `127.0.0.1`, puerto 5501). Otros orígenes, como el
  dominio de Vercel, van en el secreto `ALLOWED_ORIGINS`, separados por comas.

Desplegar y comprobar, desde la raíz del repositorio (el `ref` son las 20 letras de la URL del
proyecto):

```bash
npx supabase@3.8.0 login
npx supabase@3.8.0 link --project-ref <ref>
npx supabase@3.8.0 functions deploy admin-students --use-api
node supabase/verify-live.mjs

# cuando haya dominio
npx supabase@3.8.0 secrets set ALLOWED_ORIGINS=https://<dominio>
```

`--use-api` empaqueta en los servidores de Supabase, sin Docker. `verify-live.mjs` pide la URL,
la llave **pública** y la cuenta del profesor; crea un alumno de prueba y lo borra al terminar.

### Row Level Security

| | Sin sesión | Alumno | Profesor |
|---|---|---|---|
| Rangos | — | Lee | Todo |
| Puntajes y ajustes generales | — | Lee | Lee y cambia valores |
| Tarjetas, variables, restricciones, distractores | — | Lee **las asignadas** | Todo |
| Mazos | — | Lee los de sus tarjetas | Todo |
| Etiquetas y asignaciones | — | — | Todo |
| `students` | — | Lee su fila | Lee; edita nombre, género, foto y tope diario |
| Repaso, sesiones, respuestas y premios | — | Lee lo suyo | Lee; marca entregas |
| Canjes | — | Lee los suyos | Lee y borra |
| Paquetes de clases y sellos | — | Lee los suyos | Todo |
| Historial de recorridos | — | — | Lee |
| Notas de premios | — | — | Lee |
| Categorías de logros | — | Lee | Lee |
| Catálogo de logros | — | Lee los activos; un secreto, solo si ya es suyo | Lee todo |
| Logros desbloqueados | — | Lee los suyos | Lee |
| Catálogo del Bestiario y probabilidades | — | Lee | Lee |
| Criaturas, cofres, esencia y familiar | — | Lee lo suyo | Lee |
| Artículos de la Tienda | — | Lee los activos | Lee |
| Canjes en la app, compras y Polvo Estelar | — | Lee lo suyo | Lee |
| Marcas de celebraciones | — | — (solo por RPC) | — |
| Temas y videos de clase | — | Lee los habilitados para todos o para su grupo; un video, solo si ve su tema | Todo |
| Grupos, sus mazos y sus temas | — | — (el suyo, solo por `get_classmates()`) | Lee |

Sin política, está prohibido. Los permisos se conceden uno por uno, porque los proyectos nuevos
de Supabase ya no exponen las tablas por sí solos y los antiguos conceden de más.

### Fotos

Bucket `avatars` **privado**, 200 KB como máximo, solo WebP y JPEG. Ruta
`<id del alumno>/<uuid>.webp`: cada quien lee, sube y borra solo en su carpeta; el profesor, en
todas. Se muestran con URL firmada de corta duración. Cambiarla es: subir archivo nuevo →
`update_my_profile()` → borrar el anterior.

**Entre compañeros** (`avatars_read_classmates`): un alumno lee además la foto **vigente** de quien le sale en «Compañeros», archivo por
archivo y no por carpeta. Una foto anterior que quedó suelta no la ve nadie más. Quien se oculta, se da de baja o cambia de grupo deja de
verse en la siguiente petición; un enlace ya entregado sirve hasta 5 minutos, y quien lo tenga puede abrirlo sin sesión. Subir y borrar no
cambian. Cualquier foto que alguien pueda ver en pantalla se puede guardar: eso ningún permiso lo impide.

**Moderación**: el profesor puede quitar la foto de un alumno desde su detalle en el panel («Quitar foto»), sin migración: ya tenía
permiso por `avatars_read`, `avatars_delete` y la política de `students`. `removeStudentPhoto()` borra **todos** los archivos de su
carpeta (también los que quedaron sueltos) y después vacía `avatar_path`; si no pudo borrar ninguno habiendo una ruta, se detiene y
no la vacía. Si el alumno tenía su página abierta, `update_my_profile()` rechaza la ruta que ya no existe (`22023`) y la página
guarda el nombre sin foto.

### Lo que este diseño no impide

**Un alumno con conocimientos técnicos puede hacer trampa en sus propias tarjetas.** Las
respuestas se corrigen en el navegador, que recibe la fórmula y la solución y le dice al servidor
si acertó. El daño está acotado: solo tarjetas asignadas y pendientes, una vez cada una, y
nunca más de 2 estrellas por semana. El tope diario no lo frena, porque puede seguir con la
extendida. Quedan guardados los números y lo que escribió, así que se
puede revisar.

En las comparaciones, las fracciones y la opción múltiple estática el servidor sí comprueba el veredicto (ver
«Formatos de respuesta»): decir que acertó con otra respuesta no sirve. Aun así, el navegador recibe la tarjeta y con ella
se puede deducir la solución.

Para cerrarlo haría falta una Edge Function que genere el ejercicio y lo corrija con el mismo
`math-engine.js`. Las tablas ya sirven para eso. Para un taller con trato directo no lo haría
ahora.

## 6. Al conectar la app

**Hecho (Tanda 1, el alumno)**: entrada, inicio, estudio y «Mis tarjetas». Los datos pasan por
`student-api.js`; `auth.js` repite la regla de `functions/_shared/username.ts` y
`tests/auth.test.mjs` comprueba que no se separen.

- Los puntos y premios los calcula el servidor. `srs.js` y `gamification.js` quedan como modelo
  para `parity`; al cambiar una regla, cambiarla en ambos lados.
- **Una tarjeta rota impide cerrar la sesión**: el servidor la sigue viendo pendiente. El alumno
  ve cuál es y que avise al profesor; se resuelve corrigiéndola o archivándola.
- Si se pierde la respuesta de `complete_session()`, la app recupera el resultado de
  `session_results`. La estrella y la subida de rango de ese cierre siguen pendientes de celebrar.

**Hecho (Tanda 2, el panel)**: `admin.html` completo, sin cambios de esquema. Los datos pasan por
`admin-api.js` y `admin-students-api.js`.

- `assignments.js` repite `private.effective_cards()` para pintar lo que ve cada alumno; `assignments`
  comprueba que no se separen.
- El panel no intenta borrar una tarjeta o un mazo ya estudiados: ofrece archivarlos. Si se colara, lo
  impide la llave foránea de `study_answers`.
- **Repetición como la de Anki**: la página nueva necesita la migración `srs_anki` aplicada antes. Al
  revés no hay problema: una página que quedó abierta con el código anterior sigue funcionando, porque
  `submit_answer()` sin `p_rating` califica sola.
- Lo que se creó en el navegador antes de Supabase no se importa. Los puntos o estrellas que ya
  tuviera un alumno se cargan con un `adjustment` («Saldo inicial»); los de la escala anterior
  (10 / 8 / 4 / 2), por ejemplo entre 3.
- **Al publicar**: volver a desplegar `admin-students` si cambió y sumar el dominio del sitio a
  `ALLOWED_ORIGINS`. Sin eso el navegador bloquea la función, aunque lo demás cargue.

**Logros**: `achievements.html`, la franja del inicio, el resumen del estudio y la sección del panel.

- **La página nueva necesita la migración aplicada antes**: sin ella, «Logros» y la sección del panel
  dicen que no pudieron cargar (el inicio y el estudio funcionan, sin logros). Al revés no hay
  problema: una página abierta con el código anterior ignora el campo nuevo de `complete_session()`.
- Si se pierde la respuesta de `complete_session()`, la app recupera los logros de esa sesión por
  `source_session_id`.

**Celebraciones**: el aviso del inicio y el diálogo del inicio y del estudio.

- **Aplicar la migración y publicar la página seguido, en ese orden.** Con la página nueva sin la
  migración no hay aviso y el estudio celebra como antes. Con la migración y la página anterior, la subida
  de rango se repetiría al cerrar cada sesión, porque esa página no la da por vista.
- Si no se pudo avisar al servidor de lo ya visto, vuelve a salir en el inicio.

**Bestiario**: `pets.html`, la tarjeta del inicio, el cofre en las celebraciones y la sección del panel.

- **Aplicar la migración y publicar la página seguido, en ese orden.** Con la página nueva sin la
  migración, el inicio oculta al familiar y `pets.html` y la sección del panel dicen que no pudieron cargar.
  Con la migración y la página anterior, un cofre saldría como un logro sin nombre.
- El catálogo de especies se puede leer con la API, también las que faltan por descubrir. Es un secreto de
  la pantalla, no de seguridad.

**Formatos y clases**: el editor de tarjetas, el estudio, la pestaña «Clases» del panel, `lessons.html` y la tarjeta del inicio.

- **Aplicar la migración y publicar la página seguido, en ese orden.** Con la página nueva sin la migración, la
  tarjeta del inicio no sale, y «Clases» y `lessons.html` dicen que no pudieron cargar; las tarjetas de
  siempre funcionan. Con la migración y la página anterior todo sigue igual mientras no se creen tarjetas de los formatos nuevos.
- Las estáticas de opción múltiple que ya existían y tenían «Valor a validar» con 1 o 2 distractores antes se
  autoevaluaban, y ahora se contestan eligiendo.

**Herramientas de prueba**: la sección «Pruebas / Vista previa» del panel.

- **Aplicar la migración y publicar la página seguido, en ese orden.** Con la página nueva sin la migración, esos botones dicen
  que no se pudo; lo demás funciona. Con la migración y la página anterior no cambia nada.

**Tienda**: `shop.html`, su tarjeta del inicio, el enlace del Bestiario, los canjes de «Mis tarjetas» y la sección del panel.

- **Aplicar la migración antes de publicar la página, y seguido.** Con la página nueva sin la migración, `shop.html`, «Mis
  tarjetas» y la lista de alumnos del panel dicen que no pudieron cargar: las dos últimas leen `star_redemptions`. Con la
  migración y la página anterior todo sigue igual, porque nadie puede canjear todavía.
- **Retroactivo**: las estrellas que cada alumno ya tenía sin canjear cuentan desde el primer día. Con 10 o más, el inicio
  se lo avisa.

**Grupos y Compañeros**: la pestaña «Grupos» y los cambios de «Alumnos» y «Clases» en el panel, `classmates.html` y su tarjeta del inicio.

- **Aplicar la migración antes de publicar la página, y seguido.** Con la página nueva sin la migración, «Grupos», «Alumnos» y
  «Clases» del panel y `classmates.html` dicen que no pudieron cargar; el resto del alumno funciona y la tarjeta del inicio no sale.
- Con la migración y la página anterior todo sigue igual, salvo una cosa: un tema creado desde el panel anterior nace para «solo grupos
  seleccionados», y ahí no hay cómo elegirlos. Se arregla en «Clases» al publicar.
- Las fotos en Compañeros van en su propia migración, después de la de grupos. Sin ella la página funciona y todos salen con la silueta.
- Nadie pierde nada al aplicarla: todos empiezan sin grupo, con sus asignaciones y los mismos temas a la vista.

Aplicar las migraciones pendientes, desde la raíz del repositorio. Sin `--remote` la CLI trabaja
sobre la base **local**:

```bash
npx supabase@3.8.0 login
npx supabase@3.8.0 link --project-ref <ref>
npx supabase@3.8.0 migration list --remote   # qué tiene ya el proyecto
npx supabase@3.8.0 db push --remote --dry-run
npx supabase@3.8.0 db push --remote
```

Si la migración inicial se aplicó a mano desde el panel, no aparecerá en el historial y `--dry-run` la
querrá repetir. Antes se anota como aplicada, sin ejecutarla:
`npx supabase@3.8.0 migration repair --status applied 20261222120000 --remote`.

## 7. Más adelante, sin tablas todavía

- **Ranking semanal**: los datos ya están. Haría falta un apodo y una casilla para participar en
  `students`, y una función que devuelva solo el Top 3 y la posición propia.
- **Asistencia**: los sellos ya guardan la fecha de cada clase tomada. Una tabla alumno + fecha
  solo haría falta para faltas o clases sueltas.
- **Fuera de alcance**: cobros y pagos.

## 8. Qué se probó

En **PostgreSQL 17.10 real**, temporal, con los roles y esquemas de Supabase imitados y la
migración ejecutada sin superusuario. Se repite con `npm test` en `supabase/tests/`:

| Prueba | Qué cubre | Comprobaciones |
|---|---|---|
| `rls` | Lo que cada quien puede leer y escribir, también desde DevTools; fotos | 90 |
| `rules` | Asignación, integridad, semana y 12 conexiones simultáneas | 61 |
| `prizes` | Entregas y canjes | 25 |
| `packs` | Casillas, vigencia por defecto y editada, recorrido del grupo, estado y permisos | 66 |
| `points` | Los cuatro puntajes, cambiarlos y quién puede | 16 |
| `limits` | Tope, sesión extendida, medianoche en México y farmeo | 36 |
| `anki` | Pasos, cuatro botones, facilidad, atraso, orden de la cola y ajustes, con valores calculados a mano | 71 |
| `upgrade` | La migración `srs_anki` sobre datos de la versión anterior: nada se pierde | 11 |
| `classroom` | Excluir a quien faltó sin perder su repaso; Perfects de clase | 14 |
| `docs` | Las consultas de este documento | 5 |
| `achievements` | Los 17 primeros logros con sus casos negativos, disparadores del profesor, 12 conexiones a la vez, secreto, RLS y retroactividad sobre historial previo | 111 |
| `celebrations` | Los seis tipos, agrupación y orden, marcas exactas y repetidas, dos alumnos, correcciones, rango que baja y vuelve, notas privadas, RLS y retroactividad | 75 |
| `bestiary` | Qué cofre da cada sesión, pesos con el azar fijado, los dos seguros, repetidas y su esencia, saldo contra movimientos, experiencia, evolución, 15 logros, conexiones a la vez, RLS y retroactividad | 235 |
| `formats` | Opción múltiple estática, comparaciones y fracciones: guardar, contestar, veredictos falsos y firmas inventadas, puntos, «casi», repaso, Perfect, `pentasello` y las tarjetas anteriores | 81 |
| `groups_classmates` | Grupos: quién puede, códigos, unión de mazos con las reglas propias, archivar, mover y borrar sin perder historial, temas por grupo; Compañeros: aislamiento, cuenta oculta, bajas, llaves exactas de lo que sale, quién puede leer cada foto, orden, nombre corto y nivel igual a `levels.js`; quitar la foto desde el panel; y la migración sobre datos previos | 199 |
| `lessons` | Qué ve cada quien de temas y videos, cero escritura del alumno, `CHECK` del identificador y la duración, orden, borrado en cascada y mazo borrado | 45 |
| `sandbox` | Las tres herramientas de prueba: quién puede, etapas sin bajar ninguna, cofres y esencia con su renglón, logros solo si se piden, rango arriba y abajo sin alimentar ni desbloquear, limpieza, seis llamadas a la vez y la migración sobre datos previos | 85 |
| `shop` | Quién puede, cero escritura directa, bloques de 9, 10 y 25 estrellas, clase y ajustes, canjes del profesor, ganadas debajo de canjeadas, las dos elecciones, catálogo y precios, cobro repetido, saldos contra movimientos, el cofre comprado, seis conexiones a la vez, «Arca llena» y «Seis lunas» intactos, limpieza y la migración sobre datos previos | 169 |
| `functions` | La Edge Function con Deno: permisos, CORS, cada acción, fallos a medias y `verify-live` | 89 |
| `assignments` | 60 alumnos con reglas y grupos al azar: el panel (`assignments.js`) y el SQL ven las mismas tarjetas, también las de su grupo | 63 |
| `parity` | Alumnos simulados 4 semanas en `srs.js` y `gamification.js`, y en el SQL: intervalos, facilidad, cola, premios y rangos. 0 diferencias | miles |
| `perf` | Con 40 alumnos y 200 000 respuestas, ninguna consulta pasa de 0,1 s, tampoco evaluar los logros de un alumno ni pedir sus celebraciones, su Bestiario o sus compañeros | — |

`npm test -- anki limits` corre solo esas dos.

`parity` usa un tope que nadie alcanza, porque el modelo en JavaScript no lo tiene. El tope se
prueba en `limits`.

En `functions`, Auth y Storage son imitados (`tests/mock-supabase.mjs`); las consultas sí
llegan a PostgreSQL con los permisos y RLS de la migración. Necesita Deno: sin él avisa y se
omite.

**Sin probar contra un proyecto de Supabase de verdad**: el despliegue, el inicio de sesión, la
API, Storage, las URL firmadas y los límites del bucket. El comportamiento de contraseñas y
bloqueos se leyó en el código fuente de Supabase Auth, no se ejecutó. `verify-live.mjs` cubre lo
de la función.

## 9. Decisiones confirmadas

Confirmadas por el profesor: de la 1 a la 9 el 22 de diciembre de 2026; hasta la 14,
el 23; la 15, el 24; la 16, el 26, y la 17 y la 18, el 27.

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
10. La sesión extendida no da Perfect.
11. «Seguir estudiando» incluye las tarjetas nuevas pendientes.
12. El alumno puede leer la nota de los sellos.
13. Un paquete dura 6 semanas (42 días) si no se indica otra cosa, y el vencimiento de cada uno se
    puede editar. Al cancelar una clase se recorre el de todos los activos.
14. Los logros son insignias: no dan puntos ni estrellas.
15. Las sesiones anteriores al Bestiario no dan cofres. El profesor no regala ni quita criaturas, cofres o
    esencia, salvo con las herramientas de prueba y en una cuenta de prueba (desde el 26 de diciembre).
16. Ver un video de clase no da puntos ni premios, y no se registra.
17. Un alumno está en un solo grupo a la vez. Cambiarlo, quitarle un mazo al grupo o archivarlo nunca borra historial.
18. «Compañeros» no es un ranking: sin posiciones, puntos ni premios, en orden alfabético y solo del mismo grupo.
