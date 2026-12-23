-- =============================================================================
-- matesLeveling · esquema inicial (PostgreSQL 17 / Supabase)
--
-- El porqué de cada decisión está en supabase/DESIGN.md.
--
--   1. Tipos y utilidades de fecha
--   2. Personas: admins, rangos, alumnos
--   3. Contenido: mazos, tarjetas, etiquetas
--   4. Asignación por alumno
--   5. Estudio: repetición espaciada, sesiones, respuestas
--   6. Premios: Perfects, estrellas, ajustes manuales y canjes
--   7. Paquetes de 8 clases
--   8. Vistas de lectura
--   9. Funciones internas (esquema private, fuera de la API)
--  10. Funciones públicas (RPC)
--  11. Row Level Security
--  12. Permisos
--  13. Storage: bucket privado de fotos
-- =============================================================================

-- Lo que vive en «private» no lo publica la API de Supabase.
create schema if not exists private;


-- =============================================================================
-- 1. Tipos y utilidades de fecha
-- =============================================================================

create type public.gender           as enum ('female', 'male', 'unspecified');
create type public.card_type        as enum ('dynamic', 'static');
create type public.back_mode        as enum ('auto', 'manual');
create type public.card_answer_mode as enum ('auto', 'input', 'multiple_choice', 'self_grade');
create type public.variable_type    as enum ('int', 'decimal', 'fraction', 'expr');
create type public.assignment_access as enum ('included', 'excluded');
create type public.srs_status       as enum ('learning', 'review', 'relearning');
-- Cómo se respondió de verdad («auto» ya está resuelto).
create type public.used_answer_mode as enum ('input', 'multiple_choice', 'self_grade');
-- daily: hasta el tope del día. extended: «Seguir estudiando».
create type public.session_kind     as enum ('daily', 'extended');
create type public.answer_outcome   as enum ('correct', 'almost', 'incorrect');
-- Lo que da puntos en la app.
create type public.achievement      as enum ('first_try', 'after_almost', 'corrected', 'self_graded');
create type public.star_milestone   as enum ('habit', 'constancy');
create type public.reward_kind      as enum ('points', 'stars', 'perfects');
create type public.manual_origin    as enum ('class', 'adjustment');

-- Único lugar donde se decide en qué día cae un instante. El servidor trabaja en UTC: a
-- las 18:00 de Ciudad de México ya es «mañana» en UTC, por eso nunca se usa current_date.
create function private.local_date(p_at timestamptz)
returns date
language sql immutable parallel safe
set search_path = ''
as $$ select (p_at at time zone 'America/Mexico_City')::date $$;


-- =============================================================================
-- 2. Personas
-- =============================================================================

-- El rol es pertenecer a una tabla, no una columna: no hay ningún campo «role» que un
-- alumno pueda intentar cambiarse. Se da de alta a mano desde el SQL Editor.
create table public.admins (
    id           uuid primary key references auth.users (id) on delete restrict,
    display_name text not null check (display_name = btrim(display_name) and display_name <> ''),
    created_at   timestamptz not null default now()
);
-- Hay un solo profesor: una segunda fila, aunque sea por error, no entra.
create unique index admins_single_key on public.admins ((true));

-- Paletas de los rangos. «key» enlaza con el dibujo (emblema y marco) de ranks-theme.js.
create table public.rank_themes (
    key          text primary key check (key ~ '^[a-z][a-z0-9_]{1,30}$'),
    base_color   text not null check (base_color   ~ '^#[0-9a-f]{6}$'),
    light_color  text not null check (light_color  ~ '^#[0-9a-f]{6}$'),
    deep_color   text not null check (deep_color   ~ '^#[0-9a-f]{6}$'),
    metal_color  text not null check (metal_color  ~ '^#[0-9a-f]{6}$'),
    shade_color  text not null check (shade_color  ~ '^#[0-9a-f]{6}$'),
    accent_color text not null check (accent_color ~ '^#[0-9a-f]{6}$')
);

-- El orden de los rangos es el de min_points: no se guarda un «nivel» que lo contradiga.
create table public.ranks (
    id         smallint generated always as identity primary key,
    min_points integer not null unique check (min_points >= 0),
    theme_key  text not null references public.rank_themes (key) on update cascade
);
create index ranks_theme_key_idx on public.ranks (theme_key);

-- Un nombre por rango y género. «unspecified» es opcional: si falta, se usa el masculino.
create table public.rank_names (
    rank_id smallint not null references public.ranks (id) on delete cascade,
    gender  public.gender not null,
    name    text not null check (name = btrim(name) and name <> ''),
    primary key (rank_id, gender)
);

-- Ajustes generales. Siempre una sola fila: la llave solo admite true.
create table public.app_settings (
    id               boolean primary key default true check (id),
    -- Tarjetas por día para quien no tenga un tope propio.
    daily_card_limit smallint not null default 10 check (daily_card_limit between 1 and 100),
    -- Vigencia que se propone para un paquete de clases: 6 semanas.
    class_pack_days  smallint not null default 42 check (class_pack_days between 1 and 365)
);
insert into public.app_settings default values;

create table public.students (
    id                 uuid primary key references auth.users (id) on delete restrict,
    -- Ya normalizado (minúsculas, sin acentos ni espacios): por eso basta un UNIQUE simple.
    username           text not null unique
                       check (username ~ '^[a-z0-9]([._-]?[a-z0-9])*$'
                              and char_length(username) between 3 and 20),
    display_name       text not null
                       check (display_name = btrim(display_name)
                              and char_length(display_name) between 1 and 24),
    gender             public.gender not null default 'unspecified',
    -- Ruta en el bucket privado «avatars», nunca una URL. Solo dentro de su propia carpeta.
    avatar_path        text unique
                       check (avatar_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(webp|jpg)$'
                              and split_part(avatar_path, '/', 1) = id::text),
    -- Tope propio de tarjetas por día. null = el general de app_settings; copiarlo aquí haría
    -- que cambiar el general no sirviera para nadie.
    daily_card_limit   smallint check (daily_card_limit between 1 and 100),
    -- Último rango cuya subida ya se celebró. No es el rango actual, que se calcula.
    celebrated_rank_id smallint references public.ranks (id) on delete set null,
    created_at         timestamptz not null default now(),
    -- Baja lógica: null = activo.
    deactivated_at     timestamptz
);
create index students_celebrated_rank_idx on public.students (celebrated_rank_id);


-- =============================================================================
-- 3. Contenido
-- =============================================================================

-- Árbol por parent_id. «Padre::Hijo» no se guarda: lo arma la vista deck_paths.
create table public.decks (
    id          uuid primary key default gen_random_uuid(),
    parent_id   uuid references public.decks (id) on delete restrict,
    name        text not null
                check (name = btrim(name) and char_length(name) between 1 and 80
                       and position('::' in name) = 0),
    created_at  timestamptz not null default now(),
    -- Archivar un mazo retira también sus sub-mazos y tarjetas, sin tocar el historial.
    archived_at timestamptz,
    check (parent_id <> id)
);
-- Sin hermanos con el mismo nombre (sin distinguir mayúsculas), tampoco en la raíz.
create unique index decks_sibling_name_key on public.decks (parent_id, lower(name))
    nulls not distinct where archived_at is null;
create index decks_parent_id_idx on public.decks (parent_id);

create table public.cards (
    id                     uuid primary key default gen_random_uuid(),
    deck_id                uuid not null references public.decks (id) on delete restrict,
    card_type              public.card_type not null,
    -- Texto en la sintaxis de math-engine.js ($…$, {{a}}, {{= a+b}}).
    front                  text not null check (btrim(front) <> '' and char_length(front) <= 4000),
    back_mode              public.back_mode not null,
    back                   text check (btrim(back) <> '' and char_length(back) <= 4000),
    show_decimal_hint      boolean not null default false,
    require_integer_result boolean not null default false,
    answer_mode            public.card_answer_mode not null default 'auto',
    -- «Valor a validar», p. ej. {{= x}}. null = lo deduce el motor.
    answer_value           text check (btrim(answer_value) <> '' and char_length(answer_value) <= 2000),
    require_simplified     boolean not null default true,
    created_at             timestamptz not null default now(),
    archived_at            timestamptz,
    -- En automático el reverso se calcula, así que no se guarda ninguno.
    constraint cards_back_matches_mode check ((back_mode = 'manual') = (back is not null)),
    constraint cards_static_is_fixed check (
        card_type = 'dynamic'
        or (back_mode = 'manual' and not show_decimal_hint and not require_integer_result)
    )
);
create index cards_deck_id_idx on public.cards (deck_id);

