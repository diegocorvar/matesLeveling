-- =============================================================================
-- Logros del Grimorio Arcano
--
-- Insignias: no dan puntos ni estrellas y no cambian la repetición espaciada. La regla exacta de
-- cada una está en «Logros» de supabase/DESIGN.md.
--
--   1. Catálogo y desbloqueos
--   2. Catálogo inicial
--   3. Un dato del historial que faltaba
--   4. Evaluación
--   5. Disparadores
--   6. Lo que ve el alumno
--   7. Row Level Security
--   8. Permisos
--   9. Lo que ya se había ganado
-- =============================================================================

create type public.achievement_rarity as enum ('common', 'rare', 'epic', 'legendary');


-- =============================================================================
-- 1. Catálogo y desbloqueos
-- =============================================================================

-- Aparte, porque el nombre y el orden dependen de la categoría y no del logro.
create table public.achievement_categories (
    key        text primary key check (key ~ '^[a-z][a-z_]{1,30}$'),
    title      text not null unique check (title = btrim(title) and title <> ''),
    sort_order smallint not null unique
);

create table public.achievements (
    key          text primary key check (key ~ '^[a-z][a-z0-9_]{1,40}$'),
    category_key text not null references public.achievement_categories (key) on update cascade,
    title        text not null unique check (title = btrim(title) and title <> ''),
    description  text not null check (btrim(description) <> '' and char_length(description) <= 200),
    rarity       public.achievement_rarity not null,
    -- Qué emblema pinta achievement-emblems.js.
    icon_key     text not null check (icon_key ~ '^[a-z][a-z0-9_]{1,30}$'),
    -- El alumno no ve su nombre ni su condición hasta desbloquearlo.
    is_secret    boolean not null default false,
    sort_order   smallint not null,
    is_active    boolean not null default true
);
create index achievements_category_idx on public.achievements (category_key);

-- Destino de la llave foránea compuesta: la sesión que lo disparó es de ese alumno.
alter table public.study_sessions add constraint study_sessions_id_student_key unique (id, student_id);

-- La llave impide desbloquear dos veces, aunque lleguen dos pestañas a la vez. Un logro no se
-- retira: corregir un premio no borra la insignia.
create table public.student_achievements (
    student_id        uuid not null references public.students (id) on delete cascade,
    achievement_key   text not null references public.achievements (key) on update cascade,
    -- Cuándo se cumplió la condición, no cuándo se evaluó.
    unlocked_at       timestamptz not null default now(),
    -- null en los que no salen de una sesión, como un canje o un sello.
    source_session_id uuid,
    primary key (student_id, achievement_key),
    foreign key (source_session_id, student_id) references public.study_sessions (id, student_id)
        on delete set null (source_session_id)
);
create index student_achievements_key_idx on public.student_achievements (achievement_key);
create index student_achievements_session_idx on public.student_achievements (source_session_id);


-- =============================================================================
-- 2. Catálogo inicial. Sin pisar lo que ya esté.
-- =============================================================================

insert into public.achievement_categories (key, title, sort_order)
values ('racha', 'Racha', 1),
       ('constancia', 'Constancia', 2),
       ('superacion', 'Superación', 3),
       ('maestria', 'Maestría', 4),
       ('taller', 'Taller', 5),
       ('rango', 'Rango', 6),
       ('secreto', 'Secreto', 7)
on conflict (key) do nothing;

