-- =============================================================================
-- Repetición espaciada con las reglas de Anki (planificador v3, SM-2)
--
-- Pasos de aprendizaje, cuatro calificaciones, facilidad propia de cada tarjeta y ajustes que el
-- profesor puede cambiar. Conserva el progreso y las respuestas que ya haya. El porqué está en
-- «Repetición espaciada» de supabase/DESIGN.md; la misma lógica, en assets/js/srs.js.
--
--   1. Ajustes
--   2. Progreso de cada tarjeta
--   3. Respuestas y resultado de la sesión
--   4. Funciones internas
--   5. Funciones públicas (RPC)
--   6. Permisos
-- =============================================================================

create type public.srs_rating     as enum ('again', 'hard', 'good', 'easy');
create type public.new_card_order as enum ('sequential', 'random');


-- =============================================================================
-- 1. Ajustes: los valores por defecto son los de Anki
-- =============================================================================

alter table public.app_settings
    -- Retardos separados por un espacio: segundos, minutos, horas o días («1m 10m 1d»).
    add column learning_steps text not null default '1m 10m'
        check (learning_steps ~ '^([1-9][0-9]{0,3}[sm]|[1-9][0-9]?[hd])( ([1-9][0-9]{0,3}[sm]|[1-9][0-9]?[hd])){0,9}$'),
    add column relearning_steps text not null default '10m'
        check (relearning_steps ~ '^([1-9][0-9]{0,3}[sm]|[1-9][0-9]?[hd])( ([1-9][0-9]{0,3}[sm]|[1-9][0-9]?[hd])){0,9}$'),
    -- Primer intervalo al terminar los pasos, y al pulsar «Fácil» antes de terminarlos.
    add column graduating_interval_days smallint not null default 1 check (graduating_interval_days between 1 and 365),
    add column easy_interval_days smallint not null default 4 check (easy_interval_days between 1 and 365),
    add column starting_ease numeric(3, 2) not null default 2.5 check (starting_ease between 1.1 and 5),
    add column min_ease numeric(3, 2) not null default 1.3 check (min_ease between 1.1 and 5),
    -- Multiplica todos los intervalos de repaso.
    add column interval_modifier numeric(3, 2) not null default 1 check (interval_modifier between 0.5 and 2),
    add column new_card_order public.new_card_order not null default 'sequential',
    -- Cuánto se puede adelantar una tarjeta en aprendizaje si ya no queda otra.
    add column learn_ahead_minutes smallint not null default 20 check (learn_ahead_minutes between 0 and 720),
    add constraint app_settings_easy_after_good check (easy_interval_days >= graduating_interval_days),
    add constraint app_settings_ease_range check (starting_ease >= min_ease);


-- =============================================================================
-- 2. Progreso de cada tarjeta
--
-- El estado y la facilidad dejan de deducirse de los aciertos y fallos: dependen de qué botón se
-- pulsó cada vez. «drop expression» conserva los valores que ya estaban calculados.
-- =============================================================================

alter table public.card_progress alter column status drop expression;
alter table public.card_progress alter column ease_factor drop expression;
alter table public.card_progress alter column ease_factor type numeric(4, 2);
alter table public.card_progress drop constraint card_progress_check;
alter table public.card_progress
    -- En qué paso va mientras se aprende; 0 es el primero.
    add column step smallint not null default 0 check (step between 0 and 9),
    -- Hora exacta a la que vuelve mientras se aprende. null = repaso: toca todo el día.
    add column due_at timestamptz;

-- Las que quedaron falladas y sin corregir continúan en el primer paso, listas desde ese día.
update public.card_progress
set due_at = due_on::timestamp at time zone 'America/Mexico_City',
    -- con lo que se graduará al volver a aprenderse
    interval_days = case when status = 'relearning' then 1 else 0 end
where status <> 'review';

alter table public.card_progress
    add constraint card_progress_due_at check ((status = 'review') = (due_at is null)),
    add constraint card_progress_due_day check (due_at is null or due_on = private.local_date(due_at)),
    add constraint card_progress_interval check ((status = 'learning') = (interval_days = 0)),
    add constraint card_progress_step check (status <> 'review' or step = 0);


-- =============================================================================
-- 3. Respuestas y resultado de la sesión
-- =============================================================================