-- Las variables de una tarjeta dinámica. Cada tipo usa sus propias columnas.
create table public.card_variables (
    card_id      uuid not null references public.cards (id) on delete cascade,
    -- El motor distingue «a» de «A»; los nombres de función están reservados.
    name         text not null
                 check (name ~ '^[A-Za-z][A-Za-z0-9_]{0,11}$' and name not in ('sqrt', 'abs', 'root', 'frac')),
    position     smallint not null check (position >= 0),
    var_type     public.variable_type not null,
    exclude_zero boolean not null default false,
    min_value    numeric check (abs(min_value) <= 1000000000),
    max_value    numeric check (abs(max_value) <= 1000000000),
    step         integer check (step >= 1),
    decimals     smallint check (decimals between 1 and 4),
    num_min      integer check (abs(num_min) <= 1000000000),
    num_max      integer check (abs(num_max) <= 1000000000),
    den_min      integer check (abs(den_min) <= 1000000000),
    den_max      integer check (abs(den_max) <= 1000000000),
    expression   text check (btrim(expression) <> '' and char_length(expression) <= 2000),
    primary key (card_id, name),
    unique (card_id, position),
    constraint card_variables_ranges check (
        min_value <= max_value and num_min <= num_max and den_min <= den_max
    ),
    -- num_nonnulls exige justo las columnas de cada tipo y ninguna de otro.
    constraint card_variables_shape check (
        case var_type
            when 'int' then num_nonnulls(min_value, max_value, step) = 3
                and num_nonnulls(decimals, num_min, num_max, den_min, den_max, expression) = 0
                and min_value = trunc(min_value) and max_value = trunc(max_value)
            when 'decimal' then num_nonnulls(min_value, max_value, decimals) = 3
                and num_nonnulls(step, num_min, num_max, den_min, den_max, expression) = 0
            when 'fraction' then num_nonnulls(num_min, num_max, den_min, den_max) = 4
                and num_nonnulls(min_value, max_value, step, decimals, expression) = 0
                and not (den_min = 0 and den_max = 0)
            when 'expr' then expression is not null
                and num_nonnulls(min_value, max_value, step, decimals, num_min, num_max, den_min, den_max) = 0
        end
    )
);

-- Una restricción por fila («b != d»), en vez de un texto separado por comas.
create table public.card_constraints (
    card_id    uuid not null references public.cards (id) on delete cascade,
    position   smallint not null check (position >= 0),
    expression text not null check (btrim(expression) <> '' and char_length(expression) <= 2000),
    primary key (card_id, position)
);

create table public.card_distractors (
    card_id  uuid not null references public.cards (id) on delete cascade,
    position smallint not null check (position >= 0),
    content  text not null check (btrim(content) <> '' and char_length(content) <= 2000),
    primary key (card_id, position)
);

create table public.tags (
    id   bigint generated always as identity primary key,
    -- Mismo formato que el editor: minúsculas y guiones en vez de espacios.
    name text not null unique
         check (name = lower(name) and name !~ '[\s,]' and char_length(name) between 1 and 40)
);

create table public.card_tags (
    card_id uuid not null references public.cards (id) on delete cascade,
    tag_id  bigint not null references public.tags (id) on delete cascade,
    primary key (card_id, tag_id)
);
create index card_tags_tag_id_idx on public.card_tags (tag_id);

-- Un mazo no puede acabar dentro de uno de sus propios sub-mazos.
create function private.prevent_deck_cycle()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    -- Dos movimientos simultáneos podrían cerrar un ciclo sin verse: van de uno en uno.
    perform pg_advisory_xact_lock(hashtext('public.decks.parent_id'));
    if exists (
        with recursive ancestors as (
            select d.id, d.parent_id from public.decks d where d.id = new.parent_id
            union
            select d.id, d.parent_id from public.decks d join ancestors a on d.id = a.parent_id
        )
        select 1 from ancestors a where a.id = new.id
    ) then
        raise exception 'Un mazo no puede moverse dentro de sí mismo.' using errcode = 'check_violation';
    end if;
    return new;
end;
$$;

create trigger decks_prevent_cycle
    before update of parent_id on public.decks
    for each row when (new.parent_id is not null)
    execute function private.prevent_deck_cycle();

-- Variables y restricciones solo existen en tarjetas dinámicas.
create function private.require_dynamic_card()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    if exists (select 1 from public.cards c where c.id = new.card_id and c.card_type = 'static') then
        raise exception 'Una tarjeta estática no lleva variables ni restricciones.' using errcode = 'check_violation';
    end if;
    return new;
end;
$$;

create trigger card_variables_only_dynamic
    before insert or update of card_id on public.card_variables
    for each row execute function private.require_dynamic_card();
create trigger card_constraints_only_dynamic
    before insert or update of card_id on public.card_constraints
    for each row execute function private.require_dynamic_card();

-- La misma regla por el otro lado: al volver estática una tarjeta que ya existe.
create function private.prevent_static_with_children()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    if exists (select 1 from public.card_variables v where v.card_id = new.id)
       or exists (select 1 from public.card_constraints r where r.card_id = new.id) then
        raise exception 'Quita las variables y restricciones antes de hacerla estática.' using errcode = 'check_violation';
    end if;
    return new;
end;
$$;

create trigger cards_static_without_children
    before update of card_type on public.cards
    for each row when (new.card_type = 'static' and old.card_type = 'dynamic')
    execute function private.prevent_static_with_children();


-- =============================================================================
-- 4. Asignación por alumno
--
-- Gana la regla más específica: tarjeta > sub-mazo > mazo padre. Sin regla, no se ve.
-- El repaso (card_progress) no depende de estas tablas: quitar una asignación no borra nada.
-- =============================================================================

-- Asignar un mazo es una regla viva: incluye sub-mazos y las tarjetas que se agreguen.
create table public.deck_assignments (
    student_id uuid not null references public.students (id) on delete cascade,
    deck_id    uuid not null references public.decks (id) on delete cascade,
    access     public.assignment_access not null default 'included',
    primary key (student_id, deck_id)
);
create index deck_assignments_deck_id_idx on public.deck_assignments (deck_id);

-- Tarjeta suelta, o excepción a su mazo.
create table public.card_assignments (
    student_id uuid not null references public.students (id) on delete cascade,
    card_id    uuid not null references public.cards (id) on delete cascade,
    access     public.assignment_access not null default 'included',
    primary key (student_id, card_id)
);
create index card_assignments_card_id_idx on public.card_assignments (card_id);


-- =============================================================================
-- 5. Estudio
-- =============================================================================

-- Repetición espaciada por alumno y tarjeta. Sin fila = nueva.
create table public.card_progress (
    student_id    uuid not null references public.students (id) on delete cascade,
    card_id       uuid not null references public.cards (id) on delete restrict,
    -- Aciertos seguidos desde el último fallo.
    repetitions   integer not null default 0 check (repetitions >= 0),
    lapses        integer not null default 0 check (lapses >= 0),
    interval_days smallint not null default 0 check (interval_days between 0 and 365),
    -- Día (en Ciudad de México) desde el que vuelve a tocar.
    due_on        date not null,
    -- Se deducen de repetitions y lapses; al ser generadas no pueden contradecirlos.
    status        public.srs_status not null generated always as (
        case when repetitions > 0 then 'review'::public.srs_status
             when lapses > 0 then 'relearning'::public.srs_status
             else 'learning'::public.srs_status end
    ) stored,
    ease_factor   numeric(3, 2) not null generated always as (greatest(1.3, 2.5 - 0.2 * lapses)) stored,
    primary key (student_id, card_id),
    check ((repetitions = 0) = (interval_days = 0))
);
create index card_progress_card_id_idx on public.card_progress (card_id);

-- Cuánto vale cada logro en la app. Cambiar un valor afecta a las respuestas siguientes, no a
-- los puntos ya ganados. Los valores iniciales están en seed.sql.
create table public.point_rules (
    achievement public.achievement primary key,
    points      smallint not null check (points between 0 and 100)
);

-- completed_at null = la dejó pendiente. Una sesión no pasa de un día a otro.
create table public.study_sessions (
    id           uuid primary key default gen_random_uuid(),
    student_id   uuid not null references public.students (id) on delete cascade,
    kind         public.session_kind not null default 'daily',
    started_at   timestamptz not null default now(),
    completed_at timestamptz check (completed_at >= started_at),
    study_date   date not null
                 generated always as ((started_at at time zone 'America/Mexico_City')::date) stored,
    -- Destino de la llave foránea compuesta de perfect_awards.
    unique (id, student_id, study_date)
);
-- Como mucho una sesión abierta de cada tipo por alumno y día, aunque haya dos pestañas.
create unique index study_sessions_one_open_key on public.study_sessions (student_id, study_date, kind)
    where completed_at is null;
create index study_sessions_student_date_idx on public.study_sessions (student_id, study_date);