insert into public.achievements (key, category_key, title, description, rarity, icon_key, is_secret, sort_order)
values
    ('pentasello', 'racha', 'Pentasello',
     'Acierta 5 seguidas a la primera en una sesión, sin fallos ni «casi».', 'rare', 'five_seals', false, 1),
    ('folio_intacto', 'racha', 'Folio intacto',
     'Termina sin fallos una sesión diaria de 10 tarjetas, o de tu tope si es de 5 a 9.', 'rare', 'clean_page', false, 2),
    ('tinta_dorada', 'racha', 'Tinta dorada',
     'Gana 5 Perfects en la app. Los de clase no cuentan.', 'epic', 'gold_ink', false, 3),
    ('ciclo_inquebrantable', 'constancia', 'Ciclo inquebrantable',
     'Logra 5 días activos, de lunes a viernes, y las 2 estrellas de esa semana.', 'epic', 'cycle', false, 4),
    ('llama_perenne', 'constancia', 'Llama perenne',
     'Gana al menos una estrella en la app 3 semanas seguidas.', 'legendary', 'flame', false, 5),
    ('mas_alla_del_margen', 'constancia', 'Más allá del margen',
     'Termina una sesión de «Seguir estudiando».', 'common', 'margin', false, 6),
    ('mente_del_alba', 'constancia', 'Mente del alba',
     'Termina la sesión diaria antes de las 11 de la mañana.', 'common', 'sunrise', false, 7),
    ('fenix_del_abaco', 'superacion', 'Fénix del ábaco',
     'Termina una sesión en la que fallaste alguna tarjeta y corrígelas todas.', 'rare', 'phoenix', false, 8),
    ('nudo_desatado', 'superacion', 'Nudo desatado',
     'Acierta una tarjeta que habías fallado 2 veces o más en días anteriores.', 'epic', 'knot', false, 9),
    ('retorno_al_grimorio', 'superacion', 'Retorno al grimorio',
     'Vuelve después de 7 días o más sin un día activo y termina una sesión.', 'common', 'return', false, 10),
    ('runa_grabada', 'maestria', 'Runa grabada',
     'Lleva una tarjeta hasta que no toque repasarla en 21 días o más.', 'rare', 'rune', false, 11),
    ('memoria_ancestral', 'maestria', 'Memoria ancestral',
     'Acierta un repaso que llevabas 30 días o más sin ver.', 'legendary', 'hourglass', false, 12),
    ('pluma_del_maestro', 'taller', 'Pluma del maestro',
     'Recibe tu primer Perfect en clase.', 'common', 'quill', false, 13),
    ('cosecha_de_estrellas', 'taller', 'Cosecha de estrellas',
     'Canjea tus estrellas por un premio por primera vez.', 'common', 'harvest', false, 14),
    ('octavo_sello', 'taller', 'Octavo sello',
     'Completa las 8 clases de un paquete.', 'rare', 'eighth_seal', false, 15),
    ('trono_del_cero_al_infinito', 'rango', 'Trono del cero al infinito',
     'Alcanza el rango más alto del Grimorio.', 'legendary', 'throne', false, 16),
    ('alquimista_mixto', 'secreto', 'Alquimista mixto',
     'Acierta tarjetas de 3 mazos distintos en una misma semana.', 'rare', 'alembic', true, 17)
on conflict (key) do nothing;


-- =============================================================================
-- 3. En qué estado estaba la tarjeta al responderla
--
-- Sin esto no se sabe si un acierto de hace un mes fue un repaso. Es un hecho de ese momento, como
-- points_awarded. null = tarjeta nueva, o respuesta anterior a esta columna.
-- =============================================================================

alter table public.study_answers add column prior_status public.srs_status;

-- record_answer() guarda la respuesta antes de mover el progreso: aquí todavía es el de antes.
create function private.remember_prior_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    select p.status into new.prior_status
    from public.card_progress p
    join public.study_sessions s on s.student_id = p.student_id
    where s.id = new.session_id and p.card_id = new.card_id;
    return new;
end;
$$;

create trigger study_answers_prior_status
    before insert on public.study_answers
    for each row execute function private.remember_prior_status();


-- =============================================================================
-- 4. Evaluación
--
-- Todo sale del historial guardado, así que sirve igual hoy que sobre lo que ya había. Devuelve,
-- por cada logro cumplido, la primera vez que se cumplió. Los días son de Ciudad de México
-- (study_date y week_start ya lo son).
-- =============================================================================

