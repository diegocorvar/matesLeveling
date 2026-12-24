-- =============================================================================
-- Bestiario y cofres del Grimorio Arcano
--
-- Terminar una sesión da un cofre; abrirlo, una criatura o esencia; y los puntos nuevos hacen crecer
-- a la que se lleva equipada. No cambia puntajes, estrellas ni la repetición espaciada. Todo lo
-- decide el servidor, también el sorteo. El porqué está en «Bestiario y cofres» de
-- supabase/DESIGN.md.
--
--   1. Catálogos
--   2. Ajustes
--   3. Lo que tiene cada alumno
--   4. Ganar un cofre al terminar una sesión
--   5. Los puntos nuevos alimentan al familiar equipado
--   6. Funciones públicas (RPC)
--   7. Los cofres sin abrir, en las celebraciones
--   8. Los 15 logros nuevos
--   9. Row Level Security
--  10. Permisos
--  11. Los logros que ya se habían ganado
-- =============================================================================

-- 'perfect_upgrade' = de una diaria con Perfect, y por eso un nivel mejor.
create type public.chest_source   as enum ('daily', 'extended', 'perfect_upgrade');
create type public.essence_reason as enum ('chest_duplicate', 'invest_evolution');


-- =============================================================================
-- 1. Catálogos. Sin pisar lo que ya esté.
-- =============================================================================

-- Aparte de las rarezas de los logros: aquí la más alta es «mítica» y cada una vale distinta esencia.
create table public.pet_rarities (
    key               text primary key check (key ~ '^[a-z][a-z_]{1,30}$'),
    name              text not null unique check (name = btrim(name) and name <> ''),
    -- Esencia que da una criatura repetida.
    duplicate_essence smallint not null check (duplicate_essence > 0),
    -- De la más común a la menos.
    sort_order        smallint not null unique
);

-- «key» es también el nombre del dibujo: assets/pets/<key>_s<1|2|3>.webp.
create table public.pet_species (
    key         text primary key check (key ~ '^[a-z][a-z0-9_]{1,40}$'),
    name        text not null unique check (name = btrim(name) and name <> ''),
    rarity      text not null references public.pet_rarities (key) on update cascade,
    description text not null check (btrim(description) <> '' and char_length(description) <= 200),
    sort_order  smallint not null unique,
    -- Fuera de los sorteos. Quien ya la tiene la conserva.
    is_active   boolean not null default true
);
create index pet_species_rarity_idx on public.pet_species (rarity);

-- Un nombre por fila, no tres columnas repetidas.
create table public.pet_species_stages (
    species_key text not null references public.pet_species (key) on update cascade on delete cascade,
    stage       smallint not null check (stage between 1 and 3),
    name        text not null unique check (name = btrim(name) and name <> ''),
    primary key (species_key, stage)
);

-- «key» es también el nombre del dibujo: assets/chests/<key>.webp.
create table public.chest_types (
    key               text primary key check (key ~ '^[a-z][a-z_]{1,30}$'),
    name              text not null unique check (name = btrim(name) and name <> ''),
    -- Desde qué rango lo da la sesión diaria. Es la posición del rango (0 = el primero), no su id.
    min_rank_position smallint not null unique check (min_rank_position >= 0),
    -- Nivel, del más sencillo al mejor.
    sort_order        smallint not null unique
);

-- Los pesos de cada cofre suman 100: son porcentajes.
create table public.chest_rarity_odds (
    chest_type text not null references public.chest_types (key) on update cascade on delete cascade,
    rarity     text not null references public.pet_rarities (key) on update cascade,
    weight     smallint not null check (weight between 0 and 100),
    primary key (chest_type, rarity)
);
create index chest_rarity_odds_rarity_idx on public.chest_rarity_odds (rarity);

insert into public.pet_rarities (key, name, duplicate_essence, sort_order)
values ('common', 'Común', 10, 1),
       ('rare', 'Rara', 20, 2),
       ('epic', 'Épica', 40, 3),
       ('mythic', 'Mítica', 80, 4)
on conflict do nothing;

insert into public.pet_species (key, name, rarity, description, sort_order)
values
    ('ajolote_tinta', 'Ajolote de Tinta', 'common',
     'Nada entre renglones y, si le borras una operación, la vuelve a escribir.', 1),
    ('buho_papiro', 'Búho de Papiro', 'common',
     'Se hizo de una página que nadie terminó de leer. Él ya se la sabe.', 2),
    ('zorro_grafito', 'Zorro de Grafito', 'common',
     'Afila la cola contra los márgenes y siempre encuentra el atajo.', 3),
    ('tortuga_abaco', 'Tortuga Ábaco', 'common',
     'Cuenta despacio con las cuentas de su caparazón. Nunca se ha equivocado.', 4),
    ('escarabajo_compas', 'Escarabajo Compás', 'common',
     'Camina en círculos perfectos porque no conoce otra forma de caminar.', 5),
    ('can_tricefalo', 'Can Tricéfalo', 'rare',
     'Una cabeza lee, otra calcula y la tercera revisa el resultado.', 6),
    ('murcielago_astral', 'Murciélago Astral', 'rare',
     'Se orienta con el eco de las estrellas y duerme colgado del signo menos.', 7),
    ('tigre_cuarzo', 'Tigre de Cuarzo', 'rare',
     'Sus rayas son caras de un cristal: cambian según desde dónde lo mires.', 8),
    ('serpiente_fractal', 'Serpiente Fractal', 'rare',
     'Cada escama guarda una serpiente igual, y cada una de esas, otra.', 9),
    ('hipogrifo_runico', 'Hipogrifo Rúnico', 'epic',
     'Lleva en las alas las runas de quienes resolvieron lo que parecía imposible.', 10),
    ('fenix_margen', 'Fénix del Margen', 'epic',
     'Nace de las notas tachadas al margen y arde con cada error corregido.', 11),
    ('golem_angulos', 'Gólem de Ángulos', 'epic',
     'Lo levantaron con escuadra y transportador. Sus esquinas suman lo justo.', 12),
    ('manticora_algebra', 'Mantícora de Álgebra', 'epic',
     'Custodia la incógnita y solo cede el paso a quien sabe despejarla.', 13),
    ('dragon_infinito', 'Dragón del Infinito', 'mythic',
     'Nadie ha visto dónde termina. Hay quien dice que todavía se está dibujando.', 14),
    ('quimera_grimorio', 'Quimera del Grimorio', 'mythic',
     'El Grimorio la soñó juntando a todas las demás en una misma página.', 15)