create table public.study_answers (
    -- Lo genera el navegador: reenviar la misma respuesta no la cuenta dos veces.
    id                 uuid primary key,
    session_id         uuid not null references public.study_sessions (id) on delete cascade,
    card_id            uuid not null references public.cards (id) on delete restrict,
    answered_at        timestamptz not null default now(),
    answer_mode        public.used_answer_mode not null,
    outcome            public.answer_outcome not null,
    -- Los números que salieron («a=3|b=5»). Con response, permite revisar la respuesta.
    instance_signature text not null check (char_length(instance_signature) <= 1000),
    response           text check (char_length(response) <= 200),
    -- Puntos concedidos en ese momento; no cambian si mañana cambia point_rules.
    points_awarded     smallint not null default 0 check (points_awarded between 0 and 100),
    check (outcome = 'correct' or points_awarded = 0),
    -- «Casi» solo existe escribiendo la respuesta.
    check (outcome <> 'almost' or answer_mode = 'input')
);
create index study_answers_session_card_idx on public.study_answers (session_id, card_id);
create index study_answers_card_id_idx on public.study_answers (card_id);
-- Una tarjeta se acierta una sola vez por sesión: después deja de estar pendiente.
create unique index study_answers_one_correct_key on public.study_answers (session_id, card_id)
    where outcome = 'correct';

-- Días activos. Que exista la fila es el dato; dependía de cuántas tarjetas había ese día,
-- así que no se puede reconstruir después.
create table public.study_days (
    student_id uuid not null references public.students (id) on delete cascade,
    study_date date not null,
    primary key (student_id, study_date)
);


-- =============================================================================
-- 6. Premios. Las llaves primarias son los topes: no dependen de que el código acierte.
-- =============================================================================

-- La llave impide un segundo Perfect de la app el mismo día.
create table public.perfect_awards (
    student_id uuid not null,
    study_date date not null,
    session_id uuid not null unique,
    primary key (student_id, study_date),
    -- Compuesta: el alumno y el día tienen que ser los de esa sesión.
    foreign key (session_id, student_id, study_date)
        references public.study_sessions (id, student_id, study_date) on delete cascade
);

-- Dos hitos posibles y uno de cada uno por semana: el tope de 2 estrellas es la llave.
create table public.weekly_star_awards (
    student_id uuid not null references public.students (id) on delete cascade,
    milestone  public.star_milestone not null,
    awarded_at timestamptz not null default now(),
    -- Cuándo se puso en la tarjetita física; null = el profesor todavía la debe.
    delivered_at timestamptz check (delivered_at >= awarded_at),
    -- Lunes de esa semana.
    week_start date not null
               generated always as (date_trunc('week', awarded_at at time zone 'America/Mexico_City')::date) stored,
    primary key (student_id, week_start, milestone),
    constraint weekly_star_awards_weekday
        check (extract(isodow from awarded_at at time zone 'America/Mexico_City') <= 5)
);

-- Lo que el profesor otorga en clase o corrige. Solo se agregan filas: un error se arregla
-- con otra fila de signo contrario, y así queda el rastro.
create table public.manual_rewards (
    -- Lo genera el panel: un doble clic no otorga dos veces.
    id         uuid primary key,
    student_id uuid not null references public.students (id) on delete cascade,
    kind       public.reward_kind not null,
    amount     integer not null check (amount <> 0 and abs(amount) <= 10000),
    origin     public.manual_origin not null,
    -- Día al que corresponde; puede ser anterior a cuando se capturó.
    awarded_on date not null,
    created_at timestamptz not null default now(),
    check (origin = 'adjustment' or amount > 0)
);
create index manual_rewards_student_idx on public.manual_rewards (student_id, awarded_on);

-- La nota va aparte porque RLS protege filas, no columnas: el alumno ve su premio, no la nota.
create table public.manual_reward_notes (
    reward_id uuid primary key references public.manual_rewards (id) on delete cascade,
    note      text not null check (btrim(note) <> '' and char_length(note) <= 500)
);

-- Tarjetita llena cambiada por un premio. Un canje no resta estrellas ganadas: es otro hecho.
create table public.prize_redemptions (
    -- Lo genera el panel: un doble clic no canjea dos veces.
    id          uuid primary key,
    student_id  uuid not null references public.students (id) on delete cascade,
    stars_spent smallint not null default 10 check (stars_spent > 0),
    prize       text not null check (prize = btrim(prize) and char_length(prize) between 1 and 80),
    redeemed_on date not null,
    created_at  timestamptz not null default now()
);
create index prize_redemptions_student_idx on public.prize_redemptions (student_id, redeemed_on);


-- =============================================================================
-- 7. Paquetes de 8 clases presenciales. Sin precios ni cobros.
-- =============================================================================

-- Un alumno acumula paquetes con el tiempo; ninguno sustituye al anterior.
create table public.class_packs (
    -- Lo genera el panel: un doble clic no crea dos paquetes.
    id         uuid primary key,
    student_id uuid not null references public.students (id) on delete cascade,
    starts_on  date not null default private.local_date(now()),
    -- Último día en que sirve, incluido. Si no se indica, lo propone un trigger.
    expires_on date not null check (expires_on >= starts_on)
);
create index class_packs_student_idx on public.class_packs (student_id, starts_on);

-- La casilla es parte de la llave: no se repite, y no existe la novena.
create table public.class_stamps (
    pack_id     uuid not null references public.class_packs (id) on delete cascade,
    slot        smallint not null check (slot between 1 and 8),
    -- null = no se sabe, para pasar sellos de una tarjeta de papel.
    attended_on date default private.local_date(now()),
    -- El alumno la ve: es parte de su tarjeta.
    note        text check (btrim(note) <> '' and char_length(note) <= 200),
    primary key (pack_id, slot)
);

-- Sin fecha de vencimiento explícita: inicio más la vigencia de app_settings. Es un trigger
-- porque un DEFAULT no puede leer otra columna. Cambiar la vigencia no toca paquetes ya creados.
create function private.default_pack_expiry()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    if new.expires_on is null then
        new.expires_on := new.starts_on + (select s.class_pack_days from public.app_settings s);
    end if;
    return new;
end;
$$;

create trigger class_packs_default_expiry
    before insert on public.class_packs
    for each row execute function private.default_pack_expiry();

-- Cada vez que se recorre el vencimiento del grupo, por ejemplo al cancelar una clase.
create table public.pack_extensions (
    -- Lo genera el panel: un doble clic no recorre dos veces.
    id         uuid primary key,
    days       smallint not null check (days between 1 and 90),
    reason     text check (reason = btrim(reason) and char_length(reason) between 1 and 200),
    created_at timestamptz not null default now()
);

-- A qué paquetes alcanzó. Cuáles estaban activos ese día no se puede reconstruir después.
create table public.pack_extension_packs (
    extension_id uuid not null references public.pack_extensions (id) on delete cascade,
    pack_id      uuid not null references public.class_packs (id) on delete cascade,
    primary key (extension_id, pack_id)
);
create index pack_extension_packs_pack_idx on public.pack_extension_packs (pack_id);

-- Un sello solo vale dentro de la vigencia. Para aceptar una clase posterior se amplía el
-- vencimiento, que es una decisión del profesor.
create function private.check_stamp_date()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
    v_pack public.class_packs;
begin
    if new.attended_on > private.local_date(now()) then
        raise exception 'No se puede sellar una clase futura.' using errcode = 'check_violation';
    end if;
    -- El bloqueo evita que el vencimiento cambie mientras se sella.
    select p.* into v_pack from public.class_packs p where p.id = new.pack_id for share;
    if new.attended_on not between v_pack.starts_on and v_pack.expires_on then
        raise exception 'La fecha del sello está fuera de la vigencia del paquete.' using errcode = 'check_violation';
    end if;
    return new;
end;
$$;

create trigger class_stamps_within_pack
    before insert or update on public.class_stamps
    for each row execute function private.check_stamp_date();

-- La misma regla por el otro lado: al mover las fechas de un paquete ya sellado.
create function private.check_pack_dates()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    if exists (
        select 1 from public.class_stamps s
        where s.pack_id = new.id and s.attended_on not between new.starts_on and new.expires_on
    ) then
        raise exception 'Hay sellos fuera de esas fechas.' using errcode = 'check_violation';
    end if;
    return new;
end;
$$;

create trigger class_packs_keep_stamps
    before update of starts_on, expires_on on public.class_packs
    for each row execute function private.check_pack_dates();


-- =============================================================================
-- 8. Vistas. security_invoker: cada quien ve solo lo que RLS le permite en las tablas.
-- =============================================================================

create view public.deck_paths with (security_invoker = true) as
with recursive tree as (
    select d.id, d.name as path, 0 as depth, d.archived_at is not null as archived
    from public.decks d where d.parent_id is null
    union all
    select d.id, t.path || '::' || d.name, t.depth + 1, t.archived or d.archived_at is not null
    from public.decks d join tree t on d.parent_id = t.id
)
select id as deck_id, path, depth, archived from tree;

-- Resultado de cada sesión, calculado desde sus respuestas.
create view public.session_results with (security_invoker = true) as
select s.id as session_id,
       s.student_id,
       s.study_date,
       s.kind,
       s.completed_at is not null as completed,
       count(a.id) filter (where a.outcome <> 'almost') as graded,
       count(a.id) filter (where a.outcome <> 'almost' and a.answer_mode <> 'self_grade') as evaluable,
       -- Como en la app: sin fallos antes, aunque hubiera un «casi».
       count(a.id) filter (where a.outcome = 'correct' and not h.failed) as first_try,
       -- De esas, las que pasaron por un «casi».
       count(a.id) filter (where a.outcome = 'correct' and not h.failed and h.almost) as after_almost,
       count(a.id) filter (where a.outcome = 'correct' and h.failed) as corrected,
       count(a.id) filter (where a.outcome = 'incorrect') as failures,
       coalesce(sum(a.points_awarded), 0) as points