create function private.achievement_evidence(p_student_id uuid)
returns table (achievement_key text, earned_at timestamptz, session_id uuid)
language sql stable security definer
set search_path = ''
as $$
    with answers as materialized (
        select a.id, a.session_id, a.card_id, a.answered_at, a.answer_mode, a.outcome, a.is_step,
               a.points_awarded, a.prior_status, s.study_date, c.deck_id,
               -- antes, ese mismo día, hubo un fallo o un «casi» con esta tarjeta
               coalesce(bool_or(a.outcome <> 'correct') over today, false) as tried_today,
               coalesce(bool_or(a.outcome = 'incorrect') over today, false) as failed_today,
               -- en días anteriores
               count(*) filter (where a.outcome = 'incorrect') over before_today as failed_before,
               max(s.study_date) over before_today as seen_on
        from public.study_answers a
        join public.study_sessions s on s.id = a.session_id
        join public.cards c on c.id = a.card_id
        where s.student_id = p_student_id
        window today as (partition by a.card_id, s.study_date order by a.answered_at, a.id
                         rows between unbounded preceding and 1 preceding),
               before_today as (partition by a.card_id order by s.study_date
                                range between unbounded preceding and interval '1 day' preceding)
    ),
    sessions as materialized (
        select s.id, s.kind, s.study_date, s.completed_at,
               count(distinct a.card_id) filter (where a.outcome = 'correct') as solved,
               count(a.id) filter (where a.outcome = 'incorrect') as failures
        from public.study_sessions s
        left join answers a on a.session_id = s.id
        where s.student_id = p_student_id and s.completed_at is not null
        group by s.id
    ),
    -- Con qué quedó calificada cada tarjeta cada día, y cuándo fue la siguiente vez.
    graded as (
        select a.card_id, a.study_date, (array_agg(a.outcome order by a.answered_at desc))[1] as last_outcome,
               lead(a.study_date) over (partition by a.card_id order by a.study_date) as next_date
        from answers a
        where a.outcome <> 'almost'
        group by a.card_id, a.study_date
    ),
    -- Para «folio intacto»: 10, o el tope del alumno si va de 5 a 9.
    target as (
        select case when t.card_limit >= 5 then least(10, t.card_limit) else 10 end as cards
        from (select coalesce(st.daily_card_limit, g.daily_card_limit) as card_limit
              from public.students st cross join public.app_settings g
              where st.id = p_student_id) t
    ),
    stars as (
        select w.week_start, count(*) as total, min(w.awarded_at) as first_at, max(w.awarded_at) as last_at
        from public.weekly_star_awards w
        where w.student_id = p_student_id
        group by w.week_start
    )

    -- 5 aciertos al primer intento sin fallo ni «casi» en medio. Un segundo paso o una
    -- autoevaluación acertada no suman ni rompen.
    (select 'pentasello', k.answered_at, k.session_id
     from (select h.session_id, h.answered_at,
                  row_number() over (partition by h.session_id, h.breaks order by h.answered_at, h.id) as n
           from (select a.id, a.session_id, a.answered_at,
                        a.outcome = 'correct' and not a.is_step and not a.tried_today
                            and a.answer_mode <> 'self_grade' as hit,
                        count(*) filter (where a.outcome <> 'correct')
                            over (partition by a.session_id order by a.answered_at, a.id) as breaks
                 from answers a) h
           where h.hit) k
     where k.n = 5
     order by k.answered_at limit 1)

    union all
    -- Como el Perfect: un fallo en una diaria anterior del mismo día también cuenta.
    (select 'folio_intacto', s.completed_at, s.id
     from sessions s cross join target t
     where s.kind = 'daily' and s.solved >= t.cards
       and not exists (
           select 1 from public.study_sessions d
           join public.study_answers a on a.session_id = d.id
           where d.student_id = p_student_id and d.study_date = s.study_date and d.kind = 'daily'
             and a.outcome = 'incorrect' and a.answered_at <= s.completed_at)
     order by s.completed_at limit 1)

    union all
    (select 'tinta_dorada', coalesce(s.completed_at, s.started_at), s.id
     from (select p.session_id, row_number() over (order by p.study_date) as n
           from public.perfect_awards p where p.student_id = p_student_id) x
     join public.study_sessions s on s.id = x.session_id
     where x.n = 5)

    union all
    (select 'ciclo_inquebrantable',
            greatest(w.last_at, (d.last_day + time '12:00') at time zone 'America/Mexico_City'), null::uuid
     from (select date_trunc('week', x.study_date::timestamp)::date as week_start, max(x.study_date) as last_day
           from public.study_days x
           where x.student_id = p_student_id and extract(isodow from x.study_date) <= 5
           group by 1
           having count(*) = 5) d
     join stars w on w.week_start = d.week_start and w.total = 2
     order by d.week_start limit 1)

    union all
    -- Semanas seguidas: al restarles su posición, las consecutivas dan la misma fecha.
    (select 'llama_perenne', r.first_at, null::uuid
     from (select i.first_at, row_number() over (partition by i.island order by i.week_start) as n
           from (select w.week_start, w.first_at,
                        w.week_start - 7 * (row_number() over (order by w.week_start))::integer as island
                 from stars w) i) r
     where r.n = 3
     order by r.first_at limit 1)

    union all
    (select 'mas_alla_del_margen', s.completed_at, s.id
     from sessions s where s.kind = 'extended'
     order by s.completed_at limit 1)

    union all
    (select 'mente_del_alba', s.completed_at, s.id
     from sessions s
     where s.kind = 'daily' and (s.completed_at at time zone 'America/Mexico_City')::time < time '11:00'
     order by s.completed_at limit 1)

    union all
    (select 'fenix_del_abaco', s.completed_at, s.id
     from sessions s
     where s.failures > 0
       and not exists (
           select 1 from public.study_answers f
           where f.session_id = s.id and f.outcome = 'incorrect'
             and not exists (
                 select 1 from public.study_answers r
                 where r.session_id = s.id and r.card_id = f.card_id and r.outcome = 'correct'
                   and r.answered_at > f.answered_at))
     order by s.completed_at limit 1)

    union all
    (select 'nudo_desatado', a.answered_at, a.session_id
     from answers a
     where a.outcome = 'correct' and a.failed_before >= 2
     order by a.answered_at limit 1)

    union all
    -- 7 días seguidos sin día activo antes del de la sesión, y alguno anterior a esos.
    (select 'retorno_al_grimorio', s.completed_at, s.id
     from sessions s
     where exists (select 1 from public.study_days d
                   where d.student_id = p_student_id and d.study_date < s.study_date - 7)
       and not exists (select 1 from public.study_days d
                       where d.student_id = p_student_id
                         and d.study_date between s.study_date - 7 and s.study_date - 1)
     order by s.completed_at limit 1)

    union all
    (select 'runa_grabada', coalesce(x.answered_at, now()), x.session_id
     from public.card_progress p
     left join lateral (
         select a.answered_at, a.session_id from answers a
         where a.card_id = p.card_id and a.outcome = 'correct'
         order by a.answered_at desc limit 1
     ) x on true
     where p.student_id = p_student_id and p.interval_days >= 21
     order by 2 limit 1)

    union all
    -- Las respuestas sin prior_status son anteriores a la columna: entonces una tarjeta estaba en
    -- repaso si lo último que se calificó fue un acierto.
    (select 'memoria_ancestral', a.answered_at, a.session_id
     from answers a
     -- el último día calificado antes de este
     left join graded g on g.card_id = a.card_id and g.study_date < a.study_date
         and (g.next_date is null or g.next_date >= a.study_date)
     where a.outcome = 'correct' and not a.failed_today and a.study_date - a.seen_on >= 30
       and (a.prior_status = 'review' or (a.prior_status is null and g.last_outcome = 'correct'))
     order by a.answered_at limit 1)

    union all
    (select 'pluma_del_maestro', m.created_at, null::uuid
     from public.manual_rewards m
     where m.student_id = p_student_id and m.kind = 'perfects' and m.origin = 'class'
     order by m.created_at limit 1)

    union all
    (select 'cosecha_de_estrellas', r.created_at, null::uuid
     from public.prize_redemptions r
     where r.student_id = p_student_id
     order by r.created_at limit 1)

    union all
    -- Los sellos no guardan cuándo se pusieron: la fecha es la de la última clase.
    (select 'octavo_sello',
            coalesce((max(t.attended_on) + time '12:00') at time zone 'America/Mexico_City', now()), null::uuid
     from public.class_pack_status p
     join public.class_stamps t on t.pack_id = p.pack_id
     where p.student_id = p_student_id and p.status = 'agotada'
     group by p.pack_id
     order by 2 limit 1)

    union all
    -- El día que los puntos acumulados llegaron al umbral más alto, si hoy lo siguen alcanzando.
    (select 'trono_del_cero_al_infinito', l.at, l.session_id
     from (select x.at, x.session_id,
                  sum(x.points) over (order by x.at) as running,
                  sum(x.points) over () as total
           from (select a.answered_at as at, a.points_awarded::bigint as points, a.session_id
                 from answers a where a.points_awarded > 0
                 union all
                 select m.created_at, m.amount, null
                 from public.manual_rewards m
                 where m.student_id = p_student_id and m.kind = 'points') x) l
     cross join (select max(k.min_points) as points from public.ranks k) top
     where top.points > 0 and l.running >= top.points and l.total >= top.points
     order by l.at limit 1)

    union all
    -- El mazo es el que tiene la tarjeta, sea raíz o sub-mazo.
    (select 'alquimista_mixto', y.answered_at, y.session_id
     from (select f.answered_at, f.session_id,
                  row_number() over (partition by f.week order by f.answered_at) as n
           from (select distinct on (date_trunc('week', a.study_date::timestamp), a.deck_id)
                        date_trunc('week', a.study_date::timestamp) as week, a.answered_at, a.session_id
                 from answers a
                 where a.outcome = 'correct'
                 order by date_trunc('week', a.study_date::timestamp), a.deck_id, a.answered_at) f) y
     where y.n = 3
     order by y.answered_at limit 1)