alter table public.study_answers
    -- Con qué se calificó. null en un «casi», que todavía no califica, y en las anteriores a esta columna.
    add column rating public.srs_rating check ((rating = 'again') = (outcome = 'incorrect')),
    -- Ya la había acertado ese día: es otro paso de aprendizaje y no vuelve a dar puntos.
    add column is_step boolean not null default false,
    add check (outcome <> 'almost' or rating is null),
    add check (not is_step or points_awarded = 0);

-- Con pasos, una tarjeta se acierta varias veces en la misma sesión, pero solo una cuenta.
drop index public.study_answers_one_correct_key;
create unique index study_answers_one_correct_key on public.study_answers (session_id, card_id)
    where outcome = 'correct' and not is_step;

create or replace view public.session_results with (security_invoker = true) as
select s.id as session_id,
       s.student_id,
       s.study_date,
       s.kind,
       s.completed_at is not null as completed,
       count(a.id) filter (where a.outcome <> 'almost') as graded,
       count(a.id) filter (where a.outcome <> 'almost' and a.answer_mode <> 'self_grade') as evaluable,
       -- Tarjetas acertadas sin un fallo antes, aunque hubiera un «casi».
       count(a.id) filter (where a.outcome = 'correct' and not a.is_step and not h.failed) as first_try,
       -- De esas, las que pasaron por un «casi».
       count(a.id) filter (where a.outcome = 'correct' and not a.is_step and not h.failed and h.almost) as after_almost,
       -- Tarjetas falladas y acertadas después.
       count(distinct a.card_id) filter (where a.outcome = 'correct' and h.failed) as corrected,
       count(a.id) filter (where a.outcome = 'incorrect') as failures,
       coalesce(sum(a.points_awarded), 0) as points
from public.study_sessions s
left join public.study_answers a on a.session_id = s.id
left join lateral (
    select coalesce(bool_or(b.outcome = 'incorrect'), false) as failed,
           coalesce(bool_or(b.outcome = 'almost'), false) as almost
    from public.study_answers b
    where b.session_id = a.session_id and b.card_id = a.card_id and b.answered_at <= a.answered_at
) h on true
group by s.id;


-- =============================================================================
-- 4. Funciones internas
-- =============================================================================

-- «1m 10m» → {60,600}
create function private.step_seconds(p_steps text)
returns integer[]
language sql immutable
set search_path = ''
as $$
    select array_agg(left(s.item, -1)::integer
                     * case right(s.item, 1) when 's' then 1 when 'm' then 60 when 'h' then 3600 else 86400 end
                     order by s.n)
    from string_to_table(p_steps, ' ') with ordinality as s (item, n)
$$;

-- Cómo queda una tarjeta después de calificarla. Es schedule() de srs.js: al cambiar algo,
-- cambiarlo en ambos lados. Una tarjeta nueva llega con «status» vacío.
create function private.schedule(
    p_card public.card_progress, p_rating public.srs_rating, p_cfg public.app_settings, p_at timestamptz
)
returns public.card_progress
language plpgsql stable
set search_path = ''
as $$
declare
    v_today date := private.local_date(p_at);
    v_steps integer[];
    v_step  integer := 0;
    -- Segundos hasta el siguiente paso; null = pasa a repaso con v_days.
    v_wait  integer;
    v_days  integer;
    v_old   integer := coalesce(p_card.interval_days, 0);
    v_late  integer;
    v_hard  integer;
    v_good  integer;
