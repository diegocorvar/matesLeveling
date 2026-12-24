-- =============================================================================
-- Celebraciones del Grimorio Arcano
--
-- Qué premios ya vio celebrados cada alumno. No cambia puntos, estrellas, repaso ni logros: solo
-- anota lo visto, para que nada se quede sin celebrar ni se repita al cambiar de celular. El porqué
-- está en «Celebraciones» de supabase/DESIGN.md.
--
--   1. Marcas de lo ya celebrado
--   2. Lo que falta por celebrar
--   3. La subida de rango se da por vista al verla, no al cerrar la sesión
--   4. Funciones públicas (RPC)
--   5. Row Level Security y permisos
--   6. Lo que ya se había ganado
-- =============================================================================

-- El orden es el de presentación.
create type public.celebration_kind as enum ('points_class', 'perfect', 'star', 'rank_up', 'achievement');


-- =============================================================================
-- 1. Marcas de lo ya celebrado
--
-- Una tabla por origen, con la llave del premio: así la llave foránea garantiza que existe y se va
-- con él. Que exista la fila es el dato. Los premios no se tocan: manual_rewards sigue siendo de solo
-- agregar. De quién es lo dice el premio. La subida de rango sigue en students.celebrated_rank_id.
-- =============================================================================

create table public.manual_reward_celebrations (
    reward_id     uuid primary key references public.manual_rewards (id) on delete cascade,
    celebrated_at timestamptz not null default now()
);

create table public.perfect_award_celebrations (
    session_id    uuid primary key references public.perfect_awards (session_id) on delete cascade,
    celebrated_at timestamptz not null default now()
);

create table public.weekly_star_celebrations (
    student_id    uuid not null,
    week_start    date not null,
    milestone     public.star_milestone not null,
    celebrated_at timestamptz not null default now(),
    primary key (student_id, week_start, milestone),
    foreign key (student_id, week_start, milestone)
        references public.weekly_star_awards (student_id, week_start, milestone) on delete cascade
);

create table public.achievement_celebrations (
    student_id      uuid not null,
    achievement_key text not null,
    celebrated_at   timestamptz not null default now(),
    primary key (student_id, achievement_key),
    foreign key (student_id, achievement_key)
        references public.student_achievements (student_id, achievement_key)
        on update cascade on delete cascade
);


-- =============================================================================
-- 2. Lo que falta por celebrar
-- =============================================================================

-- Cada premio sin marca, con su «ref»: el identificador que la página devuelve tal cual para darlo
-- por visto. Los ajustes no se celebran, ni nada que reste.
create function private.uncelebrated_awards(p_student_id uuid)
returns table (kind public.celebration_kind, source text, amount integer, awarded_on date, ref text)
language sql stable security definer
set search_path = ''
as $$
    select case m.kind when 'points' then 'points_class'
                       when 'perfects' then 'perfect'
                       else 'star' end::public.celebration_kind,
           'class', m.amount, m.awarded_on, 'reward:' || m.id
    from public.manual_rewards m
    where m.student_id = p_student_id and m.origin = 'class' and m.amount > 0
      and not exists (select 1 from public.manual_reward_celebrations v where v.reward_id = m.id)
    union all
    select 'perfect', 'app', 1, p.study_date, 'perfect:' || p.session_id
    from public.perfect_awards p
    where p.student_id = p_student_id
      and not exists (select 1 from public.perfect_award_celebrations v where v.session_id = p.session_id)
    union all
    select 'star', 'app', 1, private.local_date(w.awarded_at),
           'star:' || to_char(w.week_start, 'YYYY-MM-DD') || ':' || w.milestone
    from public.weekly_star_awards w
    where w.student_id = p_student_id
      and not exists (select 1 from public.weekly_star_celebrations v
                      where v.student_id = w.student_id and v.week_start = w.week_start and v.milestone = w.milestone)
$$;

