/*
 * Grupos del taller (cohortes como GRUPO090127) y Compañeros. Las reglas están en «Grupos» y en
 * «Compañeros» de DESIGN.md.
 *
 *   1. Grupos y a cuál pertenece cada alumno
 *   2. Mazos por grupo, junto a las asignaciones de cada alumno
 *   3. Clases por grupo
 *   4. Compañeros: nombre corto, nivel y la única función que los enseña
 *   5. Las funciones del profesor
 *   6. RLS y permisos
 *
 * Nada de esto toca el repaso, los puntos ni los premios: nadie pierde ni gana nada al aplicarla.
 */

-- =============================================================================
-- 1. Grupos y pertenencia
-- =============================================================================

create table public.groups (
    id          uuid primary key default gen_random_uuid(),
    -- El que se dice en clase: mayúsculas y sin espacios. admin_save_group() lo normaliza antes.
    code        text not null unique check (code ~ '^[A-Z0-9_-]{3,32}$'),
    name        text not null check (name = btrim(name) and char_length(name) between 1 and 60),
    starts_on   date,
    ends_on     date,
    -- Terminó el curso. No se borra: sus alumnos conservan todo y se puede reactivar.
    is_archived boolean not null default false,
    created_at  timestamptz not null default now(),
    updated_at  timestamptz not null default now(),
    check (ends_on >= starts_on)
);

create trigger groups_updated_at
    before update on public.groups
    for each row execute function private.touch_updated_at();

alter table public.students
    -- Uno a la vez: cambiarlo lo separa del anterior, y nada de lo suyo depende de esta columna.
    add column group_id             uuid references public.groups (id) on delete set null,
    -- Cuentas de prueba o quien no quiera aparecer. Él sí ve a los demás.
    add column hide_from_classmates boolean not null default false,
    -- Cómo lo ven sus compañeros, si lo escribió el profesor. null = se arma con display_name.
    add column display_name_short   text
               check (display_name_short = btrim(display_name_short) and char_length(display_name_short) between 1 and 24);
create index students_group_id_idx on public.students (group_id);


-- =============================================================================
-- 2. Mazos por grupo
--
-- Son una regla viva, como las de cada alumno: el mazo con sus sub-mazos y lo que se agregue después.
-- =============================================================================

create table public.group_decks (
    group_id    uuid not null references public.groups (id) on delete cascade,
    deck_id     uuid not null references public.decks (id) on delete cascade,
    assigned_at timestamptz not null default now(),
    primary key (group_id, deck_id)
);
create index group_decks_deck_id_idx on public.group_decks (deck_id);

-- Tarjetas que le tocan a un alumno: lo de su grupo más lo suyo. Una regla propia (tarjeta, sub-mazo o
-- mazo) siempre le gana al grupo: suma un refuerzo o quita lo que no le toca. Un grupo archivado deja de
-- dar tarjetas; el repaso de cada quien se queda en card_progress y sigue donde iba si se reactiva.
create or replace function private.effective_cards(p_student_id uuid)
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
    ),
    from_group as (
        select distinct l.deck_id, 'included'::public.assignment_access as access
        from public.students st
        join public.groups g on g.id = st.group_id and not g.is_archived
        join public.group_decks gd on gd.group_id = g.id
        join lineage l on l.ancestor_id = gd.deck_id
        where st.id = p_student_id
    )
    select c.id
    from public.cards c
    left join deck_rules r on r.deck_id = c.deck_id
    left join from_group g on g.deck_id = c.deck_id
    left join public.card_assignments ca on ca.card_id = c.id and ca.student_id = p_student_id
    where c.archived_at is null
      and coalesce(ca.access, r.access, g.access) = 'included'
      and not exists (select 1 from lineage l where l.deck_id = c.deck_id and l.archived)
$$;


-- =============================================================================
-- 3. Clases por grupo
-- =============================================================================

-- Los temas que ya existen los siguen viendo todos; uno nuevo, solo los grupos que elija el profesor.
-- Va en dos pasos para no reescribir ninguna fila (ni su updated_at).
alter table public.lesson_topics
    add column audience text not null default 'all' check (audience in ('all', 'groups'));
alter table public.lesson_topics alter column audience set default 'groups';