begin
    p_card.repetitions := case when p_rating = 'again' then 0 else coalesce(p_card.repetitions, 0) + 1 end;
    p_card.lapses := coalesce(p_card.lapses, 0);

    if p_card.status = 'review' then
        if p_rating = 'again' then
            p_card.status := 'relearning';
            p_card.lapses := p_card.lapses + 1;
            p_card.interval_days := 1;
            p_card.ease_factor := greatest(p_cfg.min_ease, p_card.ease_factor - 0.20);
            v_wait := (private.step_seconds(p_cfg.relearning_steps))[1];
        else
            -- Haberla recordado aun con atraso cuenta a favor. Cada botón da al menos un día más
            -- que el anterior: ninguna tarjeta se queda estancada.
            v_late := greatest(0, v_today - p_card.due_on);
            v_hard := least(365, greatest(v_old + 1, round(v_old * 1.2 * p_cfg.interval_modifier)));
            v_good := least(365, greatest(v_hard + 1,
                round((v_old + v_late / 2.0) * p_card.ease_factor * p_cfg.interval_modifier)));
            v_days := case p_rating
                when 'hard' then v_hard
                when 'good' then v_good
                else least(365, greatest(v_good + 1,
                    round((v_old + v_late) * p_card.ease_factor * 1.3 * p_cfg.interval_modifier)))
            end;
            p_card.ease_factor := case p_rating
                when 'hard' then greatest(p_cfg.min_ease, p_card.ease_factor - 0.15)
                when 'easy' then p_card.ease_factor + 0.15
                else p_card.ease_factor
            end;
        end if;
    else
        if p_card.status is distinct from 'relearning' then
            p_card.status := 'learning';
            p_card.interval_days := 0;
            p_card.ease_factor := p_cfg.starting_ease;
        end if;
        v_steps := private.step_seconds(case when p_card.status = 'relearning'
            then p_cfg.relearning_steps else p_cfg.learning_steps end);
        -- El profesor pudo dejar menos pasos de los que había.
        v_step := least(coalesce(p_card.step, 0), cardinality(v_steps) - 1);

        if p_rating = 'again' then
            v_step := 0;
            v_wait := v_steps[1];
        elsif p_rating = 'hard' then
            -- Repite el paso; en el primero queda entre «Otra vez» y «Bien», para no ser igual.
            v_wait := case when v_step > 0 then v_steps[v_step + 1]
                           when cardinality(v_steps) > 1 then (v_steps[1] + v_steps[2]) / 2
                           else least(v_steps[1] * 3 / 2, v_steps[1] + 86400) end;
            if v_step = 0 and v_wait > 86400 then
                v_wait := round(v_wait / 86400.0) * 86400;
            end if;
        elsif p_rating = 'good' and v_step + 1 < cardinality(v_steps) then
            v_step := v_step + 1;
            v_wait := v_steps[v_step + 1];
        elsif p_card.status = 'relearning' then
            v_days := least(365, v_old + (p_rating = 'easy')::integer);
        else
            v_days := case when p_rating = 'easy' then p_cfg.easy_interval_days else p_cfg.graduating_interval_days end;
        end if;
    end if;

    if v_wait is null then
        p_card.status := 'review';
        p_card.step := 0;
        p_card.interval_days := v_days;
        p_card.due_on := v_today + v_days;
        p_card.due_at := null;
    else
        p_card.step := v_step;
        p_card.due_at := p_at + make_interval(secs => v_wait);
        p_card.due_on := private.local_date(p_card.due_at);
        -- Si cae en otro día, toca desde que empieza ese día.
        if p_card.due_on > v_today then
            p_card.due_at := p_card.due_on::timestamp at time zone 'America/Mexico_City';
        end if;
    end if;
    return p_card;
end;
$$;

drop function public.get_study_queue();
drop function private.study_queue(uuid, date);