$$;

-- Desbloquea lo que ya se cumpla y devuelve solo las llaves nuevas. Bloquea la fila del alumno,
-- como todo lo que le suma algo; no exige que siga activo, porque el profesor puede corregir el
-- historial de alguien dado de baja.
create function private.evaluate_achievements(p_student_id uuid)
returns setof text
language plpgsql security definer
set search_path = ''
as $$
begin
    perform 1 from public.students s where s.id = p_student_id for no key update;
    if not found then
        return;
    end if;
    return query
        insert into public.student_achievements as u (student_id, achievement_key, unlocked_at, source_session_id)
        select p_student_id, e.achievement_key, least(e.earned_at, now()), e.session_id
        from private.achievement_evidence(p_student_id) e
        join public.achievements a on a.key = e.achievement_key and a.is_active
        on conflict (student_id, achievement_key) do nothing
        returning u.achievement_key;
end;
$$;


-- =============================================================================
-- 5. Disparadores
-- =============================================================================

-- Al cerrar la sesión. Es la misma función de antes y además devuelve los logros nuevos.
drop function public.complete_session();
create function public.complete_session(
    out completed boolean, out kind public.session_kind, out session_id uuid,
    -- Lo que falta en esa sesión, y lo que queda para «Seguir estudiando».
    out pending_cards integer, out extended_cards integer,
    out graded integer, out evaluable integer, out first_try integer, out corrected integer,
    out points integer, out stars integer, out flawless boolean, out perfect boolean,
    out rank_up_id smallint,
    -- Los que se desbloquearon con este cierre, listos para mostrar.
    out new_achievements jsonb
)
language plpgsql security definer
set search_path = ''
as $$
declare
    v_student uuid := private.my_student_id();
    v_new     text[];