on conflict do nothing;

insert into public.pet_species_stages (species_key, stage, name)
values
    ('ajolote_tinta', 1, 'Gota de Tinta'),
    ('ajolote_tinta', 2, 'Ajolote Escriba'),
    ('ajolote_tinta', 3, 'Ajolote del Tintero Eterno'),
    ('buho_papiro', 1, 'Polluelo de Papiro'),
    ('buho_papiro', 2, 'Búho Lector'),
    ('buho_papiro', 3, 'Búho de la Gran Biblioteca'),
    ('zorro_grafito', 1, 'Cachorro de Grafito'),
    ('zorro_grafito', 2, 'Zorro Trazador'),
    ('zorro_grafito', 3, 'Zorro de la Línea Infinita'),
    ('tortuga_abaco', 1, 'Tortuguita Contadora'),
    ('tortuga_abaco', 2, 'Tortuga Calculista'),
    ('tortuga_abaco', 3, 'Tortuga de los Mil Cálculos'),
    ('escarabajo_compas', 1, 'Escarabajo Aprendiz'),
    ('escarabajo_compas', 2, 'Escarabajo Geómetra'),
    ('escarabajo_compas', 3, 'Escarabajo del Gran Círculo'),
    ('can_tricefalo', 1, 'Cachorro de Tres Dudas'),
    ('can_tricefalo', 2, 'Can de Tres Miradas'),
    ('can_tricefalo', 3, 'Can de las Tres Respuestas'),
    ('murcielago_astral', 1, 'Cría de la Penumbra'),
    ('murcielago_astral', 2, 'Murciélago Lunar'),
    ('murcielago_astral', 3, 'Murciélago del Eclipse'),
    ('tigre_cuarzo', 1, 'Cachorro de Cuarzo'),
    ('tigre_cuarzo', 2, 'Tigre Tallado'),
    ('tigre_cuarzo', 3, 'Tigre Prismático'),
    ('serpiente_fractal', 1, 'Cría de Espiral'),
    ('serpiente_fractal', 2, 'Serpiente de Doble Espiral'),
    ('serpiente_fractal', 3, 'Serpiente de Mil Espirales'),
    ('hipogrifo_runico', 1, 'Potrillo Alado'),
    ('hipogrifo_runico', 2, 'Hipogrifo Mensajero'),
    ('hipogrifo_runico', 3, 'Hipogrifo de las Altas Runas'),
    ('fenix_margen', 1, 'Polluelo de Brasa'),
    ('fenix_margen', 2, 'Fénix de las Correcciones'),
    ('fenix_margen', 3, 'Fénix de la Última Página'),
    ('golem_angulos', 1, 'Golemito de Escuadra'),
    ('golem_angulos', 2, 'Gólem de Ángulo Recto'),
    ('golem_angulos', 3, 'Gólem del Gran Teorema'),
    ('manticora_algebra', 1, 'Cachorro de Incógnita'),
    ('manticora_algebra', 2, 'Mantícora Despejada'),
    ('manticora_algebra', 3, 'Mantícora Soberana'),
    ('dragon_infinito', 1, 'Dragoncito del Cero'),
    ('dragon_infinito', 2, 'Dragón de las Series'),
    ('dragon_infinito', 3, 'Dragón Sin Final'),
    ('quimera_grimorio', 1, 'Borrador de Quimera'),
    ('quimera_grimorio', 2, 'Quimera de Tres Tintas'),
    ('quimera_grimorio', 3, 'Quimera de Todos los Folios')
on conflict do nothing;

insert into public.chest_types (key, name, min_rank_position, sort_order)
values ('pergamino', 'Cofre de Pergamino', 0, 1),
       ('cuarzo', 'Cofre de Cuarzo', 2, 2),
       ('astral', 'Cofre Astral', 4, 3),
       ('mitico', 'Cofre Mítico', 6, 4)
on conflict do nothing;

insert into public.chest_rarity_odds (chest_type, rarity, weight)
values ('pergamino', 'common', 70), ('pergamino', 'rare', 24), ('pergamino', 'epic', 5), ('pergamino', 'mythic', 1),
       ('cuarzo', 'common', 45), ('cuarzo', 'rare', 38), ('cuarzo', 'epic', 14), ('cuarzo', 'mythic', 3),
       ('astral', 'common', 20), ('astral', 'rare', 40), ('astral', 'epic', 32), ('astral', 'mythic', 8),
       ('mitico', 'common', 0), ('mitico', 'rare', 30), ('mitico', 'epic', 50), ('mitico', 'mythic', 20)
on conflict do nothing;


-- =============================================================================
-- 2. Ajustes
-- =============================================================================

alter table public.app_settings
    -- Experiencia total, contada desde la etapa 1, para poder pasar a la 2 y a la 3.
    add column pet_stage2_xp integer not null default 150 check (pet_stage2_xp between 1 and 100000),
    add column pet_stage3_xp integer not null default 700 check (pet_stage3_xp between 2 and 100000),
    -- El seguro: a más tardar en este cofre sale una épica, o una mítica.
    add column pet_pity_epic_threshold smallint not null default 10 check (pet_pity_epic_threshold between 1 and 1000),
    add column pet_pity_mythic_threshold smallint not null default 35 check (pet_pity_mythic_threshold between 1 and 1000),
    add constraint app_settings_pet_stages check (pet_stage3_xp > pet_stage2_xp),
    add constraint app_settings_pet_pity check (pet_pity_mythic_threshold >= pet_pity_epic_threshold);


-- =============================================================================
-- 3. Lo que tiene cada alumno. Solo escriben las funciones de abajo.
-- =============================================================================