-- Lo que el alumno puede ver en este momento, en el orden de buildQueue() de srs.js: en
-- aprendizaje cuyo momento ya llegó, por repasar, nuevas y, al final, las de aprendizaje a las
-- que les falta poco (learn_ahead_minutes).
--
-- No hay límite de atraso: due_on solo dice desde cuándo toca. Una tarjeta por repasar sigue aquí
-- los días que haga falta.
--
-- La sesión diaria son las tarjetas que ya empezó hoy más las que quepan en el tope; el resto es
-- de «Seguir estudiando». Una empezada conserva su lugar hasta que deja de tocar.
create function private.study_queue(p_student_id uuid, p_now timestamptz)
returns table (
    queue_position integer, card_id uuid, session_kind public.session_kind, status text,
    repetitions integer, lapses integer, interval_days smallint, ease_factor numeric,
    due_on date, last_instance_signature text,
    -- Paso de aprendizaje, y segundos que faltan para su momento (negativo si ya pasó).
    step smallint, due_in integer
)
language sql stable security definer
set search_path = ''
as $$
    with cfg as (
        select private.local_date(p_now) as today,
               coalesce(st.daily_card_limit, g.daily_card_limit) as card_limit,
               p_now + make_interval(mins => g.learn_ahead_minutes) as horizon,
               g.new_card_order, g.starting_ease
        from public.students st cross join public.app_settings g
        where st.id = p_student_id
    ),
    started as (
        select distinct a.card_id
        from public.study_answers a join public.study_sessions s on s.id = a.session_id
        where s.student_id = p_student_id and s.study_date = private.local_date(p_now)
          and s.kind = 'daily' and a.outcome <> 'almost'
    ),
    pending as (
        select c.id, c.created_at,
               p.status, p.repetitions, p.lapses, p.interval_days, p.ease_factor, p.due_on, p.due_at, p.step,
               case when p.card_id is null then 2
                    when p.status = 'review' then 1
                    when p.due_at <= p_now then 0
                    else 3 end as turn,
               -- Al azar, pero siempre igual para el mismo alumno: el orden no cambia entre consultas.
               case when p.card_id is null and cfg.new_card_order = 'random'
                    then md5(p_student_id::text || c.id::text) end as shuffle,
               exists (select 1 from started t where t.card_id = c.id) as is_started
        from cfg
        cross join private.effective_cards(p_student_id) e
        join public.cards c on c.id = e.card_id
        left join public.card_progress p on p.card_id = c.id and p.student_id = p_student_id
        where p.card_id is null
           or (p.due_on <= cfg.today and (p.due_at is null or p.due_at <= cfg.horizon))
    ),
    placed as (
        select n.*,
               n.is_started or row_number() over (
                   partition by n.is_started
                   order by case when n.status is null then 2 when n.status = 'review' then 1 else 0 end,
                            n.due_at, n.due_on, n.shuffle, n.created_at, n.id
               ) <= cfg.card_limit - (select count(*) from started) as is_daily
        from pending n cross join cfg
    )
    select (row_number() over (order by n.is_daily desc, n.turn, n.due_at, n.due_on, n.shuffle, n.created_at, n.id))::integer,
           n.id,
           case when n.is_daily then 'daily'::public.session_kind else 'extended' end,
           coalesce(n.status::text, 'new'),
           coalesce(n.repetitions, 0),
           coalesce(n.lapses, 0),
           coalesce(n.interval_days, 0::smallint),
           coalesce(n.ease_factor, cfg.starting_ease),
           n.due_on,
           last_answer.instance_signature,
           coalesce(n.step, 0::smallint),
           ceil(extract(epoch from n.due_at - p_now))::integer
    from placed n
    cross join cfg
    left join lateral (
        select a.instance_signature
        from public.study_answers a
        join public.study_sessions s on s.id = a.session_id
        where a.card_id = n.id and s.student_id = p_student_id
        order by a.answered_at desc
        limit 1
    ) last_answer on true
$$;

drop function public.submit_answer(uuid, uuid, public.answer_outcome, public.used_answer_mode, text, text);
drop function private.record_answer(uuid, uuid, uuid, public.answer_outcome, public.used_answer_mode, text, text, timestamptz);

-- Registra una respuesta y aplica repaso, puntos, día activo y estrellas. Recibe el alumno
-- y la hora para poder probarla; al navegador solo llega public.submit_answer().
create function private.record_answer(
    p_student_id uuid, p_answer_id uuid, p_card_id uuid,
    p_outcome public.answer_outcome, p_answer_mode public.used_answer_mode,
    p_instance_signature text, p_response text, p_at timestamptz,
    -- Solo en autoevaluación: el botón que pulsó. Sin él, «Bien» u «Otra vez» según el resultado.
    p_rating public.srs_rating default null,
    -- accepted = false: ya no estaba pendiente o asignada; no pasa nada.
    out accepted boolean, out points integer, out stars integer, out day_active boolean,
    -- Cómo quedó la tarjeta. still_today = vuelve a salir hoy, dentro de due_in segundos.
    out still_today boolean, out status text, out step smallint, out interval_days smallint, out due_in integer
)
language plpgsql security definer
set search_path = ''
as $$
declare
    v_today    date := private.local_date(p_at);
    v_card     public.cards;
    v_progress public.card_progress;
    v_cfg      public.app_settings;
    v_rating   public.srs_rating;
    v_kind     public.session_kind;
    v_session  uuid;
    v_owner    uuid;
    v_solved_at timestamptz;
    v_failed   boolean;
    v_almost   boolean;
    v_solved   integer;
    v_target   integer;
