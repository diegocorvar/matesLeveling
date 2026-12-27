-- =============================================================================
-- Tarjetas de comparación y de fracción, opción múltiple estática y clases en video
--
-- No cambia puntos, repaso, estrellas, logros ni cofres. El porqué de cada decisión está en
-- supabase/DESIGN.md.
-- =============================================================================


-- =============================================================================
-- 1. Dos modos de respuesta nuevos
--
-- comparison: 5 _ 1, se contesta con <, = o >. fraction: doble casilla, numerador sobre denominador.
-- Lo que se registra no cambia: una comparación es opción múltiple y una fracción es teclado, así que
-- puntos, repaso y logros las cuentan como a las demás (used_answer_mode queda igual).
--
-- Un valor recién agregado a un enum no se puede usar en la misma transacción: por eso aquí se compara
-- siempre como texto.
-- =============================================================================

alter type public.card_answer_mode add value 'comparison';
alter type public.card_answer_mode add value 'fraction';

-- Una estática ya puede quedarse sin reverso cuando su respuesta se deduce de otra parte: del anverso
-- (comparación y fracción) o de la opción correcta (answer_value). El reverso es la explicación.
alter table public.cards
    drop constraint cards_static_is_fixed,
    add constraint cards_static_is_fixed check (
        card_type = 'dynamic'
        or (not show_decimal_hint and not require_integer_result
            and (back_mode = 'manual'
                 or answer_mode::text in ('comparison', 'fraction')
                 or (answer_mode = 'multiple_choice' and answer_value is not null)))
    ),
    -- El signo correcto se calcula con los dos lados: guardarlo sería tenerlo dos veces.
    add constraint cards_comparison_is_derived check (answer_mode::text <> 'comparison' or answer_value is null);

-- mixed(2, 1, 3) es una función del motor: ninguna variable se puede llamar así.
alter table public.card_variables
    drop constraint card_variables_name_check,
    add constraint card_variables_name_check check (
        name ~ '^[A-Za-z][A-Za-z0-9_]{0,11}$' and name not in ('sqrt', 'abs', 'root', 'frac', 'mixed')
    );


-- =============================================================================
-- 2. El servidor comprueba el veredicto
--
-- El navegador corrige, pero en estos formatos la respuesta es tan simple que la base puede rehacer la
-- cuenta con lo que el alumno contestó. Si no coincide, la respuesta no se guarda.
-- =============================================================================

-- Los números que le tocaron al alumno, según instance_signature («a=3|b=\frac{2}{4}»), puestos en el
-- texto. null = el texto usa algo que aquí no se calcula ({{= …}} o una variable calculada).
create function private.fill_variables(p_card_id uuid, p_text text, p_signature text)
returns text
language plpgsql stable
set search_path = ''
as $$
declare
    v_var   public.card_variables;
    v_value text;
    v_text  text := p_text;