from public.study_sessions s
left join public.study_answers a on a.session_id = s.id
left join lateral (
    select coalesce(bool_or(b.outcome = 'incorrect'), false) as failed,
           coalesce(bool_or(b.outcome = 'almost'), false) as almost
    from public.study_answers b
    where b.session_id = a.session_id and b.card_id = a.card_id
) h on true
group by s.id;

-- Totales históricos = lo ganado en la app + lo otorgado o corregido por el profesor. Cada
-- origen se suma por grupos antes de unirlo, para que la lista de todo el taller sea rápida.
create view public.student_totals with (security_invoker = true) as
select st.id as student_id,
       coalesce(a.points, 0)   + coalesce(m.points, 0)   as points,
       coalesce(w.stars, 0)    + coalesce(m.stars, 0)    as stars,
       coalesce(p.perfects, 0) + coalesce(m.perfects, 0) as perfects,
       -- Por separado: solo los de la app cuentan para el atajo semanal.
       coalesce(p.perfects, 0) as app_perfects,
       coalesce(m.perfects, 0) as manual_perfects
from public.students st
left join (
    select s.student_id, sum(x.points_awarded) as points
    from public.study_answers x join public.study_sessions s on s.id = x.session_id
    group by s.student_id
) a on a.student_id = st.id
left join (
    select student_id, count(*) as stars from public.weekly_star_awards group by student_id
) w on w.student_id = st.id
left join (
    select student_id, count(*) as perfects from public.perfect_awards group by student_id
) p on p.student_id = st.id
left join (
    select student_id,
           sum(amount) filter (where kind = 'points')   as points,
           sum(amount) filter (where kind = 'stars')    as stars,
           sum(amount) filter (where kind = 'perfects') as perfects
    from public.manual_rewards group by student_id
) m on m.student_id = st.id;

-- La tarjetita física. Las estrellas dadas en clase se pegan en el momento; las de la app
-- cuentan en ella cuando el profesor las marca como entregadas.
create view public.star_cards with (security_invoker = true) as
select t.student_id,
       t.stars as earned,
       coalesce(w.pending, 0) as pending_delivery,
       coalesce(c.spent, 0) as spent,
       t.stars - coalesce(w.pending, 0) - coalesce(c.spent, 0) as on_card
from public.student_totals t
left join (
    select student_id, count(*) as pending from public.weekly_star_awards
    where delivered_at is null group by student_id
) w on w.student_id = t.student_id
left join (
    select student_id, sum(stars_spent) as spent from public.prize_redemptions group by student_id
) c on c.student_id = t.student_id;

-- Estado de cada paquete. No se guarda: depende de los sellos y del día de hoy.
create view public.class_pack_status with (security_invoker = true) as
select p.id as pack_id,
       p.student_id,
       p.starts_on,
       p.expires_on,
       count(s.slot) as used,
       8 - count(s.slot) as remaining,
       -- Llena manda sobre vencida: ya no quedaba nada por perder.
       case when count(s.slot) = 8 then 'agotada'
            when private.local_date(now()) > p.expires_on then 'vencida'
            else 'activa' end as status
from public.class_packs p
left join public.class_stamps s on s.pack_id = p.id
group by p.id;

-- Rango actual con el nombre según el género, y a cuántos puntos está el siguiente.
create view public.student_ranks with (security_invoker = true) as
select st.id as student_id,
       t.points,
       r.id as rank_id,
       coalesce(own.name, fallback.name) as rank_name,
       r.theme_key,
       r.min_points,
       (select min(n.min_points) from public.ranks n where n.min_points > t.points) as next_min_points
from public.students st
join public.student_totals t on t.student_id = st.id
left join lateral (
    select k.* from public.ranks k where k.min_points <= t.points order by k.min_points desc limit 1
) r on true
left join public.rank_names own on own.rank_id = r.id and own.gender = st.gender
left join public.rank_names fallback on fallback.rank_id = r.id and fallback.gender = 'male';

-- Movimientos de premios con su origen: app, class o adjustment.
create view public.reward_history with (security_invoker = true) as
select r.student_id, r.study_date as awarded_on, 'points'::public.reward_kind as kind,
       r.points::bigint as amount, 'app'::text as origin, null::uuid as manual_reward_id
from public.session_results r where r.points > 0
union all
select w.student_id, private.local_date(w.awarded_at), 'stars', 1, 'app', null
from public.weekly_star_awards w
union all
select p.student_id, p.study_date, 'perfects', 1, 'app', null
from public.perfect_awards p
union all
select m.student_id, m.awarded_on, m.kind, m.amount, m.origin::text, m.id
from public.manual_rewards m;


-- =============================================================================
-- 9. Funciones internas. security definer: corren como el dueño y saltan RLS, así que cada
--    una valida por su cuenta. search_path vacío: nadie puede colarles otra tabla.
-- =============================================================================

create function private.is_admin()
returns boolean
language sql stable security definer
set search_path = ''
as $$ select exists (select 1 from public.admins a where a.id = (select auth.uid())) $$;

-- El alumno que llama, o null si no es alumno o está dado de baja. Se consulta la tabla, no
-- el token: la baja corta el acceso al instante aunque la sesión siga viva.
create function private.my_student_id()
returns uuid
language sql stable security definer
set search_path = ''
as $$
    select s.id from public.students s
    where s.id = (select auth.uid()) and s.deactivated_at is null
$$;

-- Tarjetas que un alumno tiene asignadas y activas.
create function private.effective_cards(p_student_id uuid)
returns table (card_id uuid)
language sql stable security definer
set search_path = ''
as $$
    with recursive lineage as (
        -- cada mazo con todos sus ancestros; distance 0 es él mismo
        select d.id as deck_id, d.id as ancestor_id, d.parent_id, 0 as distance,
               d.archived_at is not null as archived
        from public.decks d
        union all
        select l.deck_id, p.id, p.parent_id, l.distance + 1, p.archived_at is not null
        from lineage l join public.decks p on p.id = l.parent_id
    ),
    deck_rules as (
        -- la regla del ancestro más cercano
        select distinct on (l.deck_id) l.deck_id, a.access
        from lineage l
        join public.deck_assignments a on a.deck_id = l.ancestor_id and a.student_id = p_student_id
        order by l.deck_id, l.distance
    )
    select c.id
    from public.cards c
    left join deck_rules r on r.deck_id = c.deck_id
    left join public.card_assignments ca on ca.card_id = c.id and ca.student_id = p_student_id
    where c.archived_at is null
      and coalesce(ca.access, r.access) = 'included'
      and not exists (select 1 from lineage l where l.deck_id = c.deck_id and l.archived)
$$;

create function private.my_card_ids()
returns setof uuid
language sql stable security definer
set search_path = ''
as $$ select e.card_id from private.effective_cards(private.my_student_id()) e $$;

-- Los mazos de esas tarjetas y sus ancestros, para poder mostrar la ruta completa.
create function private.my_deck_ids()
returns setof uuid
language sql stable security definer
set search_path = ''
as $$
    with recursive mine as (
        select d.id, d.parent_id
        from public.decks d
        where d.id in (select c.deck_id from public.cards c where c.id in (select private.my_card_ids()))
        union
        select d.id, d.parent_id from public.decks d join mine m on d.id = m.parent_id
    )
    select m.id from mine m
$$;

-- Pendientes de hoy, en el orden de buildQueue(): falladas, vencidas y nuevas. Las primeras
-- son de la sesión diaria, hasta completar el tope; el resto, de «Seguir estudiando». Una
-- fallada vuelve al principio, así que conserva su lugar en la diaria.
create function private.study_queue(p_student_id uuid, p_today date)
returns table (
    queue_position integer, card_id uuid, session_kind public.session_kind, status text,
    repetitions integer, lapses integer, interval_days smallint, ease_factor numeric,
    due_on date, last_instance_signature text
)
language sql stable security definer
set search_path = ''
as $$
    with quota as (
        -- lo que falta para el tope: cuentan las resueltas hoy en la sesión diaria
        select coalesce(st.daily_card_limit, cfg.daily_card_limit) - (
                   select count(*)
                   from public.study_answers a join public.study_sessions s on s.id = a.session_id
                   where s.student_id = st.id and s.study_date = p_today
                     and s.kind = 'daily' and a.outcome = 'correct'
               ) as cards_left
        from public.students st cross join public.app_settings cfg
        where st.id = p_student_id
    ),
    pending as (
        select (row_number() over (
                    order by case when p.card_id is null then 2 when p.status = 'review' then 1 else 0 end,
                             p.due_on,
                             -- entre falladas, primero la que se falló antes
                             case when p.repetitions = 0 then last_answer.answered_at end,
                             c.created_at, c.id))::integer as queue_position,
               c.id as card_id,
               coalesce(p.status::text, 'new') as status,
               coalesce(p.repetitions, 0) as repetitions,
               coalesce(p.lapses, 0) as lapses,
               coalesce(p.interval_days, 0::smallint) as interval_days,
               coalesce(p.ease_factor, 2.5) as ease_factor,
               p.due_on,
               last_answer.instance_signature
        from private.effective_cards(p_student_id) e
        join public.cards c on c.id = e.card_id
        left join public.card_progress p on p.card_id = c.id and p.student_id = p_student_id
        left join lateral (
            select a.instance_signature, a.answered_at
            from public.study_answers a
            join public.study_sessions s on s.id = a.session_id
            where a.card_id = c.id and s.student_id = p_student_id
            order by a.answered_at desc
            limit 1
        ) last_answer on true
        where p.card_id is null or p.due_on <= p_today
    )
    select n.queue_position, n.card_id,
           case when n.queue_position <= q.cards_left then 'daily'::public.session_kind else 'extended' end,
           n.status, n.repetitions, n.lapses, n.interval_days, n.ease_factor, n.due_on, n.instance_signature
    from pending n cross join quota q