-- El rango que falta celebrar, o ninguna fila. Bajar por una corrección no lo repite al volver a subir.
create function private.uncelebrated_rank(p_student_id uuid)
returns table (rank_id smallint, rank_name text, theme_key text)
language sql stable security definer
set search_path = ''
as $$
    select r.rank_id, r.rank_name, r.theme_key
    from public.student_ranks r
    join public.students s on s.id = r.student_id
    left join public.ranks c on c.id = s.celebrated_rank_id
    where r.student_id = p_student_id
      and r.min_points > coalesce(c.min_points, (select min(k.min_points) from public.ranks k))
$$;


-- =============================================================================
-- 3. La subida de rango se da por vista al verla
--
-- finish_session() la anotaba al cerrar la sesión: quien cerraba la pestaña antes de verla se la
-- perdía. Ahora solo la anuncia, y quien la anota es acknowledge_celebrations(). El resto es igual.
-- =============================================================================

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

    -- Subida de rango: se anuncia hasta que el alumno la ve; la anota acknowledge_celebrations().
    select r.rank_id into rank_up_id from private.uncelebrated_rank(p_student_id) r;
end;
$$;


-- =============================================================================
-- 4. Funciones públicas (RPC). Nunca reciben de qué alumno se trata: lo sacan de la sesión.
-- =============================================================================

-- Una fila por tarjeta, en el orden en que se presentan. Los premios del mismo tipo y origen van
-- juntos: «amount» es la suma, y «awarded_on» y «refs» traen la fecha y el identificador de cada uno.
-- La nota del profesor no sale por aquí.
create function public.get_pending_celebrations()
returns table (
    kind public.celebration_kind,
    -- 'app' o 'class'; null en rangos y logros.
    source text,
    amount bigint, awarded_on date[],
    -- Nombre del rango según el género, o del logro.
    title text, description text, rarity public.achievement_rarity, icon_key text, theme_key text,
    refs text[]
)
language sql stable security definer
set search_path = ''
as $$
    with me as (select private.my_student_id() as id),
    cards as (
        select u.kind, u.source, sum(u.amount) as amount,
               array_agg(u.awarded_on order by u.awarded_on, u.ref) as awarded_on,
               null::text as title, null::text as description, null::public.achievement_rarity as rarity,
               null::text as icon_key, null::text as theme_key,
               array_agg(u.ref order by u.awarded_on, u.ref) as refs,
               null::timestamptz as unlocked_at, null::smallint as sort_order
        from me cross join lateral private.uncelebrated_awards(me.id) u
        group by u.kind, u.source
        union all
        select 'rank_up', null, null, null, r.rank_name, null, null, null, r.theme_key,
               array['rank:' || r.rank_id], null, null
        from me cross join lateral private.uncelebrated_rank(me.id) r
        union all
        select 'achievement', null, null, array[private.local_date(u.unlocked_at)], a.title, a.description,
               a.rarity, a.icon_key, null, array['achievement:' || a.key], u.unlocked_at, a.sort_order
        from me
        join public.student_achievements u on u.student_id = me.id
        join public.achievements a on a.key = u.achievement_key and a.is_active
        where not exists (select 1 from public.achievement_celebrations v
                          where v.student_id = u.student_id and v.achievement_key = u.achievement_key)
    )
    select c.kind, c.source, c.amount, c.awarded_on, c.title, c.description, c.rarity, c.icon_key, c.theme_key, c.refs
    from cards c
    order by c.kind, c.source, c.unlocked_at, c.sort_order
$$;

-- Da por celebrado exactamente lo que trae «p_refs» y es del alumno; lo demás se ignora. Lo que el
-- profesor otorgue mientras tanto no está en la lista, así que sigue pendiente. Repetirla no cambia
-- nada. Devuelve cuántas marcas son nuevas.
create function public.acknowledge_celebrations(p_refs text[])
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
    v_student uuid := private.my_student_id();
    v_total   integer := 0;
    v_rows    integer;