-- La llave impide tener dos veces la misma especie. Una criatura no se enferma, no decae ni se pierde.
create table public.student_pets (
    student_id        uuid not null references public.students (id) on delete cascade,
    species_key       text not null references public.pet_species (key) on update cascade,
    stage             smallint not null default 1 check (stage between 1 and 3),
    -- Acumulada desde que nació: evolucionar no la gasta.
    xp                integer not null default 0 check (xp >= 0),
    times_obtained    integer not null default 1 check (times_obtained >= 1),
    first_obtained_at timestamptz not null default now(),
    evolved_s2_at     timestamptz,
    evolved_s3_at     timestamptz,
    primary key (student_id, species_key),
    check ((stage >= 2) = (evolved_s2_at is not null)),
    check ((stage = 3) = (evolved_s3_at is not null))
);
create index student_pets_species_idx on public.student_pets (species_key);

-- Una fila por alumno, desde su primer cofre abierto. Sin fila = todo en cero.
create table public.student_bestiary_state (
    student_id           uuid primary key references public.students (id) on delete cascade,
    equipped_species_key text,
    -- Cofres seguidos sin una épica (o mejor), y sin una mítica.
    pity_epic_counter    integer not null default 0 check (pity_epic_counter >= 0),
    pity_mythic_counter  integer not null default 0 check (pity_mythic_counter >= 0),
    -- Suma de essence_ledger. Solo la mueve private.move_essence(), que escribe las dos.
    essence_balance      integer not null default 0 check (essence_balance >= 0),
    -- Solo se equipa una criatura que se tiene.
    foreign key (student_id, equipped_species_key)
        references public.student_pets (student_id, species_key) on update cascade
);
create index student_bestiary_state_equipped_idx on public.student_bestiary_state (student_id, equipped_species_key);

create table public.student_chests (
    id                    uuid primary key default gen_random_uuid(),
    student_id            uuid not null references public.students (id) on delete cascade,
    chest_type            text not null references public.chest_types (key) on update cascade,
    source                public.chest_source not null,
    source_session_id     uuid,
    -- Día de Ciudad de México.
    awarded_on            date not null,
    created_at            timestamptz not null default now(),
    -- null = sin abrir. Lo que salió se guarda en la misma fila: es de ese cofre y no cambia.
    opened_at             timestamptz,
    result_species_key    text references public.pet_species (key) on update cascade,
    result_is_duplicate   boolean,
    -- La esencia que dio entonces; 0 si la criatura era nueva.
    result_essence        integer,
    -- Qué seguro la garantizó, si hizo falta.
    triggered_pity_rarity text references public.pet_rarities (key) on update cascade,
    foreign key (source_session_id, student_id) references public.study_sessions (id, student_id)
        on delete set null (source_session_id),
    check (triggered_pity_rarity in ('epic', 'mythic')),
    check ((opened_at is null and result_species_key is null and result_is_duplicate is null
            and result_essence is null and triggered_pity_rarity is null)
           or (opened_at is not null and result_species_key is not null and result_is_duplicate is not null
               and result_essence is not null and result_essence >= 0 and result_is_duplicate = (result_essence > 0)))
);
-- Un cofre por sesión, aunque la cierren dos pestañas a la vez.
create unique index student_chests_session_key on public.student_chests (source_session_id)
    where source_session_id is not null;
-- Y como mucho uno de «Seguir estudiando» al día.
create unique index student_chests_one_extended_key on public.student_chests (student_id, awarded_on)
    where source = 'extended';
create index student_chests_student_idx on public.student_chests (student_id, created_at);
create index student_chests_type_idx on public.student_chests (chest_type);
create index student_chests_species_idx on public.student_chests (result_species_key);
create index student_chests_pity_idx on public.student_chests (triggered_pity_rarity);

-- De dónde salió y en qué se gastó cada punto de esencia. Solo se agregan filas.
create table public.essence_ledger (
    id          uuid primary key default gen_random_uuid(),
    student_id  uuid not null references public.students (id) on delete cascade,
    reason      public.essence_reason not null,
    delta       integer not null check (delta <> 0),
    -- La repetida que la dio, o la que la recibió.
    species_key text references public.pet_species (key) on update cascade,
    created_at  timestamptz not null default now(),
    check ((reason = 'chest_duplicate') = (delta > 0))
);
create index essence_ledger_student_idx on public.essence_ledger (student_id, created_at);
create index essence_ledger_species_idx on public.essence_ledger (species_key);


-- =============================================================================
-- 4. Ganar un cofre al terminar una sesión
-- =============================================================================

-- Diaria: el cofre de su rango de hoy, y uno mejor si la cerró con Perfect. Extendida: el más sencillo,
-- si acertó 7 de cada 10 sin fallarlas antes y hoy no ha ganado otro así. Repetirla no da otro.
create function private.award_chest(p_session_id uuid, p_perfect boolean, p_at timestamptz)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
    v_session  public.study_sessions;
    v_level    smallint;
    v_better   smallint;
    v_cards    integer;
    v_hits     integer;
begin
    select s.* into v_session from public.study_sessions s where s.id = p_session_id and s.completed_at is not null;
    if not found then
        return;
    end if;

    if v_session.kind = 'extended' then
        -- Tarjetas, no respuestas: repetir un paso de una ya acertada no cuenta en ningún sentido.
        select count(distinct a.card_id) into v_cards
        from public.study_answers a
        where a.session_id = p_session_id and a.outcome <> 'almost' and not a.is_step;
        select r.first_try into v_hits from public.session_results r where r.session_id = p_session_id;
        if v_cards = 0 or v_hits * 100 < v_cards * 70 then
            return;
        end if;
        select min(t.sort_order) into v_level from public.chest_types t;
    else
        select max(t.sort_order) into v_level
        from public.chest_types t
        where t.min_rank_position <= (
            select count(*) - 1 from public.ranks k
            join public.student_totals p on p.student_id = v_session.student_id and k.min_points <= p.points);
        -- Si el primer rango pidiera más puntos de los que tiene, el más sencillo.
        v_level := coalesce(v_level, (select min(t.sort_order) from public.chest_types t));
        if p_perfect then
            select min(t.sort_order) into v_better from public.chest_types t where t.sort_order > v_level;
        end if;
    end if;

    insert into public.student_chests (student_id, chest_type, source, source_session_id, awarded_on, created_at)
    select v_session.student_id, t.key,
           case when v_session.kind = 'extended' then 'extended'
                when v_better is not null then 'perfect_upgrade'
                else 'daily' end::public.chest_source,
           p_session_id, private.local_date(p_at), p_at
    from public.chest_types t
    where t.sort_order = coalesce(v_better, v_level)
    on conflict do nothing;