-- Solo cuenta mientras el tema sea para grupos. is_enabled: se puede dejar listo y abrirlo otro día.
create table public.group_lesson_topics (
    group_id    uuid not null references public.groups (id) on delete cascade,
    topic_id    uuid not null references public.lesson_topics (id) on delete cascade,
    is_enabled  boolean not null default true,
    assigned_at timestamptz not null default now(),
    primary key (group_id, topic_id)
);
create index group_lesson_topics_topic_id_idx on public.group_lesson_topics (topic_id);

-- Los temas que puede ver quien llama. Es la única regla: la usan los temas y sus videos. my_student_id()
-- es null para quien está dado de baja, y entonces no hay ninguno.
create function private.my_topic_ids()
returns setof uuid
language sql stable security definer
set search_path = ''
as $$
    select t.id
    from public.lesson_topics t
    join public.students s on s.id = private.my_student_id()
    where t.is_enabled
      and (t.audience = 'all'
           or exists (select 1 from public.group_lesson_topics g
                      where g.group_id = s.group_id and g.topic_id = t.id and g.is_enabled))
$$;

alter policy student_read_enabled on public.lesson_topics
    using (id in (select private.my_topic_ids()));
alter policy student_read_enabled on public.lesson_videos
    using (is_enabled and topic_id in (select private.my_topic_ids()));


-- =============================================================================
-- 4. Compañeros
-- =============================================================================

-- «Sofía Martínez» → «Sofía M.»: el primer nombre y la inicial de la última palabra. Lo que no empieza
-- con una letra se omite. Igual que shortName() en assets/js/groups.js. Con la intercalación de ICU las
-- mayúsculas con acento salen bien sin depender de cómo se creó la base.
create function private.short_name(p_display_name text)
returns text
language sql immutable
set search_path = ''
as $$
    select w.words[1] || case when cardinality(w.words) > 1 and i.big <> i.small then ' ' || i.big || '.' else '' end
    from (select regexp_split_to_array(btrim(p_display_name), '\s+') as words) w
    cross join lateral (
        select upper(left(w.words[cardinality(w.words)], 1) collate "und-x-icu") as big,
               lower(left(w.words[cardinality(w.words)], 1) collate "und-x-icu") as small
    ) i
$$;

-- El nivel del 1 al 100, igual que levelFor() en assets/js/levels.js. p_top: lo que pide el último rango.
create function private.level_for(p_points bigint, p_top integer)
returns integer
language sql immutable
set search_path = ''
as $$
    select max(n)
    from generate_series(1, 100) n
    where p_top > 0
      and greatest(p_points, 0) >= greatest(
          n - 1, floor(greatest(p_top, 99)::float8 * power((n - 1)::float8 / 99, 1.45::float8) + 0.5))
$$;

-- El grupo de quien llama y quiénes están en él, por orden alfabético. Es la única puerta entre alumnos:
-- RLS sigue sin dejar leer la fila, los premios ni las criaturas de otro. Sale lo justo para pintar cada
-- tarjeta, sin puntos, premios, rachas, usuario, experiencia ni ids.
create function public.get_classmates()
returns jsonb
language sql stable security definer
set search_path = ''
as $$
    select jsonb_build_object(
        'group', (
            select jsonb_build_object('code', g.code, 'name', g.name, 'is_archived', g.is_archived)
            from public.groups g where g.id = me.group_id),
        'members', (
            select coalesce(jsonb_agg(jsonb_build_object(
                'display_name', m.display_name,
                'is_self', m.id = me.id,
                'rank_name', r.rank_name,
                'theme_key', r.theme_key,
                'level', private.level_for(r.points::bigint, top.points),
                'equipped_pet', (
                    select jsonb_build_object(
                        'species_key', s.key, 'species_name', s.name, 'stage', p.stage, 'stage_name', n.name,
                        'rarity', s.rarity, 'description', s.description)
                    from public.student_bestiary_state b
                    join public.student_pets p on p.student_id = b.student_id and p.species_key = b.equipped_species_key
                    join public.pet_species s on s.key = p.species_key
                    join public.pet_species_stages n on n.species_key = p.species_key and n.stage = p.stage
                    where b.student_id = m.id)
                -- a igual nombre desempata el id, que no dice nada de nadie
                ) order by m.display_name collate "es-x-icu", m.id), '[]')
            from (
                select st.id, coalesce(st.display_name_short, private.short_name(st.display_name)) as display_name
                from public.students st
                where st.group_id = me.group_id
                  and (st.id = me.id or (st.deactivated_at is null and not st.hide_from_classmates))
            ) m
            join public.student_ranks r on r.student_id = m.id
            cross join (select max(k.min_points) as points from public.ranks k) top))
    from public.students me
    where me.id = private.my_student_id()