begin
    perform private.lock_active_student(v_student);

    insert into public.manual_reward_celebrations (reward_id)
    select substr(u.ref, 8)::uuid from private.uncelebrated_awards(v_student) u
    where u.ref like 'reward:%' and u.ref = any (p_refs)
    on conflict do nothing;
    get diagnostics v_rows = row_count;
    v_total := v_total + v_rows;

    insert into public.perfect_award_celebrations (session_id)
    select substr(u.ref, 9)::uuid from private.uncelebrated_awards(v_student) u
    where u.ref like 'perfect:%' and u.ref = any (p_refs)
    on conflict do nothing;
    get diagnostics v_rows = row_count;
    v_total := v_total + v_rows;

    insert into public.weekly_star_celebrations (student_id, week_start, milestone)
    select v_student, split_part(u.ref, ':', 2)::date, split_part(u.ref, ':', 3)::public.star_milestone
    from private.uncelebrated_awards(v_student) u
    where u.ref like 'star:%' and u.ref = any (p_refs)
    on conflict do nothing;
    get diagnostics v_rows = row_count;
    v_total := v_total + v_rows;

    insert into public.achievement_celebrations (student_id, achievement_key)
    select u.student_id, u.achievement_key from public.student_achievements u
    where u.student_id = v_student and 'achievement:' || u.achievement_key = any (p_refs)
    on conflict do nothing;
    get diagnostics v_rows = row_count;
    v_total := v_total + v_rows;

    -- El rango que vio, aunque ya haya alcanzado otro: ese seguirá pendiente. Solo sube, y solo hasta
    -- donde llegan sus puntos.
    update public.students s set celebrated_rank_id = seen.id
    from (select k.id, k.min_points from public.ranks k
          join public.student_totals t on t.student_id = v_student and k.min_points <= t.points
          where 'rank:' || k.id = any (p_refs)
          order by k.min_points desc limit 1) seen
    where s.id = v_student
      and seen.min_points > coalesce((select c.min_points from public.ranks c where c.id = s.celebrated_rank_id),
                                     (select min(k.min_points) from public.ranks k));
    get diagnostics v_rows = row_count;
    return v_total + v_rows;
end;
$$;


-- =============================================================================
-- 5. Row Level Security y permisos
--
-- Nadie lee ni escribe las marcas desde el navegador, tampoco el profesor: sin política ni permiso.
-- =============================================================================

alter table public.manual_reward_celebrations enable row level security;
alter table public.perfect_award_celebrations enable row level security;
alter table public.weekly_star_celebrations   enable row level security;
alter table public.achievement_celebrations   enable row level security;

revoke all on public.manual_reward_celebrations, public.perfect_award_celebrations,
    public.weekly_star_celebrations, public.achievement_celebrations from public, anon, authenticated;
grant select, insert, update, delete on public.manual_reward_celebrations, public.perfect_award_celebrations,
    public.weekly_star_celebrations, public.achievement_celebrations to service_role;

revoke all on function private.uncelebrated_awards(uuid), private.uncelebrated_rank(uuid)
from public, anon, authenticated;
revoke all on function public.get_pending_celebrations(), public.acknowledge_celebrations(text[]) from public, anon;
grant execute on function public.get_pending_celebrations(), public.acknowledge_celebrations(text[]) to authenticated;


-- =============================================================================
-- 6. Lo que ya se había ganado antes: visto, para no inundar a quien ya usa la app
-- =============================================================================

insert into public.manual_reward_celebrations (reward_id) select m.id from public.manual_rewards m;
insert into public.perfect_award_celebrations (session_id) select p.session_id from public.perfect_awards p;
insert into public.weekly_star_celebrations (student_id, week_start, milestone)
select w.student_id, w.week_start, w.milestone from public.weekly_star_awards w;
insert into public.achievement_celebrations (student_id, achievement_key)
select u.student_id, u.achievement_key from public.student_achievements u;

-- Al rango de hoy. Quien bajó por una corrección conserva el más alto que ya celebró.
update public.students s set celebrated_rank_id = r.rank_id
from public.student_ranks r
where r.student_id = s.id and r.rank_id is not null
  and r.min_points > coalesce((select c.min_points from public.ranks c where c.id = s.celebrated_rank_id), -1);

-- Que la API vea lo nuevo sin esperar.
notify pgrst, 'reload schema';