end;
$$;

-- Igual que antes, más la línea que otorga el cofre. Va aquí, y no en complete_session(), porque
-- record_answer() también cierra la diaria que se quedó abierta al seguir estudiando.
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
    perform private.award_chest(finish_session.session_id, perfect, p_at);
    -- Incluye las que cayeron durante la sesión.
    select count(*) into stars from public.weekly_star_awards w
    where w.student_id = p_student_id and w.awarded_at >= v_started;

    -- Subida de rango: se anuncia hasta que el alumno la ve; la anota acknowledge_celebrations().
    select r.rank_id into rank_up_id from private.uncelebrated_rank(p_student_id) r;
end;
$$;


-- =============================================================================
-- 5. Los puntos nuevos alimentan al familiar equipado
--
-- Los de la app, en cada respuesta que los da; los de clase, al otorgarlos. Las correcciones no suman
-- ni restan. En la etapa 3 ya no crece, y nunca pasa de lo que hace falta para llegar a ella.
-- =============================================================================

create function private.feed_equipped_pet()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
    v_student uuid;
    v_points  integer;
begin
    if tg_table_name = 'study_answers' then
        select s.student_id into v_student from public.study_sessions s where s.id = new.session_id;
        v_points := new.points_awarded;
    else
        v_student := new.student_id;
        v_points := new.amount;
    end if;
    update public.student_pets p
    set xp = greatest(p.xp, least(p.xp + v_points, g.pet_stage3_xp))
    from public.student_bestiary_state b, public.app_settings g
    where b.student_id = v_student and p.student_id = b.student_id and p.species_key = b.equipped_species_key
      and p.stage < 3;
    return null;
end;
$$;

create trigger study_answers_feed_pet
    after insert on public.study_answers
    for each row when (new.points_awarded > 0) execute function private.feed_equipped_pet();
create trigger manual_rewards_feed_pet
    after insert on public.manual_rewards
    for each row when (new.origin = 'class' and new.kind = 'points' and new.amount > 0)
    execute function private.feed_equipped_pet();


-- =============================================================================
-- 6. Funciones públicas (RPC). Nunca reciben de qué alumno se trata: lo sacan de la sesión.
-- =============================================================================

-- El único lugar que mueve esencia: el saldo y su renglón, juntos.
create function private.move_essence(p_student_id uuid, p_reason public.essence_reason, p_delta integer, p_species_key text)
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
    v_balance integer;
begin
    insert into public.essence_ledger (student_id, reason, delta, species_key)
    values (p_student_id, p_reason, p_delta, p_species_key);
    update public.student_bestiary_state b set essence_balance = b.essence_balance + p_delta
    where b.student_id = p_student_id
    returning b.essence_balance into v_balance;
    return v_balance;
end;
$$;

-- Qué rareza corresponde a un número de 0 a 99 en ese cofre: los pesos, uno detrás de otro.
create function private.chest_rarity(p_chest_type text, p_roll integer)
returns text
language sql stable security definer
set search_path = ''
as $$
    select x.rarity
    from (select o.rarity, r.sort_order, sum(o.weight) over (order by r.sort_order) as upto
          from public.chest_rarity_odds o
          join public.pet_rarities r on r.key = o.rarity
          where o.chest_type = p_chest_type) x
    where p_roll < x.upto
    order by x.sort_order limit 1
$$;

-- Logros recién desbloqueados, listos para mostrar.
create function private.new_achievements(p_student_id uuid)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
    v_new text[];
begin
    select array_agg(n.key) into v_new from private.evaluate_achievements(p_student_id) as n (key);
    return (
        select coalesce(jsonb_agg(jsonb_build_object('key', a.key, 'title', a.title, 'description', a.description,
                                                     'rarity', a.rarity, 'icon_key', a.icon_key)
                                  order by a.sort_order), '[]')
        from public.achievements a where a.key = any (v_new));
end;
$$;

-- La misma de antes, y además devuelve el cofre que dio esa sesión.
drop function public.complete_session();
create function public.complete_session(
    out completed boolean, out kind public.session_kind, out session_id uuid,
    -- Lo que falta en esa sesión, y lo que queda para «Seguir estudiando».
    out pending_cards integer, out extended_cards integer,
    out graded integer, out evaluable integer, out first_try integer, out corrected integer,
    out points integer, out stars integer, out flawless boolean, out perfect boolean,
    out rank_up_id smallint,
    -- Los que se desbloquearon con este cierre, listos para mostrar.
    out new_achievements jsonb,
    -- { id, chest_type, name, upgraded }, o null si no dio ninguno. «upgraded»: subió por el Perfect.
    out awarded_chest jsonb
)
language plpgsql security definer
set search_path = ''
as $$
declare
    v_student uuid := private.my_student_id();
begin
    select r.completed, r.kind, r.session_id, r.pending_cards, r.extended_cards, r.graded, r.evaluable,
           r.first_try, r.corrected, r.points, r.stars, r.flawless, r.perfect, r.rank_up_id
    into completed, kind, session_id, pending_cards, extended_cards, graded, evaluable,
         first_try, corrected, points, stars, flawless, perfect, rank_up_id
    from private.finish_session(v_student, now()) r;

    new_achievements := '[]';
    if completed then
        new_achievements := private.new_achievements(v_student);
        select jsonb_build_object('id', c.id, 'chest_type', t.key, 'name', t.name,
                                  'upgraded', c.source = 'perfect_upgrade')
        into awarded_chest
        from public.student_chests c join public.chest_types t on t.key = c.chest_type
        where c.source_session_id = complete_session.session_id;
    end if;
end;
$$;

-- Abre un cofre propio. El sorteo es del servidor: el navegador solo dice cuál. Abrirlo otra vez
-- devuelve lo mismo que salió, sin volver a sortear.
create function public.open_chest(p_chest_id uuid)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
    v_student  uuid := private.my_student_id();
    v_chest    public.student_chests;
    v_state    public.student_bestiary_state;
    v_cfg      public.app_settings;
    v_rarity   text;
    v_pity     text;
    v_species  text;
    v_essence  integer := 0;
    v_repeated boolean;
    v_new      jsonb := '[]';