$$;

-- Bloquea la fila del alumno: todo lo que le suma algo pasa de uno en uno, así que un doble
-- clic o dos pestañas no se pisan.
create function private.lock_active_student(p_student_id uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
    perform 1 from public.students s
    where s.id = p_student_id and s.deactivated_at is null
    for no key update;
    if not found then
        raise exception 'Esta cuenta no puede estudiar.' using errcode = 'insufficient_privilege';
    end if;
end;
$$;

-- Entrega las estrellas que la semana ya merece; devuelve cuántas son nuevas.
create function private.settle_week(p_student_id uuid, p_at timestamptz)
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
    v_today   date := private.local_date(p_at);
    v_monday  date := date_trunc('week', v_today::timestamp)::date;
    v_active  integer;
    v_perfect integer;
    v_new     integer;
begin
    if extract(isodow from v_today) > 5 then
        return 0;
    end if;
    -- Los Perfects dados en clase no cuentan aquí: solo los de perfect_awards.
    select count(*), count(p.session_id) into v_active, v_perfect
    from public.study_days d
    left join public.perfect_awards p on p.student_id = d.student_id and p.study_date = d.study_date
    where d.student_id = p_student_id and d.study_date between v_monday and v_monday + 4;

    insert into public.weekly_star_awards (student_id, milestone, awarded_at)
    select p_student_id, m.milestone, p_at
    from (values ('habit'::public.star_milestone, v_active >= 3),
                 ('constancy'::public.star_milestone, v_active >= 5 or (v_active >= 4 and v_perfect >= 2))
         ) as m (milestone, reached)
    where m.reached
    on conflict do nothing;
    get diagnostics v_new = row_count;
    return v_new;
end;
$$;

-- Registra una respuesta y aplica repaso, puntos, día activo y estrellas. Recibe el alumno
-- y la hora para poder probarla; al navegador solo llega public.submit_answer().
create function private.record_answer(
    p_student_id uuid, p_answer_id uuid, p_card_id uuid,
    p_outcome public.answer_outcome, p_answer_mode public.used_answer_mode,
    p_instance_signature text, p_response text, p_at timestamptz,
    -- accepted = false: ya no estaba pendiente o asignada; no pasa nada.
    out accepted boolean, out points integer, out stars integer, out day_active boolean
)
language plpgsql security definer
set search_path = ''
as $$
declare
    v_today    date := private.local_date(p_at);
    v_card     public.cards;
    v_old      public.card_progress;
    v_kind     public.session_kind;
    v_session  uuid;
    v_owner    uuid;
    v_failed   boolean;
    v_almost   boolean;
    v_interval integer;
    v_solved   integer;
    v_target   integer;
begin
    accepted := false; points := 0; stars := 0; day_active := false;
    if p_answer_id is null or p_outcome is null or p_answer_mode is null then
        raise exception 'Faltan datos de la respuesta.' using errcode = 'invalid_parameter_value';
    end if;
    perform private.lock_active_student(p_student_id);

    -- Reenvío de una respuesta ya guardada (doble clic o conexión cortada).
    select a.points_awarded, s.student_id into points, v_owner
    from public.study_answers a join public.study_sessions s on s.id = a.session_id
    where a.id = p_answer_id;
    if found then
        if v_owner <> p_student_id then
            raise exception 'Identificador de respuesta no válido.' using errcode = 'invalid_parameter_value';
        end if;
        accepted := true;
        day_active := exists (select 1 from public.study_days d
                              where d.student_id = p_student_id and d.study_date = v_today);
        return;
    end if;
    points := 0;

    -- Solo cuentan tarjetas asignadas y pendientes hoy, en cualquiera de las dos sesiones.
    select q.session_kind into v_kind from private.study_queue(p_student_id, v_today) q
    where q.card_id = p_card_id;
    if not found then
        return;
    end if;
    -- La extendida empieza cuando no queda nada de la diaria.
    if v_kind = 'extended' and exists (
        select 1 from private.study_queue(p_student_id, v_today) q where q.session_kind = 'daily'
    ) then
        return;
    end if;
    select c.* into v_card from public.cards c where c.id = p_card_id;
    select p.* into v_old from public.card_progress p
    where p.student_id = p_student_id and p.card_id = p_card_id;

    -- Que nadie cobre como evaluable una tarjeta de autoevaluación, que vale menos.
    if (p_answer_mode <> 'self_grade'
            and (v_card.answer_mode = 'self_grade'
                 or (v_card.answer_mode = 'auto' and v_card.card_type = 'static')))
       or (p_answer_mode = 'input' and v_card.answer_mode = 'multiple_choice') then
        raise exception 'Esa tarjeta no se responde así.' using errcode = 'invalid_parameter_value';
    end if;

    -- Si siguió estudiando sin que la diaria llegara a cerrarse, sus premios no se pierden.
    if v_kind = 'extended' then
        perform private.finish_session(p_student_id, p_at);
    end if;
    select s.id into v_session from public.study_sessions s
    where s.student_id = p_student_id and s.study_date = v_today and s.kind = v_kind and s.completed_at is null;
    if not found then
        insert into public.study_sessions (student_id, kind, started_at) values (p_student_id, v_kind, p_at)
        returning id into v_session;
    end if;

    select coalesce(bool_or(a.outcome = 'incorrect'), false), coalesce(bool_or(a.outcome = 'almost'), false)
    into v_failed, v_almost
    from public.study_answers a join public.study_sessions s on s.id = a.session_id
    where s.student_id = p_student_id and s.study_date = v_today and a.card_id = p_card_id;

    if p_outcome = 'correct' then
        select r.points into points from public.point_rules r
        where r.achievement = case when p_answer_mode = 'self_grade' then 'self_graded'::public.achievement
                                   when v_failed then 'corrected'
                                   when v_almost then 'after_almost'
                                   else 'first_try' end;
        if not found then
            raise exception 'Falta configurar los puntos: ejecuta seed.sql.' using errcode = 'no_data_found';
        end if;
    end if;
    insert into public.study_answers
        (id, session_id, card_id, answered_at, answer_mode, outcome, instance_signature, response, points_awarded)
    values (p_answer_id, v_session, p_card_id, p_at, p_answer_mode, p_outcome,
            coalesce(p_instance_signature, ''), p_response, points);
    accepted := true;

    -- Mismo cálculo que schedule() en srs.js. Un «casi» todavía no califica.
    if p_outcome = 'incorrect' then
        insert into public.card_progress as p (student_id, card_id, due_on)
        values (p_student_id, p_card_id, v_today)
        on conflict (student_id, card_id) do update
            set lapses = p.lapses + (p.repetitions > 0)::integer,
                repetitions = 0, interval_days = 0, due_on = v_today;
    elsif p_outcome = 'correct' then
        v_interval := case coalesce(v_old.repetitions, 0)
            when 0 then 1
            when 1 then 3
            else least(365, greatest(v_old.interval_days + 1, round(v_old.interval_days * v_old.ease_factor)))
        end;
        insert into public.card_progress as p (student_id, card_id, repetitions, interval_days, due_on)
        values (p_student_id, p_card_id, 1, v_interval, v_today + v_interval)
        on conflict (student_id, card_id) do update
            set repetitions = p.repetitions + 1, interval_days = v_interval, due_on = v_today + v_interval;

        -- Día activo por cantidad: 5 evaluables acertadas, o todas si tiene menos.
        if p_answer_mode <> 'self_grade' then
            select count(*) into v_solved
            from public.study_answers a join public.study_sessions s on s.id = a.session_id
            where s.student_id = p_student_id and s.study_date = v_today
              and a.outcome = 'correct' and a.answer_mode <> 'self_grade';
            select least(5, count(*)) into v_target from private.effective_cards(p_student_id);
            if v_solved >= v_target then
                insert into public.study_days (student_id, study_date) values (p_student_id, v_today)
                on conflict do nothing;
                stars := private.settle_week(p_student_id, p_at);
            end if;
        end if;
    end if;

    day_active := exists (select 1 from public.study_days d
                          where d.student_id = p_student_id and d.study_date = v_today);
end;
$$;

-- Cierra la sesión de hoy si de verdad no queda nada pendiente en ella, y reparte los premios.
-- Primero la diaria. La extendida da puntos, pero no Perfect: si no, quien falla en la diaria
-- tendría una segunda oportunidad.
create function private.finish_session(
    p_student_id uuid, p_at timestamptz,
    out completed boolean, out kind public.session_kind, out session_id uuid,
    -- Lo que falta en esa sesión, y lo que queda para «Seguir estudiando».
    out pending_cards integer, out extended_cards integer,
    out graded integer, out evaluable integer, out first_try integer, out corrected integer,
    out points integer, out stars integer, out flawless boolean, out perfect boolean,
    -- null si no subió de rango.
    out rank_up_id smallint
)
language plpgsql security definer
set search_path = ''
as $$
declare
    v_today     date := private.local_date(p_at);
    v_started   timestamptz;
    v_result    public.session_results;
    v_rank      public.ranks;
    v_celebrated integer;
    v_rows      integer;
    v_daily     integer;
begin
    completed := false; graded := 0; evaluable := 0; first_try := 0; corrected := 0;
    points := 0; stars := 0; flawless := false; perfect := false;
    perform private.lock_active_student(p_student_id);

    select count(*) filter (where q.session_kind = 'daily'), count(*) filter (where q.session_kind = 'extended')
    into v_daily, extended_cards from private.study_queue(p_student_id, v_today) q;
    -- Con solo un «casi» no hay nada que cerrar todavía.
    select s.id, s.started_at, s.kind into session_id, v_started, kind from public.study_sessions s
    where s.student_id = p_student_id and s.study_date = v_today and s.completed_at is null
      and exists (select 1 from public.study_answers a where a.session_id = s.id and a.outcome <> 'almost')
    order by s.kind limit 1;
    pending_cards := v_daily + case when finish_session.kind = 'extended' then extended_cards else 0 end;
    if session_id is null or pending_cards > 0 then
        return;
    end if;

    select r.* into v_result from public.session_results r where r.session_id = finish_session.session_id;

    update public.study_sessions s set completed_at = p_at where s.id = finish_session.session_id;
    completed := true;
    graded := v_result.graded;
    evaluable := v_result.evaluable;
    first_try := v_result.first_try;
    corrected := v_result.corrected;
    points := v_result.points;
    flawless := v_result.failures = 0;

    insert into public.study_days (student_id, study_date) values (p_student_id, v_today)
    on conflict do nothing;
    if finish_session.kind = 'daily' and flawless and evaluable > 0 then
        insert into public.perfect_awards (student_id, study_date, session_id)
        values (p_student_id, v_today, finish_session.session_id)
        on conflict do nothing;
        get diagnostics v_rows = row_count;
        perfect := v_rows = 1;
    end if;
    perform private.settle_week(p_student_id, p_at);
    -- Incluye las que cayeron durante la sesión.
    select count(*) into stars from public.weekly_star_awards w
    where w.student_id = p_student_id and w.awarded_at >= v_started;

    -- Subida de rango: se celebra una vez; bajar por una corrección no la repite.
    select k.* into v_rank from public.ranks k
    join public.student_totals t on t.student_id = p_student_id and k.min_points <= t.points
    order by k.min_points desc limit 1;
    select coalesce(c.min_points, (select min(k.min_points) from public.ranks k)) into v_celebrated
    from public.students s left join public.ranks c on c.id = s.celebrated_rank_id
    where s.id = p_student_id;
    if v_rank.min_points > v_celebrated then
        rank_up_id := v_rank.id;
        update public.students s set celebrated_rank_id = v_rank.id where s.id = p_student_id;
    end if;
end;
$$;


-- =============================================================================
-- 10. Funciones públicas (RPC)
-- =============================================================================

-- ---------- Alumno: nunca reciben de quién se trata; lo sacan de la sesión ----------

create function public.get_study_queue()
returns table (
    queue_position integer, card_id uuid, session_kind public.session_kind, status text,
    repetitions integer, lapses integer, interval_days smallint, ease_factor numeric,
    due_on date, last_instance_signature text
)
language sql stable security definer
set search_path = ''
as $$ select q.* from private.study_queue(private.my_student_id(), private.local_date(now())) q $$;

create function public.submit_answer(
    p_answer_id uuid, p_card_id uuid, p_outcome public.answer_outcome,
    p_answer_mode public.used_answer_mode, p_instance_signature text, p_response text default null,
    out accepted boolean, out points integer, out stars integer, out day_active boolean
)
language sql security definer
set search_path = ''
as $$
    select r.accepted, r.points, r.stars, r.day_active
    from private.record_answer(private.my_student_id(), p_answer_id, p_card_id, p_outcome,
                               p_answer_mode, p_instance_signature, p_response, now()) r
$$;

create function public.complete_session(
    out completed boolean, out kind public.session_kind, out session_id uuid,
    -- Lo que falta en esa sesión, y lo que queda para «Seguir estudiando».
    out pending_cards integer, out extended_cards integer,
    out graded integer, out evaluable integer, out first_try integer, out corrected integer,
    out points integer, out stars integer, out flawless boolean, out perfect boolean,
    out rank_up_id smallint
)
language sql security definer
set search_path = ''
as $$ select r.* from private.finish_session(private.my_student_id(), now()) r $$;

-- Equivale a saveIdentity() de storage.js. La foto se sube antes a Storage.
create function public.update_my_profile(p_display_name text, p_avatar_path text default null)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
    v_student uuid := private.my_student_id();
begin
    if v_student is null then
        raise exception 'Esta cuenta no tiene perfil de alumno.' using errcode = 'insufficient_privilege';
    end if;
    if p_avatar_path is not null and not exists (
        select 1 from storage.objects o
        where o.bucket_id = 'avatars' and o.name = p_avatar_path
          and split_part(o.name, '/', 1) = v_student::text
    ) then
        raise exception 'Primero sube la foto a tu carpeta.' using errcode = 'invalid_parameter_value';
    end if;
    update public.students s
    set display_name = btrim(left(btrim(regexp_replace(p_display_name, '\s+', ' ', 'g')), 24)),
        avatar_path = p_avatar_path
    where s.id = v_student;
end;
$$;

-- ---------- Profesor ----------

-- Estrellas, Perfects y puntos a mano. Devuelve el nuevo total de ese premio.
create function public.grant_reward(
    p_reward_id uuid, p_student_id uuid, p_kind public.reward_kind, p_amount integer,
    p_origin public.manual_origin, p_note text default null, p_awarded_on date default null
)
returns bigint
language plpgsql security definer
set search_path = ''
as $$
declare
    v_today date := private.local_date(now());
    v_total bigint;
begin
    if not private.is_admin() then
        raise exception 'Solo el profesor puede otorgar premios.' using errcode = 'insufficient_privilege';
    end if;
    if p_awarded_on > v_today then
        raise exception 'La fecha no puede ser futura.' using errcode = 'invalid_parameter_value';
    end if;
    -- También a un alumno dado de baja: puede hacer falta corregir su historial.
    perform 1 from public.students s where s.id = p_student_id for no key update;
    if not found then
        raise exception 'Ese alumno no existe.' using errcode = 'invalid_parameter_value';
    end if;

    insert into public.manual_rewards (id, student_id, kind, amount, origin, awarded_on)
    values (p_reward_id, p_student_id, p_kind, p_amount, p_origin, coalesce(p_awarded_on, v_today))
    on conflict (id) do nothing;
    if found and btrim(p_note) <> '' then
        insert into public.manual_reward_notes (reward_id, note) values (p_reward_id, btrim(p_note));
    end if;

    select case p_kind when 'points' then t.points when 'stars' then t.stars else t.perfects end
    into v_total from public.student_totals t where t.student_id = p_student_id;
    if v_total < 0 then
        raise exception 'El ajuste dejaría el total en negativo.' using errcode = 'check_violation';
    end if;
    -- No se puede quitar una estrella que ya se canjeó o que todavía no se entrega.
    if p_kind = 'stars' and p_amount < 0
       and (select s.on_card from public.star_cards s where s.student_id = p_student_id) < 0 then
        raise exception 'La tarjetita no tiene tantas estrellas.' using errcode = 'check_violation';
    end if;
    return v_total;
end;
$$;

-- Cambia estrellas de la tarjetita por un premio. Devuelve cuántas le quedan en ella.
create function public.redeem_prize(
    p_redemption_id uuid, p_student_id uuid, p_prize text,
    p_stars_spent integer default 10, p_redeemed_on date default null
)
returns bigint
language plpgsql security definer
set search_path = ''
as $$
declare
    v_today date := private.local_date(now());
    v_left  bigint;
begin
    if not private.is_admin() then
        raise exception 'Solo el profesor puede registrar canjes.' using errcode = 'insufficient_privilege';
    end if;
    if p_redeemed_on > v_today then
        raise exception 'La fecha no puede ser futura.' using errcode = 'invalid_parameter_value';
    end if;
    perform 1 from public.students s where s.id = p_student_id for no key update;
    if not found then
        raise exception 'Ese alumno no existe.' using errcode = 'invalid_parameter_value';
    end if;

    insert into public.prize_redemptions (id, student_id, stars_spent, prize, redeemed_on)
    values (p_redemption_id, p_student_id, p_stars_spent, btrim(p_prize), coalesce(p_redeemed_on, v_today))
    on conflict (id) do nothing;

    select s.on_card into v_left from public.star_cards s where s.student_id = p_student_id;
    if v_left < 0 then
        raise exception 'No le alcanzan las estrellas de la tarjetita. Revisa si falta marcar alguna como entregada.'
            using errcode = 'check_violation';
    end if;
    return v_left;
end;
$$;

-- Recorre N días el vencimiento de todos los paquetes activos hoy (México). Los agotados y
-- vencidos no cambian. Devuelve a cuántos alcanzó; repetir el mismo id no vuelve a sumar.
create function public.extend_active_packs(p_extension_id uuid, p_days integer, p_reason text default null)
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
    v_today date := private.local_date(now());
    v_count integer;
begin
    if not private.is_admin() then
        raise exception 'Solo el profesor puede recorrer vencimientos.' using errcode = 'insufficient_privilege';
    end if;
    if p_days is null or p_days < 1 then
        raise exception 'Indica cuántos días recorrer (1 o más).' using errcode = 'invalid_parameter_value';
    end if;

    insert into public.pack_extensions (id, days, reason)
    values (p_extension_id, p_days, nullif(btrim(p_reason), ''))
    on conflict (id) do nothing;
    if found then
        -- Se bloquean antes de mirar el estado: un octavo sello simultáneo ya se habrá visto.
        perform 1 from public.class_packs p where p.expires_on >= v_today order by p.id for update;

        with moved as (
            update public.class_packs p
            set expires_on = p.expires_on + p_days
            where p.expires_on >= v_today
              and (select count(*) from public.class_stamps s where s.pack_id = p.id) < 8
            returning p.id
        )
        insert into public.pack_extension_packs (extension_id, pack_id)
        select p_extension_id, m.id from moved m;
    end if;

    select count(*) into v_count from public.pack_extension_packs x where x.extension_id = p_extension_id;
    return v_count;
end;
$$;

-- Guarda una tarjeta con sus variables, restricciones, distractores y etiquetas, o nada.
-- Usa los nombres de createTemplate() de storage.js; constraints y distractors llegan ya
-- separados en listas (splitList) y el mazo como deckId. Es security invoker: quien decide
-- es RLS, y un alumno no puede escribir en estas tablas.
create function public.save_card(p_card jsonb)
returns uuid
language plpgsql security invoker
set search_path = ''
as $$
declare
    v_id uuid := coalesce((p_card ->> 'id')::uuid, gen_random_uuid());
begin
    -- Antes que la tarjeta: así puede pasar de dinámica a estática.
    delete from public.card_variables v where v.card_id = v_id;
    delete from public.card_constraints r where r.card_id = v_id;
    delete from public.card_distractors d where d.card_id = v_id;
    delete from public.card_tags t where t.card_id = v_id;

    insert into public.cards as c
        (id, deck_id, card_type, front, back_mode, back, show_decimal_hint, require_integer_result,
         answer_mode, answer_value, require_simplified)
    values (
        v_id,
        (p_card ->> 'deckId')::uuid,
        (p_card ->> 'type')::public.card_type,
        p_card ->> 'front',
        (p_card ->> 'backMode')::public.back_mode,
        nullif(p_card ->> 'back', ''),
        coalesce((p_card ->> 'showDecimalHint')::boolean, false),
        coalesce((p_card ->> 'requireIntegerResult')::boolean, false),
        coalesce((p_card ->> 'answerMode')::public.card_answer_mode, 'auto'),
        nullif(p_card ->> 'answerValue', ''),
        coalesce((p_card ->> 'requireSimplified')::boolean, true)
    )
    on conflict (id) do update
        set deck_id = excluded.deck_id, card_type = excluded.card_type, front = excluded.front,
            back_mode = excluded.back_mode, back = excluded.back,
            show_decimal_hint = excluded.show_decimal_hint,
            require_integer_result = excluded.require_integer_result,
            answer_mode = excluded.answer_mode, answer_value = excluded.answer_value,
            require_simplified = excluded.require_simplified;

    insert into public.card_variables
        (card_id, name, position, var_type, exclude_zero, min_value, max_value, step, decimals,
         num_min, num_max, den_min, den_max, expression)
    select v_id, v.item ->> 'name', v.n - 1, (v.item ->> 'type')::public.variable_type,
           coalesce((v.item ->> 'excludeZero')::boolean, false),
           (v.item ->> 'min')::numeric, (v.item ->> 'max')::numeric,
           -- El motor acepta un paso vacío y lo toma como 1.
           case when v.item ->> 'type' = 'int' then coalesce(nullif(v.item ->> 'step', ''), '1')::integer end,
           (v.item ->> 'decimals')::smallint,
           (v.item ->> 'numMin')::integer, (v.item ->> 'numMax')::integer,
           (v.item ->> 'denMin')::integer, (v.item ->> 'denMax')::integer,
           v.item ->> 'expr'
    from jsonb_array_elements(coalesce(p_card -> 'variables', '[]')) with ordinality as v (item, n);

    insert into public.card_constraints (card_id, position, expression)
    select v_id, r.n - 1, r.item
    from jsonb_array_elements_text(coalesce(p_card -> 'constraints', '[]')) with ordinality as r (item, n);

    insert into public.card_distractors (card_id, position, content)
    select v_id, d.n - 1, d.item
    from jsonb_array_elements_text(coalesce(p_card -> 'distractors', '[]')) with ordinality as d (item, n);

    insert into public.tags (name)
    select distinct t.name from jsonb_array_elements_text(coalesce(p_card -> 'tags', '[]')) as t (name)
    on conflict (name) do nothing;
    insert into public.card_tags (card_id, tag_id)
    select v_id, t.id from public.tags t
    where t.name in (select jsonb_array_elements_text(coalesce(p_card -> 'tags', '[]')));

    return v_id;
end;
$$;


-- =============================================================================
-- 11. Row Level Security
--
-- Sin política = prohibido. (select f()) hace que PostgreSQL calcule f una vez por consulta
-- y no una vez por fila.
-- =============================================================================

alter table public.admins              enable row level security;
alter table public.rank_themes         enable row level security;
alter table public.ranks               enable row level security;
alter table public.rank_names          enable row level security;
alter table public.students            enable row level security;
alter table public.app_settings        enable row level security;
alter table public.decks               enable row level security;
alter table public.cards               enable row level security;
alter table public.card_variables      enable row level security;
alter table public.card_constraints    enable row level security;
alter table public.card_distractors    enable row level security;
alter table public.tags                enable row level security;
alter table public.card_tags           enable row level security;
alter table public.deck_assignments    enable row level security;
alter table public.card_assignments    enable row level security;
alter table public.card_progress       enable row level security;
alter table public.point_rules         enable row level security;
alter table public.study_sessions      enable row level security;
alter table public.study_answers       enable row level security;
alter table public.study_days          enable row level security;
alter table public.perfect_awards      enable row level security;
alter table public.weekly_star_awards  enable row level security;
alter table public.manual_rewards      enable row level security;
alter table public.manual_reward_notes enable row level security;
alter table public.prize_redemptions   enable row level security;
alter table public.class_packs         enable row level security;
alter table public.class_stamps        enable row level security;
alter table public.pack_extensions     enable row level security;
alter table public.pack_extension_packs enable row level security;

-- ---------- Profesor ----------

create policy admins_read_self on public.admins for select to authenticated
    using (id = (select auth.uid()));

-- Catálogo, contenido, asignaciones y paquetes de clases: control total.
create policy admin_all on public.rank_themes for all to authenticated
    using ((select private.is_admin())) with check ((select private.is_admin()));
create policy admin_all on public.ranks for all to authenticated
    using ((select private.is_admin())) with check ((select private.is_admin()));
create policy admin_all on public.rank_names for all to authenticated
    using ((select private.is_admin())) with check ((select private.is_admin()));
create policy admin_all on public.decks for all to authenticated
    using ((select private.is_admin())) with check ((select private.is_admin()));
create policy admin_all on public.cards for all to authenticated
    using ((select private.is_admin())) with check ((select private.is_admin()));
create policy admin_all on public.card_variables for all to authenticated
    using ((select private.is_admin())) with check ((select private.is_admin()));
create policy admin_all on public.card_constraints for all to authenticated
    using ((select private.is_admin())) with check ((select private.is_admin()));
create policy admin_all on public.card_distractors for all to authenticated
    using ((select private.is_admin())) with check ((select private.is_admin()));
create policy admin_all on public.tags for all to authenticated
    using ((select private.is_admin())) with check ((select private.is_admin()));
create policy admin_all on public.card_tags for all to authenticated
    using ((select private.is_admin())) with check ((select private.is_admin()));
create policy admin_all on public.deck_assignments for all to authenticated
    using ((select private.is_admin())) with check ((select private.is_admin()));
create policy admin_all on public.card_assignments for all to authenticated
    using ((select private.is_admin())) with check ((select private.is_admin()));
create policy admin_all on public.class_packs for all to authenticated
    using ((select private.is_admin())) with check ((select private.is_admin()));
create policy admin_all on public.class_stamps for all to authenticated
    using ((select private.is_admin())) with check ((select private.is_admin()));

-- Puntajes: cambiar valores, no inventar logros que el código no conoce.
create policy admin_update on public.point_rules for update to authenticated
    using ((select private.is_admin())) with check ((select private.is_admin()));

create policy admin_update on public.app_settings for update to authenticated
    using ((select private.is_admin())) with check ((select private.is_admin()));

-- Alumnos: leer y editar. Alta, usuario y baja tocan Auth: van por el servidor.
create policy admin_read on public.students for select to authenticated
    using ((select private.is_admin()));
create policy admin_update on public.students for update to authenticated
    using ((select private.is_admin())) with check ((select private.is_admin()));

-- El historial de recorridos lo escribe extend_active_packs().
create policy admin_read on public.pack_extensions for select to authenticated
    using ((select private.is_admin()));
create policy admin_read on public.pack_extension_packs for select to authenticated
    using ((select private.is_admin()));

-- Progreso y premios: solo lectura. Se corrigen con grant_reward().
create policy admin_read on public.card_progress for select to authenticated
    using ((select private.is_admin()));
create policy admin_read on public.study_sessions for select to authenticated
    using ((select private.is_admin()));
create policy admin_read on public.study_answers for select to authenticated
    using ((select private.is_admin()));
create policy admin_read on public.study_days for select to authenticated
    using ((select private.is_admin()));
create policy admin_read on public.perfect_awards for select to authenticated
    using ((select private.is_admin()));
create policy admin_read on public.weekly_star_awards for select to authenticated
    using ((select private.is_admin()));
create policy admin_read on public.manual_rewards for select to authenticated
    using ((select private.is_admin()));
create policy admin_read on public.manual_reward_notes for select to authenticated
    using ((select private.is_admin()));
create policy admin_read on public.prize_redemptions for select to authenticated
    using ((select private.is_admin()));
-- Marcar estrellas como entregadas (o deshacerlo) y borrar un canje mal capturado.
create policy admin_deliver on public.weekly_star_awards for update to authenticated
    using ((select private.is_admin())) with check ((select private.is_admin()));
create policy admin_delete on public.prize_redemptions for delete to authenticated
    using ((select private.is_admin()));

-- ---------- Alumno: solo lectura, y solo de lo suyo ----------

create policy student_read_self on public.students for select to authenticated
    using (id = (select private.my_student_id()));

-- Rangos, puntajes y ajustes no tienen datos de nadie.
create policy anyone_reads on public.app_settings for select to authenticated using (true);
create policy anyone_reads on public.point_rules for select to authenticated using (true);
create policy anyone_reads on public.rank_themes for select to authenticated using (true);
create policy anyone_reads on public.ranks for select to authenticated using (true);
create policy anyone_reads on public.rank_names for select to authenticated using (true);

create policy student_read_assigned on public.decks for select to authenticated
    using (id in (select private.my_deck_ids()));
create policy student_read_assigned on public.cards for select to authenticated
    using (id in (select private.my_card_ids()));
create policy student_read_assigned on public.card_variables for select to authenticated
    using (card_id in (select private.my_card_ids()));
create policy student_read_assigned on public.card_constraints for select to authenticated
    using (card_id in (select private.my_card_ids()));
create policy student_read_assigned on public.card_distractors for select to authenticated
    using (card_id in (select private.my_card_ids()));

create policy student_read_own on public.card_progress for select to authenticated
    using (student_id = (select private.my_student_id()));
create policy student_read_own on public.study_sessions for select to authenticated
    using (student_id = (select private.my_student_id()));
create policy student_read_own on public.study_answers for select to authenticated
    using (session_id in (select s.id from public.study_sessions s
                          where s.student_id = (select private.my_student_id())));
create policy student_read_own on public.study_days for select to authenticated
    using (student_id = (select private.my_student_id()));
create policy student_read_own on public.perfect_awards for select to authenticated
    using (student_id = (select private.my_student_id()));
create policy student_read_own on public.weekly_star_awards for select to authenticated
    using (student_id = (select private.my_student_id()));
create policy student_read_own on public.manual_rewards for select to authenticated
    using (student_id = (select private.my_student_id()));
create policy student_read_own on public.prize_redemptions for select to authenticated
    using (student_id = (select private.my_student_id()));
create policy student_read_own on public.class_packs for select to authenticated
    using (student_id = (select private.my_student_id()));
create policy student_read_own on public.class_stamps for select to authenticated
    using (pack_id in (select p.id from public.class_packs p
                       where p.student_id = (select private.my_student_id())));


-- =============================================================================
-- 12. Permisos
--
-- Se parte de cero y se concede lo justo: los proyectos nuevos de Supabase no exponen las
-- tablas solos y los antiguos conceden de más. «anon» (sin sesión) no puede leer nada.
-- =============================================================================

revoke all on all tables    in schema public  from public, anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;
revoke all on function
    public.get_study_queue(),
    public.submit_answer(uuid, uuid, public.answer_outcome, public.used_answer_mode, text, text),
    public.complete_session(),
    public.update_my_profile(text, text),
    public.grant_reward(uuid, uuid, public.reward_kind, integer, public.manual_origin, text, date),
    public.redeem_prize(uuid, uuid, text, integer, date),
    public.extend_active_packs(uuid, integer, text),
    public.save_card(jsonb)
from public, anon;

grant usage on schema public to authenticated, service_role;
grant select on all tables in schema public to authenticated;
-- Estas escrituras las filtra RLS: solo pasan las del profesor.
grant insert, update, delete on
    public.rank_themes, public.ranks, public.rank_names,
    public.decks, public.cards, public.card_variables, public.card_constraints,
    public.card_distractors, public.tags, public.card_tags,
    public.deck_assignments, public.card_assignments,
    public.class_packs, public.class_stamps
to authenticated;
-- Por columnas: ni usuario ni baja se cambian desde el navegador.
grant update (display_name, gender, avatar_path, daily_card_limit) on public.students to authenticated;
grant update (points) on public.point_rules to authenticated;
grant update (daily_card_limit, class_pack_days) on public.app_settings to authenticated;
-- De una estrella solo se puede tocar la entrega, no de quién es ni cuándo se ganó.
grant update (delivered_at) on public.weekly_star_awards to authenticated;
grant delete on public.prize_redemptions to authenticated;

grant execute on function
    public.get_study_queue(),
    public.submit_answer(uuid, uuid, public.answer_outcome, public.used_answer_mode, text, text),
    public.complete_session(),
    public.update_my_profile(text, text),
    public.grant_reward(uuid, uuid, public.reward_kind, integer, public.manual_origin, text, date),
    public.redeem_prize(uuid, uuid, text, integer, date),
    public.extend_active_packs(uuid, integer, text),
    public.save_card(jsonb)
to authenticated;

-- Las políticas y vistas se evalúan con los permisos de quien consulta: necesitan llamar a
-- estas cinco. Las que reciben un alumno como parámetro quedan cerradas.
grant usage on schema private to authenticated, service_role;
grant execute on function
    private.is_admin(), private.my_student_id(), private.my_card_ids(), private.my_deck_ids(),
    private.local_date(timestamptz)
to authenticated, service_role;

-- El servidor (alta, reset, baja, importación).
grant select, insert, update, delete on all tables in schema public to service_role;


-- =============================================================================
-- 13. Storage: fotos de menores, en un bucket privado
--
-- Ruta: <id del alumno>/<uuid>.webp. Cada foto nueva es otro archivo: no hay UPDATE.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 204800, array['image/webp', 'image/jpeg'])
on conflict (id) do update
    set public = excluded.public, file_size_limit = excluded.file_size_limit,
        allowed_mime_types = excluded.allowed_mime_types;

create policy avatars_read on storage.objects for select to authenticated
    using (bucket_id = 'avatars'
           and ((select private.is_admin())
                or (storage.foldername(name))[1] = (select private.my_student_id())::text));

create policy avatars_insert on storage.objects for insert to authenticated
    with check (bucket_id = 'avatars'
                and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(webp|jpg)$'
                and ((select private.is_admin())
                     or (storage.foldername(name))[1] = (select private.my_student_id())::text));

create policy avatars_delete on storage.objects for delete to authenticated
    using (bucket_id = 'avatars'
           and ((select private.is_admin())
                or (storage.foldername(name))[1] = (select private.my_student_id())::text));