begin
    accepted := false; points := 0; stars := 0; day_active := false; still_today := false;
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
    else
        points := 0;

        -- Solo cuentan tarjetas asignadas y pendientes ahora, en cualquiera de las dos sesiones.
        select q.session_kind into v_kind from private.study_queue(p_student_id, p_at) q
        where q.card_id = p_card_id;
        if not found then
            return;
        end if;
        -- La extendida empieza cuando no queda nada de la diaria.
        if v_kind = 'extended' and exists (
            select 1 from private.study_queue(p_student_id, p_at) q where q.session_kind = 'daily'
        ) then
            return;
        end if;
        select c.* into v_card from public.cards c where c.id = p_card_id;

        -- Que nadie cobre como evaluable una tarjeta de autoevaluación, que vale menos.
        if (p_answer_mode <> 'self_grade'
                and (v_card.answer_mode = 'self_grade'
                     or (v_card.answer_mode = 'auto' and v_card.card_type = 'static')))
           or (p_answer_mode = 'input' and v_card.answer_mode = 'multiple_choice') then
            raise exception 'Esa tarjeta no se responde así.' using errcode = 'invalid_parameter_value';
        end if;
        if p_rating is not null
           and (p_answer_mode <> 'self_grade' or (p_rating = 'again') <> (p_outcome = 'incorrect')) then
            raise exception 'Esa calificación no corresponde a la respuesta.' using errcode = 'invalid_parameter_value';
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

        -- Cómo iba hoy la tarjeta, desde la última vez que la acertó.
        select max(a.answered_at) into v_solved_at
        from public.study_answers a join public.study_sessions s on s.id = a.session_id
        where s.student_id = p_student_id and s.study_date = v_today
          and a.card_id = p_card_id and a.outcome = 'correct';
        select coalesce(bool_or(a.outcome = 'incorrect'), false), coalesce(bool_or(a.outcome = 'almost'), false)
        into v_failed, v_almost
        from public.study_answers a join public.study_sessions s on s.id = a.session_id
        where s.student_id = p_student_id and s.study_date = v_today and a.card_id = p_card_id
          and (v_solved_at is null or a.answered_at > v_solved_at);

        -- Los puntos, una vez al día por tarjeta: los demás pasos solo la afianzan.
        if p_outcome = 'correct' and v_solved_at is null then
            select r.points into points from public.point_rules r
            where r.achievement = case when p_answer_mode = 'self_grade' then 'self_graded'::public.achievement
                                       when v_failed then 'corrected'
                                       when v_almost then 'after_almost'
                                       else 'first_try' end;
            if not found then
                raise exception 'Falta configurar los puntos: ejecuta seed.sql.' using errcode = 'no_data_found';
            end if;
        end if;

        -- Mismo criterio que autoRating() en srs.js. Un «casi» todavía no califica.
        v_rating := case when p_outcome = 'almost' then null
                         when p_outcome = 'incorrect' then 'again'::public.srs_rating
                         when p_rating is not null then p_rating
                         when p_answer_mode <> 'self_grade' and v_almost and not v_failed then 'hard'
                         else 'good' end;
        insert into public.study_answers
            (id, session_id, card_id, answered_at, answer_mode, outcome, instance_signature, response,
             points_awarded, rating, is_step)
        values (p_answer_id, v_session, p_card_id, p_at, p_answer_mode, p_outcome,
                coalesce(p_instance_signature, ''), p_response,
                points, v_rating, p_outcome = 'correct' and v_solved_at is not null);
        accepted := true;

        if v_rating is not null then
            select g.* into v_cfg from public.app_settings g;
            select p.* into v_progress from public.card_progress p
            where p.student_id = p_student_id and p.card_id = p_card_id;
            v_progress := private.schedule(v_progress, v_rating, v_cfg, p_at);
            insert into public.card_progress as p
                (student_id, card_id, status, step, repetitions, lapses, interval_days, ease_factor, due_on, due_at)
            values (p_student_id, p_card_id, v_progress.status, v_progress.step, v_progress.repetitions,
                    v_progress.lapses, v_progress.interval_days, v_progress.ease_factor, v_progress.due_on, v_progress.due_at)
            on conflict (student_id, card_id) do update
                set status = excluded.status, step = excluded.step, repetitions = excluded.repetitions,
                    lapses = excluded.lapses, interval_days = excluded.interval_days,
                    ease_factor = excluded.ease_factor, due_on = excluded.due_on, due_at = excluded.due_at;
        end if;

        -- Día activo por cantidad: 5 evaluables acertadas, o todas si tiene menos.
        if p_outcome = 'correct' and p_answer_mode <> 'self_grade' then
            select count(*) into v_solved
            from public.study_answers a join public.study_sessions s on s.id = a.session_id
            where s.student_id = p_student_id and s.study_date = v_today
              and a.outcome = 'correct' and not a.is_step and a.answer_mode <> 'self_grade';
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
    -- Tal como está ahora: también sirve para un reenvío.
    select p.due_on <= v_today, p.status::text, p.step, p.interval_days, ceil(extract(epoch from p.due_at - p_at))::integer
    into still_today, status, step, interval_days, due_in
    from public.card_progress p where p.student_id = p_student_id and p.card_id = p_card_id;
    still_today := coalesce(still_today, true);