begin
    for v_var in select v.* from public.card_variables v where v.card_id = p_card_id and v.var_type <> 'expr' loop
        select substr(pair, char_length(v_var.name) + 2) into v_value
        from unnest(string_to_array(p_signature, '|')) as pair
        where starts_with(pair, v_var.name || '=');
        -- Sin sus números, o con unos que la tarjeta no puede sortear, la respuesta es inventada.
        if v_value is null
           or v_value !~ (case v_var.var_type when 'int' then '^-?\d{1,10}$'
                                             when 'decimal' then '^-?\d{1,10}\.\d{1,4}$'
                                             else '^-?(\d{1,10}|\\frac\{\d{1,10}\}\{\d{1,10}\})$' end) then
            raise exception 'Los números de la tarjeta no corresponden.' using errcode = 'invalid_parameter_value';
        end if;
        if v_var.var_type <> 'fraction' then
            if v_value::numeric not between v_var.min_value and v_var.max_value then
                raise exception 'Los números de la tarjeta no corresponden.' using errcode = 'invalid_parameter_value';
            end if;
        end if;
        v_text := regexp_replace(v_text, '\{\{\s*' || v_var.name || '\s*\}\}', replace(v_value, '\', '\\'), 'g');
    end loop;
    return case when position('{{' in v_text) = 0 then v_text end;
end;
$$;

-- El valor de un número escrito solo: 5, -2.5, 7/3, frac(7, 3), 2 1/3, mixed(2, 1, 3) o \frac{7}{3},
-- como {numerador, denominador}. null = es una operación, y esa solo la calcula el motor.
create function private.simple_value(p_text text)
returns numeric[]
language plpgsql immutable
set search_path = ''
as $$
declare
    v_text  text := btrim(replace(p_text, '−', '-'), E' \t\r\n');
    v_sign  numeric := 1;
    v_match text[];
begin
    if v_text ~ '^\([^()]*\)$' then
        v_text := btrim(substr(v_text, 2, char_length(v_text) - 2), E' \t\r\n');
    end if;
    if starts_with(v_text, '-') then
        v_sign := -1;
        v_text := ltrim(substr(v_text, 2), E' \t\r\n');
    end if;

    if v_text ~ '^\d{1,15}(\.\d{1,14})?$' then
        return array[v_sign * v_text::numeric, 1];
    end if;
    v_match := coalesce(
        regexp_match(v_text, '^(\d{1,15})\s*/\s*(\d{1,15})$'),
        regexp_match(v_text, '^frac\(\s*(-?\d{1,15})\s*,\s*(\d{1,15})\s*\)$'),
        regexp_match(v_text, '^\\frac\{(\d{1,15})\}\{(\d{1,15})\}$')
    );
    if v_match is not null then
        return case when v_match[2]::numeric <> 0 then array[v_sign * v_match[1]::numeric, v_match[2]::numeric] end;
    end if;

    -- El signo de una mixta es de toda ella: -2 1/3 vale -(2 + 1/3) = -7/3.
    v_match := coalesce(
        regexp_match(v_text, '^(\d{1,15})\s+(\d{1,15})\s*/\s*(\d{1,15})$'),
        regexp_match(v_text, '^mixed\(\s*(-?\d{1,15})\s*,\s*(\d{1,15})\s*,\s*(\d{1,15})\s*\)$')
    );
    if v_match is null or v_match[1]::numeric = 0 or v_match[3]::numeric = 0 then
        return null;
    end if;
    return array[
        v_sign * sign(v_match[1]::numeric) * (abs(v_match[1]::numeric) * v_match[3]::numeric + v_match[2]::numeric),
        v_match[3]::numeric
    ];
end;
$$;

-- Lo que va entre $…$, si solo hay una operación; sin signos $, el campo entero.
create function private.only_formula(p_text text)
returns text
language sql immutable
set search_path = ''
as $$
    select case cardinality(pieces) when 1 then pieces[1] when 3 then pieces[2] end
    from (select string_to_array(replace(p_text, '\$', ''), '$') as pieces) as split;
$$;

-- El resultado que corresponde a una respuesta. null = la base no puede saberlo.
create function private.expected_outcome(p_card public.cards, p_signature text, p_response text)
returns public.answer_outcome
language plpgsql stable
set search_path = ''
as $$
declare
    v_mode     text := p_card.answer_mode::text;
    v_text     text;
    v_sides    text[];
    v_left     numeric[];
    v_right    numeric[];
    v_given    text[];
    -- Una página que no se ha recargado envía la opción sin espacios, sin $ y sin «x =».
    v_bare     constant text := '[\s$]|^\s*\$?\s*[A-Za-z]\s*=';
begin
    if v_mode = 'multiple_choice' and p_card.card_type = 'static' and p_card.answer_value is not null then
        return case when p_response = p_card.answer_value then 'correct'
                    when exists (select 1 from public.card_distractors d
                                 where d.card_id = p_card.id and d.content = p_response) then 'incorrect'
                    when regexp_replace(p_response, v_bare, '', 'g') = regexp_replace(p_card.answer_value, v_bare, '', 'g')
                    then 'correct' else 'incorrect' end::public.answer_outcome;
    end if;

    if v_mode = 'comparison' then
        if p_response is null or p_response not in ('<', '=', '>') then
            raise exception 'Una comparación se responde con <, = o >.' using errcode = 'invalid_parameter_value';
        end if;
        v_text := private.fill_variables(p_card.id, private.only_formula(p_card.front), p_signature);
        v_sides := regexp_split_to_array(v_text, '_+');
        if cardinality(v_sides) is distinct from 2 then
            return null;
        end if;
        v_left := private.simple_value(v_sides[1]);
        v_right := private.simple_value(v_sides[2]);
        return case when p_response = case sign(v_left[1] * v_right[2] - v_right[1] * v_left[2])
                                          when -1 then '<' when 0 then '=' when 1 then '>' end then 'correct'
                    when v_left is not null and v_right is not null then 'incorrect' end::public.answer_outcome;
    end if;

    if v_mode = 'fraction' then
        v_given := regexp_match(p_response, '^(-?\d{1,15})/(\d{1,15})$');
        if v_given is null or v_given[2]::numeric = 0 then
            raise exception 'La respuesta tiene que ser una fracción.' using errcode = 'invalid_parameter_value';
        end if;
        v_text := private.fill_variables(p_card.id,
            coalesce(regexp_replace(replace(p_card.answer_value, '$', ''), '^.*=', ''), private.only_formula(p_card.front)), p_signature);
        v_right := private.simple_value(v_text);
        return case when v_right is null then null
                    when v_given[1]::numeric * v_right[2] <> v_right[1] * v_given[2]::numeric then 'incorrect'
                    when p_card.require_simplified and gcd(v_given[1]::numeric, v_given[2]::numeric) <> 1 then 'almost'
                    else 'correct' end::public.answer_outcome;
    end if;
    return null;
end;
$$;

create function private.verify_answer()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
    v_card     public.cards;
    v_expected public.answer_outcome;
begin
    select c.* into v_card from public.cards c where c.id = new.card_id;
    if (v_card.answer_mode::text = 'comparison' and new.answer_mode <> 'multiple_choice')
       or (v_card.answer_mode::text = 'fraction' and new.answer_mode <> 'input') then
        raise exception 'Esa tarjeta no se responde así.' using errcode = 'invalid_parameter_value';
    end if;
    if new.answer_mode <> 'self_grade' then
        v_expected := private.expected_outcome(v_card, new.instance_signature, new.response);
        if v_expected <> new.outcome then
            raise exception 'Ese resultado no corresponde a la respuesta.' using errcode = 'invalid_parameter_value';
        end if;
    end if;
    return new;
end;
$$;

create trigger study_answers_verify
    before insert on public.study_answers
    for each row execute function private.verify_answer();

revoke all on function
    private.fill_variables(uuid, text, text),
    private.simple_value(text),
    private.only_formula(text),
    private.expected_outcome(public.cards, text, text),
    private.verify_answer()
from public, anon, authenticated;


-- =============================================================================
-- 3. Clases: temas y sus videos de YouTube
--
-- Ver un video no da puntos, estrellas, logros ni cofres, y no se registra quién lo vio.
-- =============================================================================

create table public.lesson_topics (
    id          uuid primary key default gen_random_uuid(),
    title       text not null check (btrim(title) <> '' and char_length(title) <= 120),
    description text check (btrim(description) <> '' and char_length(description) <= 500),
    -- El mazo con el que se practica. Si se elimina, el tema se queda.
    deck_id     uuid references public.decks (id) on delete set null,
    sort_order  integer not null default 0 check (sort_order >= 0),
    is_enabled  boolean not null default false,
    created_at  timestamptz not null default now(),
    updated_at  timestamptz not null default now()
);
create index lesson_topics_deck_id_idx on public.lesson_topics (deck_id);

create table public.lesson_videos (
    id               uuid primary key default gen_random_uuid(),
    topic_id         uuid not null references public.lesson_topics (id) on delete cascade,
    title            text not null check (btrim(title) <> '' and char_length(title) <= 120),
    description      text check (btrim(description) <> '' and char_length(description) <= 500),
    -- Solo el identificador: la dirección del video y la de su miniatura se arman con él.
    youtube_video_id text not null check (youtube_video_id ~ '^[A-Za-z0-9_-]{11}$'),
    -- La que escribe el profesor: 6:40 o 1:02:30.
    duration_label   text check (duration_label ~ '^\d{1,2}(:[0-5]\d){1,2}$'),
    sort_order       integer not null default 0 check (sort_order >= 0),
    is_enabled       boolean not null default false,
    created_at       timestamptz not null default now(),
    updated_at       timestamptz not null default now()
);
create index lesson_videos_topic_id_idx on public.lesson_videos (topic_id);

create function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    new.updated_at := now();
    return new;
end;
$$;

create trigger lesson_topics_updated_at
    before update on public.lesson_topics
    for each row execute function private.touch_updated_at();
create trigger lesson_videos_updated_at
    before update on public.lesson_videos
    for each row execute function private.touch_updated_at();

-- Guardan el orden completo de una vez: a medias dejaría dos con el mismo lugar.
create function public.reorder_lesson_topics(p_ids uuid[])
returns void
language plpgsql security invoker
set search_path = ''
as $$
begin
    update public.lesson_topics t set sort_order = place.n - 1
    from unnest(p_ids) with ordinality as place (id, n)
    where t.id = place.id and t.sort_order <> place.n - 1;
end;
$$;

create function public.reorder_lesson_videos(p_topic_id uuid, p_ids uuid[])
returns void
language plpgsql security invoker
set search_path = ''
as $$
begin
    update public.lesson_videos v set sort_order = place.n - 1
    from unnest(p_ids) with ordinality as place (id, n)
    where v.id = place.id and v.topic_id = p_topic_id and v.sort_order <> place.n - 1;
end;
$$;

alter table public.lesson_topics enable row level security;
alter table public.lesson_videos enable row level security;

create policy admin_all on public.lesson_topics for all to authenticated
    using ((select private.is_admin())) with check ((select private.is_admin()));
create policy admin_all on public.lesson_videos for all to authenticated
    using ((select private.is_admin())) with check ((select private.is_admin()));
-- my_student_id() es null para quien está dado de baja.
create policy student_read_enabled on public.lesson_topics for select to authenticated
    using (is_enabled and (select private.my_student_id()) is not null);
create policy student_read_enabled on public.lesson_videos for select to authenticated
    using (is_enabled and (select private.my_student_id()) is not null
           and exists (select 1 from public.lesson_topics t where t.id = topic_id and t.is_enabled));

revoke all on public.lesson_topics, public.lesson_videos from public, anon, authenticated;
grant select, insert, update, delete on public.lesson_topics, public.lesson_videos to authenticated, service_role;

revoke all on function private.touch_updated_at() from public, anon, authenticated;
revoke all on function public.reorder_lesson_topics(uuid[]), public.reorder_lesson_videos(uuid, uuid[]) from public, anon;
grant execute on function public.reorder_lesson_topics(uuid[]), public.reorder_lesson_videos(uuid, uuid[]) to authenticated;

-- Que la API vea lo nuevo sin esperar.
notify pgrst, 'reload schema';