begin
    select r.completed, r.kind, r.session_id, r.pending_cards, r.extended_cards, r.graded, r.evaluable,
           r.first_try, r.corrected, r.points, r.stars, r.flawless, r.perfect, r.rank_up_id
    into completed, kind, session_id, pending_cards, extended_cards, graded, evaluable,
         first_try, corrected, points, stars, flawless, perfect, rank_up_id
    from private.finish_session(v_student, now()) r;

    new_achievements := '[]';
    if completed then
        select array_agg(n.key) into v_new from private.evaluate_achievements(v_student) as n (key);
        select coalesce(jsonb_agg(jsonb_build_object('key', a.key, 'title', a.title, 'description', a.description,
                                                     'rarity', a.rarity, 'icon_key', a.icon_key)
                                  order by a.sort_order), '[]')
        into new_achievements
        from public.achievements a
        where a.key = any (v_new);
    end if;
end;
$$;

-- Lo que hace el profesor se refleja al momento: premios a mano, canjes y sellos.
create function private.award_after_teacher_action()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
    v_student uuid;
begin
    if tg_table_name = 'class_stamps' then
        select p.student_id into v_student from public.class_packs p where p.id = new.pack_id;
    else
        v_student := new.student_id;
    end if;
    perform private.evaluate_achievements(v_student);
    return null;