end;
$$;

-- Cierra la sesión de hoy si de verdad no queda nada pendiente en ella, y reparte los premios.
-- Una tarjeta en aprendizaje a la que le falta más que learn_ahead_minutes no la detiene: volverá
-- a salir más tarde, en otra sesión.
create or replace function private.finish_session(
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
    into v_daily, extended_cards from private.study_queue(p_student_id, p_at) q;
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
    -- Un fallo en una diaria anterior del mismo día también cuenta: no hay segunda oportunidad.
    flawless := v_result.failures = 0 and not (finish_session.kind = 'daily' and exists (
        select 1 from public.study_answers a join public.study_sessions s on s.id = a.session_id
        where s.student_id = p_student_id and s.study_date = v_today and s.kind = 'daily' and a.outcome = 'incorrect'));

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
-- 5. Funciones públicas (RPC)
-- =============================================================================

create function public.get_study_queue()
returns table (
    queue_position integer, card_id uuid, session_kind public.session_kind, status text,
    repetitions integer, lapses integer, interval_days smallint, ease_factor numeric,
    due_on date, last_instance_signature text, step smallint, due_in integer
)
language sql stable security definer
set search_path = ''
as $$ select q.* from private.study_queue(private.my_student_id(), now()) q $$;

create function public.submit_answer(
    p_answer_id uuid, p_card_id uuid, p_outcome public.answer_outcome,
    p_answer_mode public.used_answer_mode, p_instance_signature text, p_response text default null,
    p_rating public.srs_rating default null,
    out accepted boolean, out points integer, out stars integer, out day_active boolean,
    out still_today boolean, out status text, out step smallint, out interval_days smallint, out due_in integer
)
language sql security definer
set search_path = ''
as $$
    select r.*
    from private.record_answer(private.my_student_id(), p_answer_id, p_card_id, p_outcome,
                               p_answer_mode, p_instance_signature, p_response, now(), p_rating) r
$$;


-- =============================================================================
-- 6. Permisos. Una función nueva nace abierta a todos: se cierra y se concede lo justo.
-- =============================================================================

revoke all on function
    private.step_seconds(text),
    private.schedule(public.card_progress, public.srs_rating, public.app_settings, timestamptz),
    private.study_queue(uuid, timestamptz),
    private.record_answer(uuid, uuid, uuid, public.answer_outcome, public.used_answer_mode, text, text, timestamptz, public.srs_rating)
from public, anon, authenticated;
revoke all on function
    public.get_study_queue(),
    public.submit_answer(uuid, uuid, public.answer_outcome, public.used_answer_mode, text, text, public.srs_rating)
from public, anon;
grant execute on function
    public.get_study_queue(),
    public.submit_answer(uuid, uuid, public.answer_outcome, public.used_answer_mode, text, text, public.srs_rating)
to authenticated;

-- RLS solo deja pasar al profesor.
grant update (
    learning_steps, relearning_steps, graduating_interval_days, easy_interval_days,
    starting_ease, min_ease, interval_modifier, new_card_order, learn_ahead_minutes
) on public.app_settings to authenticated;

-- Que la API vea las funciones nuevas sin esperar.
notify pgrst, 'reload schema';