$$;


-- =============================================================================
-- 5. Las funciones del profesor
--
-- El panel lee estas tablas directamente y las cambia solo por aquí.
-- =============================================================================

create function private.require_admin()
returns void
language plpgsql stable security definer
set search_path = ''
as $$
begin
    if not private.is_admin() then
        raise exception 'Solo el profesor puede administrar los grupos.' using errcode = 'insufficient_privilege';
    end if;
end;
$$;

-- Crea o edita. El id lo genera el panel: repetir tras un corte no crea dos.
create function public.admin_save_group(
    p_group_id uuid, p_code text, p_name text, p_starts_on date default null, p_ends_on date default null
)
returns public.groups
language plpgsql security definer
set search_path = ''
as $$
declare
    v_code  text := upper(regexp_replace(p_code, '\s+', '', 'g'));
    v_name  text := btrim(regexp_replace(p_name, '\s+', ' ', 'g'));
    v_group public.groups;
begin
    perform private.require_admin();
    if p_group_id is null then
        raise exception 'Falta el identificador del grupo.' using errcode = 'invalid_parameter_value';
    end if;
    if v_code is null or v_code !~ '^[A-Z0-9_-]{3,32}$' then
        raise exception 'El código lleva de 3 a 32 letras sin acento, números, guion o guion bajo.' using errcode = 'invalid_parameter_value';
    end if;
    if v_name is null or char_length(v_name) not between 1 and 60 then
        raise exception 'El nombre del grupo lleva de 1 a 60 caracteres.' using errcode = 'invalid_parameter_value';
    end if;
    if p_ends_on < p_starts_on then
        raise exception 'El grupo no puede terminar antes de empezar.' using errcode = 'invalid_parameter_value';
    end if;
    begin
        insert into public.groups as g (id, code, name, starts_on, ends_on)
        values (p_group_id, v_code, v_name, p_starts_on, p_ends_on)
        on conflict (id) do update
        set code = excluded.code, name = excluded.name, starts_on = excluded.starts_on, ends_on = excluded.ends_on
        returning g.* into v_group;
    exception when unique_violation then
        raise exception 'Ya existe un grupo con el código %.', v_code using errcode = 'invalid_parameter_value';
    end;
    return v_group;
end;
$$;

create function public.admin_archive_group(p_group_id uuid, p_archived boolean)
returns public.groups
language plpgsql security definer
set search_path = ''
as $$
declare
    v_group public.groups;
begin
    perform private.require_admin();
    update public.groups g set is_archived = coalesce(p_archived, true) where g.id = p_group_id returning g.* into v_group;
    if not found then
        raise exception 'Ese grupo no existe.' using errcode = 'invalid_parameter_value';
    end if;
    return v_group;
end;
$$;