end;
$$;

create trigger manual_rewards_achievements
    after insert on public.manual_rewards
    for each row execute function private.award_after_teacher_action();
create trigger prize_redemptions_achievements
    after insert on public.prize_redemptions
    for each row execute function private.award_after_teacher_action();
create trigger class_stamps_achievements
    after insert on public.class_stamps
    for each row execute function private.award_after_teacher_action();


-- =============================================================================
-- 6. Lo que ve el alumno: el álbum completo, con los secretos sin revelar en blanco
--
-- El filtrado está en una función del esquema private, así la vista sigue siendo security_invoker.
-- =============================================================================

create function private.my_achievements()
returns table (
    key text, category_key text, category_title text, category_order smallint,
    title text, description text, rarity public.achievement_rarity, icon_key text,
    is_secret boolean, sort_order smallint, unlocked_at timestamptz
)
language sql stable security definer
set search_path = ''
as $$
    select case when not h.hidden then a.key end,
           a.category_key, k.title, k.sort_order,
           case when not h.hidden then a.title end,
           case when not h.hidden then a.description end,
           case when not h.hidden then a.rarity end,
           case when not h.hidden then a.icon_key end,
           a.is_secret, a.sort_order, u.unlocked_at
    from public.achievements a
    join public.achievement_categories k on k.key = a.category_key
    left join public.student_achievements u
        on u.achievement_key = a.key and u.student_id = private.my_student_id()
    cross join lateral (select a.is_secret and u.unlocked_at is null as hidden) h
    where a.is_active and private.my_student_id() is not null
$$;

create view public.achievement_album with (security_invoker = true) as
select * from private.my_achievements();


-- =============================================================================
-- 7. Row Level Security. Nadie escribe desde el navegador.
-- =============================================================================

alter table public.achievement_categories enable row level security;
alter table public.achievements           enable row level security;
alter table public.student_achievements   enable row level security;

create policy anyone_reads on public.achievement_categories for select to authenticated using (true);

create policy admin_read on public.achievements for select to authenticated
    using ((select private.is_admin()));
-- Un secreto sin desbloquear no sale ni consultando la tabla a mano.
create policy student_read_visible on public.achievements for select to authenticated
    using (is_active and (select private.my_student_id()) is not null
           and (not is_secret or key in (select u.achievement_key from public.student_achievements u
                                         where u.student_id = (select private.my_student_id()))));

create policy admin_read on public.student_achievements for select to authenticated
    using ((select private.is_admin()));
create policy student_read_own on public.student_achievements for select to authenticated
    using (student_id = (select private.my_student_id()));


-- =============================================================================
-- 8. Permisos. Lo nuevo nace abierto en algunos proyectos: se cierra y se concede lo justo.
-- =============================================================================

revoke all on public.achievement_categories, public.achievements, public.student_achievements,
    public.achievement_album from public, anon, authenticated;
grant select on public.achievement_categories, public.achievements, public.student_achievements,
    public.achievement_album to authenticated;
grant select, insert, update, delete on public.achievement_categories, public.achievements,
    public.student_achievements to service_role;
grant select on public.achievement_album to service_role;

revoke all on function
    private.remember_prior_status(),
    private.achievement_evidence(uuid),
    private.evaluate_achievements(uuid),
    private.award_after_teacher_action(),
    private.my_achievements()
from public, anon, authenticated;
grant execute on function private.my_achievements() to authenticated, service_role;

revoke all on function public.complete_session() from public, anon;
grant execute on function public.complete_session() to authenticated;


-- =============================================================================
-- 9. Lo que ya se había ganado antes de que hubiera logros
-- =============================================================================

select private.evaluate_achievements(s.id) from public.students s;

-- Que la API vea lo nuevo sin esperar.
notify pgrst, 'reload schema';