begin
    perform private.lock_active_student(v_student);
    insert into public.student_bestiary_state (student_id) values (v_student) on conflict do nothing;
    select b.* into v_state from public.student_bestiary_state b where b.student_id = v_student for update;
    select c.* into v_chest from public.student_chests c
    where c.id = p_chest_id and c.student_id = v_student for update;
    if not found then
        raise exception 'Ese cofre no está en tu Bestiario.' using errcode = 'invalid_parameter_value';
    end if;

    if v_chest.opened_at is null then
        select g.* into v_cfg from public.app_settings g;
        v_rarity := private.chest_rarity(v_chest.chest_type, floor(random() * 100)::integer);
        -- El seguro. El de épica garantiza «al menos» una épica: si la suerte ya dio una mítica, se queda.
        if v_state.pity_mythic_counter + 1 >= v_cfg.pet_pity_mythic_threshold then
            v_rarity := 'mythic';
            v_pity := 'mythic';
        elsif v_state.pity_epic_counter + 1 >= v_cfg.pet_pity_epic_threshold and v_rarity <> 'mythic' then
            v_rarity := 'epic';
            v_pity := 'epic';
        end if;
        select s.key into v_species from public.pet_species s
        where s.rarity = v_rarity and s.is_active order by random() limit 1;
        if not found then
            raise exception 'Falta configurar el Bestiario.' using errcode = 'no_data_found';
        end if;

        insert into public.student_pets as p (student_id, species_key) values (v_student, v_species)
        on conflict (student_id, species_key) do update set times_obtained = p.times_obtained + 1
        returning p.times_obtained > 1 into v_repeated;
        if v_repeated then
            select r.duplicate_essence into v_essence from public.pet_rarities r where r.key = v_rarity;
            perform private.move_essence(v_student, 'chest_duplicate', v_essence, v_species);
        end if;
        update public.student_bestiary_state b
        set pity_epic_counter = case when v_rarity in ('epic', 'mythic') then 0 else b.pity_epic_counter + 1 end,
            pity_mythic_counter = case when v_rarity = 'mythic' then 0 else b.pity_mythic_counter + 1 end,
            equipped_species_key = coalesce(b.equipped_species_key, v_species)
        where b.student_id = v_student;
        update public.student_chests c
        set opened_at = now(), result_species_key = v_species, result_is_duplicate = v_repeated,
            result_essence = v_essence, triggered_pity_rarity = v_pity
        where c.id = p_chest_id;
        v_new := private.new_achievements(v_student);
    end if;

    return (
        select jsonb_build_object(
            'id', c.id, 'chest_type', c.chest_type, 'opened_at', c.opened_at,
            'species_key', s.key, 'species_name', s.name, 'stage_name', g.name, 'rarity', s.rarity,
            'is_duplicate', c.result_is_duplicate, 'essence', c.result_essence,
            'pity', c.triggered_pity_rarity, 'is_equipped', b.equipped_species_key = s.key,
            'essence_balance', b.essence_balance,
            'pity_epic_counter', b.pity_epic_counter, 'pity_mythic_counter', b.pity_mythic_counter,
            'new_achievements', v_new)
        from public.student_chests c
        join public.pet_species s on s.key = c.result_species_key
        join public.pet_species_stages g on g.species_key = s.key and g.stage = 1
        join public.student_bestiary_state b on b.student_id = c.student_id
        where c.id = p_chest_id);
end;
$$;

-- Los puntos nuevos irán a esta criatura.
create function public.equip_pet(p_species_key text)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
    v_student uuid := private.my_student_id();
begin
    perform private.lock_active_student(v_student);
    if not exists (select 1 from public.student_pets p where p.student_id = v_student and p.species_key = p_species_key) then
        raise exception 'Todavía no tienes esa criatura.' using errcode = 'invalid_parameter_value';
    end if;
    update public.student_bestiary_state b set equipped_species_key = p_species_key where b.student_id = v_student;
end;
$$;

-- Convierte esencia en experiencia, uno a uno. Solo gasta lo que hace falta para la etapa 3.
create function public.invest_essence(
    p_species_key text, p_amount integer,
    out invested integer, out xp integer, out essence_balance integer
)
language plpgsql security definer
set search_path = ''
as $$
declare
    v_student uuid := private.my_student_id();
    v_pet     public.student_pets;
    v_cap     integer;
    v_balance integer;
begin
    if p_amount is null or p_amount <= 0 then
        raise exception 'Indica cuánta esencia quieres invertir.' using errcode = 'invalid_parameter_value';
    end if;
    perform private.lock_active_student(v_student);
    select b.essence_balance into v_balance from public.student_bestiary_state b where b.student_id = v_student for update;
    select p.* into v_pet from public.student_pets p
    where p.student_id = v_student and p.species_key = p_species_key for update;
    if not found then
        raise exception 'Todavía no tienes esa criatura.' using errcode = 'invalid_parameter_value';
    end if;
    select g.pet_stage3_xp into v_cap from public.app_settings g;
    if v_pet.stage = 3 then
        raise exception 'Ya está en su etapa máxima.' using errcode = 'invalid_parameter_value';
    end if;
    invested := least(p_amount, v_cap - v_pet.xp);
    if invested <= 0 then
        raise exception 'Ya tiene toda la experiencia que necesita: evoluciónala.' using errcode = 'invalid_parameter_value';
    end if;
    if v_balance < invested then
        raise exception 'No tienes suficiente esencia.' using errcode = 'invalid_parameter_value';
    end if;
    essence_balance := private.move_essence(v_student, 'invest_evolution', -invested, p_species_key);
    update public.student_pets p set xp = p.xp + invested
    where p.student_id = v_student and p.species_key = p_species_key
    returning p.xp into xp;
end;
$$;

-- Pasa a la siguiente etapa. La experiencia no se gasta.
create function public.evolve_pet(
    p_species_key text,
    out stage smallint, out stage_name text, out new_achievements jsonb
)
language plpgsql security definer
set search_path = ''
as $$
declare
    v_student uuid := private.my_student_id();
    v_pet     public.student_pets;
    v_cfg     public.app_settings;