-- Lo pone en ese grupo, o en ninguno con null. Deja el anterior: solo hay uno a la vez.
create function public.admin_set_student_group(p_student_id uuid, p_group_id uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
    v_archived boolean;
begin
    perform private.require_admin();
    if p_group_id is not null then
        -- que no se archive entre la comprobación y el cambio
        select g.is_archived into v_archived from public.groups g where g.id = p_group_id for share;
        if not found then
            raise exception 'Ese grupo no existe.' using errcode = 'invalid_parameter_value';
        end if;
        if v_archived then
            raise exception 'Ese grupo está archivado. Reactívalo para agregarle alumnos.' using errcode = 'invalid_parameter_value';
        end if;
    end if;
    update public.students s set group_id = p_group_id where s.id = p_student_id;
    if not found then
        raise exception 'Ese alumno no existe.' using errcode = 'invalid_parameter_value';
    end if;
end;
$$;

-- Si aparece ante sus compañeros y con qué nombre. Un nombre vacío vuelve al automático. Devuelve cómo lo ven.
create function public.admin_set_classmate_profile(p_student_id uuid, p_hidden boolean, p_short_name text default null)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
    v_short text := nullif(btrim(regexp_replace(p_short_name, '\s+', ' ', 'g')), '');
    v_shown text;
begin
    perform private.require_admin();
    if char_length(v_short) > 24 then
        raise exception 'El nombre corto lleva hasta 24 caracteres.' using errcode = 'invalid_parameter_value';
    end if;
    update public.students s
    set hide_from_classmates = coalesce(p_hidden, false), display_name_short = v_short
    where s.id = p_student_id
    returning coalesce(s.display_name_short, private.short_name(s.display_name)) into v_shown;
    if not found then
        raise exception 'Ese alumno no existe.' using errcode = 'invalid_parameter_value';
    end if;
    return v_shown;
end;
$$;

create function public.admin_set_group_deck(p_group_id uuid, p_deck_id uuid, p_assigned boolean)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
    perform private.require_admin();
    if p_assigned is not true then
        delete from public.group_decks g where g.group_id = p_group_id and g.deck_id = p_deck_id;
        return;
    end if;
    insert into public.group_decks (group_id, deck_id) values (p_group_id, p_deck_id) on conflict do nothing;
exception when foreign_key_violation then
    raise exception 'Ese grupo o ese mazo ya no existe.' using errcode = 'invalid_parameter_value';
end;
$$;

-- Asigna el tema al grupo, visible u oculto todavía, o lo quita. No cambia para quién es el tema.
create function public.admin_set_group_topic(p_group_id uuid, p_topic_id uuid, p_assigned boolean, p_enabled boolean default true)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
    perform private.require_admin();
    if p_assigned is not true then
        delete from public.group_lesson_topics g where g.group_id = p_group_id and g.topic_id = p_topic_id;
        return;
    end if;
    insert into public.group_lesson_topics (group_id, topic_id, is_enabled)
    values (p_group_id, p_topic_id, coalesce(p_enabled, true))
    on conflict (group_id, topic_id) do update set is_enabled = excluded.is_enabled;
exception when foreign_key_violation then
    raise exception 'Ese grupo o ese tema ya no existe.' using errcode = 'invalid_parameter_value';
end;
$$;


-- =============================================================================
-- 6. RLS y permisos
-- =============================================================================

alter table public.groups enable row level security;
alter table public.group_decks enable row level security;
alter table public.group_lesson_topics enable row level security;

-- Solo el profesor las lee. El alumno conoce su grupo por get_classmates().
create policy admin_read on public.groups for select to authenticated using ((select private.is_admin()));
create policy admin_read on public.group_decks for select to authenticated using ((select private.is_admin()));
create policy admin_read on public.group_lesson_topics for select to authenticated using ((select private.is_admin()));

revoke all on public.groups, public.group_decks, public.group_lesson_topics from public, anon, authenticated;
grant select on public.groups, public.group_decks, public.group_lesson_topics to authenticated;
grant select, insert, update, delete on public.groups, public.group_decks, public.group_lesson_topics to service_role;

revoke all on function
    private.my_topic_ids(), private.short_name(text), private.level_for(bigint, integer), private.require_admin()
from public, anon, authenticated;
-- La política de los temas la evalúa quien consulta.
grant execute on function private.my_topic_ids() to authenticated, service_role;

revoke all on function
    public.get_classmates(),
    public.admin_save_group(uuid, text, text, date, date),
    public.admin_archive_group(uuid, boolean),
    public.admin_set_student_group(uuid, uuid),
    public.admin_set_classmate_profile(uuid, boolean, text),
    public.admin_set_group_deck(uuid, uuid, boolean),
    public.admin_set_group_topic(uuid, uuid, boolean, boolean)
from public, anon;
grant execute on function
    public.get_classmates(),
    public.admin_save_group(uuid, text, text, date, date),
    public.admin_archive_group(uuid, boolean),
    public.admin_set_student_group(uuid, uuid),
    public.admin_set_classmate_profile(uuid, boolean, text),
    public.admin_set_group_deck(uuid, uuid, boolean),
    public.admin_set_group_topic(uuid, uuid, boolean, boolean)
to authenticated;

-- Que la API vea lo nuevo sin esperar.
notify pgrst, 'reload schema';