begin
    perform private.lock_active_student(v_student);
    select p.* into v_pet from public.student_pets p
    where p.student_id = v_student and p.species_key = p_species_key for update;
    if not found then
        raise exception 'Todavía no tienes esa criatura.' using errcode = 'invalid_parameter_value';
    end if;
    if v_pet.stage = 3 then
        raise exception 'Ya está en su etapa máxima.' using errcode = 'invalid_parameter_value';
    end if;
    select g.* into v_cfg from public.app_settings g;
    if v_pet.xp < (case v_pet.stage when 1 then v_cfg.pet_stage2_xp else v_cfg.pet_stage3_xp end) then
        raise exception 'Todavía le falta experiencia para evolucionar.' using errcode = 'invalid_parameter_value';
    end if;
    update public.student_pets p
    set stage = v_pet.stage + 1,
        evolved_s2_at = coalesce(p.evolved_s2_at, now()),
        evolved_s3_at = case when v_pet.stage = 2 then now() end
    where p.student_id = v_student and p.species_key = p_species_key
    returning p.stage into stage;
    select g.name into stage_name from public.pet_species_stages g
    where g.species_key = p_species_key and g.stage = evolve_pet.stage;
    new_achievements := private.new_achievements(v_student);
end;
$$;

-- Todo lo que pinta la página, en una llamada. De una especie sin descubrir solo salen su rareza y la
-- llave de su silueta: ni nombre, ni historia, ni etapas. null si quien llama no es un alumno activo.
create function public.get_bestiary()
returns jsonb
language sql stable security definer
set search_path = ''
as $$
    select jsonb_build_object(
        'species', (
            select jsonb_agg(jsonb_build_object(
                'key', s.key, 'rarity', s.rarity, 'owned', p.species_key is not null,
                'name', case when p.species_key is not null then s.name end,
                'description', case when p.species_key is not null then s.description end,
                'stages', case when p.species_key is not null then (
                    select jsonb_agg(g.name order by g.stage) from public.pet_species_stages g where g.species_key = s.key) end,
                'stage', p.stage, 'xp', p.xp, 'times_obtained', p.times_obtained,
                'first_obtained_at', p.first_obtained_at,
                'is_equipped', coalesce(b.equipped_species_key = s.key, false)) order by s.sort_order)
            from public.pet_species s
            left join public.student_pets p on p.species_key = s.key and p.student_id = me.id
            where s.is_active or p.species_key is not null),
        'chests', (
            select coalesce(jsonb_agg(jsonb_build_object(
                'id', c.id, 'chest_type', c.chest_type, 'name', t.name, 'source', c.source, 'awarded_on', c.awarded_on)
                order by c.created_at, c.id), '[]')
            from public.student_chests c join public.chest_types t on t.key = c.chest_type
            where c.student_id = me.id and c.opened_at is null),
        'essence', coalesce(b.essence_balance, 0),
        'pity_epic_counter', coalesce(b.pity_epic_counter, 0),
        'pity_mythic_counter', coalesce(b.pity_mythic_counter, 0),
        'pity_epic_threshold', cfg.pet_pity_epic_threshold,
        'pity_mythic_threshold', cfg.pet_pity_mythic_threshold,
        'stage2_xp', cfg.pet_stage2_xp,
        'stage3_xp', cfg.pet_stage3_xp,
        'rarities', (
            select jsonb_agg(jsonb_build_object('key', r.key, 'name', r.name, 'duplicate_essence', r.duplicate_essence)
                             order by r.sort_order) from public.pet_rarities r),
        'odds', (
            select jsonb_agg(jsonb_build_object('key', t.key, 'name', t.name, 'min_rank_position', t.min_rank_position,
                'weights', (select jsonb_object_agg(o.rarity, o.weight) from public.chest_rarity_odds o where o.chest_type = t.key))
                order by t.sort_order) from public.chest_types t))
    from (select private.my_student_id() as id) me
    cross join public.app_settings cfg
    left join public.student_bestiary_state b on b.student_id = me.id
    where me.id is not null
$$;


-- =============================================================================
-- 7. Los cofres sin abrir, en las celebraciones
--
-- Van entre el rango y los logros: ese es el orden en que se presentan. Un valor recién agregado a un
-- enum no se puede usar en la misma transacción, así que el tipo se vuelve a crear con las dos
-- funciones que lo mencionan. private.uncelebrated_awards() es la de antes, sin cambios.
-- =============================================================================

drop function public.get_pending_celebrations();
drop function private.uncelebrated_awards(uuid);
drop type public.celebration_kind;
create type public.celebration_kind as enum ('points_class', 'perfect', 'star', 'rank_up', 'chest', 'achievement');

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

-- Una fila por tarjeta, en el orden en que se presentan. Los premios del mismo tipo y origen van
-- juntos: «amount» es la suma, y «awarded_on» y «refs» traen la fecha y el identificador de cada uno.
-- Un cofre deja de salir al abrirlo, no al darlo por visto: acknowledge_celebrations() ignora su ref.
-- La nota del profesor no sale por aquí.
create function public.get_pending_celebrations()
returns table (
    kind public.celebration_kind,
    -- 'app' o 'class'; en un cofre, de qué sesión salió; null en rangos y logros.
    source text,
    amount bigint, awarded_on date[],
    -- Nombre del rango según el género, del cofre o del logro.
    title text, description text, rarity public.achievement_rarity,
    -- Dibujo del logro o del cofre.
    icon_key text, theme_key text,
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
               null::timestamptz as earned_at, null::smallint as sort_order
        from me cross join lateral private.uncelebrated_awards(me.id) u
        group by u.kind, u.source
        union all
        select 'rank_up', null, null, null, r.rank_name, null, null, null, r.theme_key,
               array['rank:' || r.rank_id], null, null
        from me cross join lateral private.uncelebrated_rank(me.id) r
        union all
        select 'chest', c.source::text, 1, array[c.awarded_on], t.name, null, null, t.key, null,
               array['chest:' || c.id], c.created_at, t.sort_order
        from me
        join public.student_chests c on c.student_id = me.id and c.opened_at is null
        join public.chest_types t on t.key = c.chest_type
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
    -- los cofres, por antigüedad y no por origen
    order by c.kind, case when c.kind <> 'chest' then c.source end, c.earned_at, c.sort_order
$$;


-- =============================================================================
-- 8. Los 15 logros nuevos
-- =============================================================================

-- El secreto sigue al final del álbum.
update public.achievement_categories set sort_order = 8 where key = 'secreto' and sort_order = 7;
insert into public.achievement_categories (key, title, sort_order)
values ('bestiario', 'Bestiario', 7)
on conflict do nothing;

insert into public.achievements (key, category_key, title, description, rarity, icon_key, is_secret, sort_order)
values
    ('primer_pacto', 'bestiario', 'Primer pacto',
     'Abre tu primer cofre.', 'common', 'primer_pacto', false, 18),
    ('bestiario_en_marcha', 'bestiario', 'Bestiario en marcha',
     'Descubre 5 especies distintas.', 'common', 'bestiario_en_marcha', false, 19),
    ('folio_tras_folio', 'constancia', 'Folio tras folio',
     'Reúne 20 días activos. No hace falta que sean seguidos.', 'common', 'folio_tras_folio', false, 20),
    ('metamorfosis', 'bestiario', 'Metamorfosis',
     'Evoluciona a una criatura por primera vez.', 'rare', 'metamorfosis', false, 21),
    ('sello_de_bronce', 'maestria', 'Sello de bronce',
     'Ten 50 tarjetas aprendidas, ya en repaso, al mismo tiempo.', 'rare', 'sello_de_bronce', false, 22),
    ('doble_sello', 'taller', 'Doble sello',
     'Completa las 8 clases de 2 paquetes.', 'rare', 'doble_sello', false, 23),
    ('arca_llena', 'taller', 'Arca llena',
     'Gana 30 estrellas en total, entre la app y la clase.', 'rare', 'arca_llena', false, 24),
    ('guardian_del_bestiario', 'bestiario', 'Guardián del bestiario',
     'Descubre 10 especies distintas.', 'rare', 'guardian_del_bestiario', false, 25),
    ('pluma_de_obsidiana', 'racha', 'Pluma de obsidiana',
     'Gana 10 Perfects en la app. Los de clase no cuentan.', 'epic', 'pluma_de_obsidiana', false, 26),
    ('seis_lunas', 'constancia', 'Seis lunas',
     'Gana al menos una estrella en la app 6 semanas seguidas.', 'epic', 'seis_lunas', false, 27),
    ('archivo_viviente', 'maestria', 'Archivo viviente',
     'Ten 15 tarjetas que no toque repasar en 45 días o más.', 'epic', 'archivo_viviente', false, 28),
    ('centuria_arcana', 'constancia', 'Centuria arcana',
     'Reúne 80 días activos. No hace falta que sean seguidos.', 'legendary', 'centuria_arcana', false, 29),
    ('ascenso_mitico', 'bestiario', 'Ascenso mítico',
     'Lleva a una criatura hasta su etapa 3.', 'legendary', 'ascenso_mitico', false, 30),
    ('vinculo_mitico', 'bestiario', 'Vínculo mítico',
     'Descubre una criatura mítica.', 'legendary', 'vinculo_mitico', false, 31),
    ('cronista_del_taller', 'bestiario', 'Cronista del taller',
     'Descubre 13 de las 15 especies.', 'legendary', 'cronista_del_taller', false, 32)
on conflict do nothing;

-- La otra mitad de private.achievement_evidence(), con el mismo trato: por cada logro cumplido, la
-- primera vez que se cumplió.
create function private.bestiary_evidence(p_student_id uuid)
returns table (achievement_key text, earned_at timestamptz, session_id uuid)
language sql stable security definer
set search_path = ''
as $$
    -- Las que piden varias de algo: cuándo llegó la número n.
    with species as (
        select p.first_obtained_at as at, row_number() over (order by p.first_obtained_at, p.species_key) as n
        from public.student_pets p where p.student_id = p_student_id
    ),
    days as (
        select (d.study_date + time '12:00') at time zone 'America/Mexico_City' as at,
               row_number() over (order by d.study_date) as n
        from public.study_days d where d.student_id = p_student_id
    )
    (select 'primer_pacto', c.opened_at, null::uuid
     from public.student_chests c
     where c.student_id = p_student_id and c.opened_at is not null
     order by c.opened_at limit 1)

    union all
    select g.key, s.at, null
    from (values ('bestiario_en_marcha', 5), ('guardian_del_bestiario', 10), ('cronista_del_taller', 13)) g (key, goal)
    join species s on s.n = g.goal

    union all
    select g.key, d.at, null
    from (values ('folio_tras_folio', 20), ('centuria_arcana', 80)) g (key, goal)
    join days d on d.n = g.goal

    union all
    select g.key, g.at, null
    from (select min(p.evolved_s2_at) as s2, min(p.evolved_s3_at) as s3,
                 min(p.first_obtained_at) filter (where s.rarity = 'mythic') as mythic
          from public.student_pets p join public.pet_species s on s.key = p.species_key
          where p.student_id = p_student_id) x
    cross join lateral (values ('metamorfosis', x.s2), ('ascenso_mitico', x.s3), ('vinculo_mitico', x.mythic)) g (key, at)
    where g.at is not null

    union all
    -- El repaso solo guarda cómo está hoy cada tarjeta, así que la fecha es la de la última respuesta.
    select g.key, coalesce(l.answered_at, now()), l.session_id
    from (select count(*) as learned, count(*) filter (where p.interval_days >= 45) as lasting
          from public.card_progress p
          where p.student_id = p_student_id and p.status = 'review') x
    cross join lateral (values ('sello_de_bronce', x.learned >= 50), ('archivo_viviente', x.lasting >= 15)) g (key, reached)
    left join lateral (
        select a.answered_at, a.session_id
        from public.study_answers a join public.study_sessions s on s.id = a.session_id
        where s.student_id = p_student_id
        order by a.answered_at desc limit 1
    ) l on true
    where g.reached

    union all
    -- Como «octavo sello»: los sellos no guardan cuándo se pusieron.
    select 'doble_sello', (y.last_class + time '12:00') at time zone 'America/Mexico_City', null
    from (select max(t.attended_on) as last_class, row_number() over (order by max(t.attended_on), p.pack_id) as n
          from public.class_pack_status p
          join public.class_stamps t on t.pack_id = p.pack_id
          where p.student_id = p_student_id and p.status = 'agotada'
          group by p.pack_id) y
    where y.n = 2

    union all
    -- Ganadas, no las que quedan: canjearlas no las quita. Las correcciones no cuentan.
    (select 'arca_llena', r.at, null
     from (select x.at, sum(x.stars) over (order by x.at) as running
           from (select w.awarded_at as at, 1 as stars
                 from public.weekly_star_awards w where w.student_id = p_student_id
                 union all
                 select m.created_at, m.amount
                 from public.manual_rewards m
                 where m.student_id = p_student_id and m.kind = 'stars' and m.origin = 'class' and m.amount > 0) x) r
     where r.running >= 30
     order by r.at limit 1)

    union all
    select 'pluma_de_obsidiana', coalesce(s.completed_at, s.started_at), s.id
    from (select p.session_id, row_number() over (order by p.study_date) as n
          from public.perfect_awards p where p.student_id = p_student_id) x
    join public.study_sessions s on s.id = x.session_id
    where x.n = 10

    union all
    -- Como «llama perenne», con 6 semanas.
    (select 'seis_lunas', r.first_at, null
     from (select i.first_at, row_number() over (partition by i.island order by i.week_start) as n
           from (select w.week_start, min(w.awarded_at) as first_at,
                        w.week_start - 7 * (row_number() over (order by w.week_start))::integer as island
                 from public.weekly_star_awards w
                 where w.student_id = p_student_id
                 group by w.week_start) i) r
     where r.n = 6
     order by r.first_at limit 1)
$$;

-- La misma de antes, con las dos mitades de la evidencia.
create or replace function private.evaluate_achievements(p_student_id uuid)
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
        from (select * from private.achievement_evidence(p_student_id)
              union all
              select * from private.bestiary_evidence(p_student_id)) e
        join public.achievements a on a.key = e.achievement_key and a.is_active
        on conflict (student_id, achievement_key) do nothing
        returning u.achievement_key;
end;
$$;


-- =============================================================================
-- 9. Row Level Security. Nadie escribe desde el navegador, tampoco el profesor.
-- =============================================================================

alter table public.pet_rarities           enable row level security;
alter table public.pet_species            enable row level security;
alter table public.pet_species_stages     enable row level security;
alter table public.chest_types            enable row level security;
alter table public.chest_rarity_odds      enable row level security;
alter table public.student_pets           enable row level security;
alter table public.student_bestiary_state enable row level security;
alter table public.student_chests         enable row level security;
alter table public.essence_ledger         enable row level security;

create policy anyone_reads on public.pet_rarities       for select to authenticated using (true);
create policy anyone_reads on public.pet_species        for select to authenticated using (true);
create policy anyone_reads on public.pet_species_stages for select to authenticated using (true);
create policy anyone_reads on public.chest_types        for select to authenticated using (true);
create policy anyone_reads on public.chest_rarity_odds  for select to authenticated using (true);

create policy admin_read on public.student_pets for select to authenticated using ((select private.is_admin()));
create policy student_read_own on public.student_pets for select to authenticated
    using (student_id = (select private.my_student_id()));
create policy admin_read on public.student_bestiary_state for select to authenticated using ((select private.is_admin()));
create policy student_read_own on public.student_bestiary_state for select to authenticated
    using (student_id = (select private.my_student_id()));
create policy admin_read on public.student_chests for select to authenticated using ((select private.is_admin()));
create policy student_read_own on public.student_chests for select to authenticated
    using (student_id = (select private.my_student_id()));
create policy admin_read on public.essence_ledger for select to authenticated using ((select private.is_admin()));
create policy student_read_own on public.essence_ledger for select to authenticated
    using (student_id = (select private.my_student_id()));


-- =============================================================================
-- 10. Permisos. Lo nuevo nace abierto en algunos proyectos: se cierra y se concede lo justo.
-- =============================================================================

revoke all on public.pet_rarities, public.pet_species, public.pet_species_stages, public.chest_types,
    public.chest_rarity_odds, public.student_pets, public.student_bestiary_state, public.student_chests,
    public.essence_ledger from public, anon, authenticated;
grant select on public.pet_rarities, public.pet_species, public.pet_species_stages, public.chest_types,
    public.chest_rarity_odds, public.student_pets, public.student_bestiary_state, public.student_chests,
    public.essence_ledger to authenticated;
grant select, insert, update, delete on public.pet_rarities, public.pet_species, public.pet_species_stages,
    public.chest_types, public.chest_rarity_odds, public.student_pets, public.student_bestiary_state,
    public.student_chests to service_role;
-- El registro de esencia no se corrige: ni la llave del servidor lo cambia.
revoke all on public.essence_ledger from service_role;
grant select, insert on public.essence_ledger to service_role;

-- RLS solo deja pasar al profesor.
grant update (pet_stage2_xp, pet_stage3_xp, pet_pity_epic_threshold, pet_pity_mythic_threshold)
    on public.app_settings to authenticated;

revoke all on function
    private.award_chest(uuid, boolean, timestamptz),
    private.feed_equipped_pet(),
    private.move_essence(uuid, public.essence_reason, integer, text),
    private.chest_rarity(text, integer),
    private.new_achievements(uuid),
    private.uncelebrated_awards(uuid),
    private.bestiary_evidence(uuid)
from public, anon, authenticated;

revoke all on function
    public.complete_session(), public.open_chest(uuid), public.equip_pet(text),
    public.invest_essence(text, integer), public.evolve_pet(text), public.get_bestiary(),
    public.get_pending_celebrations()
from public, anon;
grant execute on function
    public.complete_session(), public.open_chest(uuid), public.equip_pet(text),
    public.invest_essence(text, integer), public.evolve_pet(text), public.get_bestiary(),
    public.get_pending_celebrations()
to authenticated;


-- =============================================================================
-- 11. Los logros nuevos que el historial ya cumplía: desbloqueados y dados por vistos, para no
--     inundar a quien ya usa la app. Nadie recibe cofres por sesiones anteriores.
-- =============================================================================

with unlocked as (
    select s.id as student_id, private.evaluate_achievements(s.id) as achievement_key from public.students s
)
insert into public.achievement_celebrations (student_id, achievement_key)
select u.student_id, u.achievement_key from unlocked u
on conflict do nothing;

-- Que la API vea lo nuevo sin esperar.
notify pgrst, 'reload schema';
