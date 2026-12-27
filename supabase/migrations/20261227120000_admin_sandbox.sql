/*
 * Herramientas de prueba del panel: dar criaturas, cofres y esencia, poner un rango y limpiar el
 * bestiario de un alumno. Las reglas están en «Herramientas de prueba» de DESIGN.md.
 *
 *   1. Orígenes nuevos: «admin_grant»
 *   2. Que un ajuste de prueba no evalúe logros
 *   3. Las tres funciones del profesor
 *   4. Permisos
 */

-- =============================================================================
-- 1. Orígenes nuevos
--
-- Un valor recién agregado a un enum no se puede usar en la misma transacción: aquí solo se nombra
-- dentro de funciones plpgsql, que no se revisan hasta que se ejecutan. Por eso el CHECK se escribe
-- desde el otro lado: lo único que resta es invertir.
-- =============================================================================

alter type public.chest_source add value 'admin_grant';
alter type public.essence_reason add value 'admin_grant';

alter table public.essence_ledger
    drop constraint essence_ledger_check,
    add constraint essence_ledger_check check ((reason = 'invest_evolution') = (delta < 0));


-- =============================================================================
-- 2. Que un ajuste de prueba no evalúe logros
--
-- Todo lo que entra en manual_rewards los evalúa, también un ajuste. admin_set_student_rank() lo
-- apaga solo mientras inserta el suyo. El resto es igual que antes.
-- =============================================================================

create or replace function private.award_after_teacher_action()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
    v_student uuid;
begin
    if current_setting('mates.sandbox', true) = 'on' then
        return null;
    end if;
    if tg_table_name = 'class_stamps' then
        select p.student_id into v_student from public.class_packs p where p.id = new.pack_id;
    else
        v_student := new.student_id;
    end if;
    perform private.evaluate_achievements(v_student);
    return null;
end;
$$;


-- =============================================================================
-- 3. Las tres funciones del profesor
-- =============================================================================

-- Comprueba que llama el profesor y bloquea al alumno. También sirve con uno dado de baja.
create function private.sandbox_student(p_student_id uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
    if not private.is_admin() then
        raise exception 'Solo el profesor puede usar las herramientas de prueba.' using errcode = 'insufficient_privilege';
    end if;
    perform 1 from public.students s where s.id = p_student_id for no key update;
    if not found then
        raise exception 'Ese alumno no existe.' using errcode = 'invalid_parameter_value';
    end if;
end;
$$;

-- Deja las especies del catálogo al menos en esa etapa, sin bajar ninguna. Con p_stage null no toca las
-- criaturas: así se dan solo cofres o solo esencia.
create function public.admin_grant_pets(
    p_student_id uuid, p_stage smallint default 1, p_grant_chests boolean default false,
    p_essence_bonus integer default 0, p_evaluate_achievements boolean default false
)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
    v_now      timestamptz := now();
    v_xp       integer;
    v_granted  integer := 0;
    v_raised   integer := 0;
    v_chests   integer := 0;
    v_unlocked jsonb := '[]';
begin
    perform private.sandbox_student(p_student_id);
    if p_stage not between 1 and 3 then
        raise exception 'La etapa va de 1 a 3.' using errcode = 'invalid_parameter_value';
    end if;
    if coalesce(p_essence_bonus, 0) not between 0 and 10000 then
        raise exception 'La esencia va de 0 a 10000.' using errcode = 'invalid_parameter_value';
    end if;
    insert into public.student_bestiary_state (student_id) values (p_student_id) on conflict do nothing;

    if p_stage is not null then
        select case p_stage when 1 then 0 when 2 then g.pet_stage2_xp else g.pet_stage3_xp end
        into v_xp from public.app_settings g;

        update public.student_pets p
        set stage = p_stage, xp = greatest(p.xp, v_xp),
            evolved_s2_at = coalesce(p.evolved_s2_at, v_now),
            evolved_s3_at = case when p_stage = 3 then coalesce(p.evolved_s3_at, v_now) end
        where p.student_id = p_student_id and p.stage < p_stage;
        get diagnostics v_raised = row_count;

        insert into public.student_pets (student_id, species_key, stage, xp, first_obtained_at, evolved_s2_at, evolved_s3_at)
        select p_student_id, s.key, p_stage, v_xp, v_now,
               case when p_stage >= 2 then v_now end, case when p_stage = 3 then v_now end
        from public.pet_species s
        where s.is_active
        on conflict (student_id, species_key) do nothing;
        get diagnostics v_granted = row_count;

        update public.student_bestiary_state b
        set equipped_species_key = (
            select p.species_key
            from public.student_pets p join public.pet_species s on s.key = p.species_key
            where p.student_id = p_student_id
            order by s.key = 'dragon_infinito' desc, s.sort_order limit 1)
        where b.student_id = p_student_id and b.equipped_species_key is null;
    end if;

    if p_grant_chests then
        insert into public.student_chests (student_id, chest_type, source, awarded_on, created_at)
        select p_student_id, t.key, 'admin_grant', private.local_date(v_now), v_now
        from public.chest_types t;
        get diagnostics v_chests = row_count;
    end if;

    if p_essence_bonus > 0 then
        perform private.move_essence(p_student_id, 'admin_grant', p_essence_bonus, null);
    end if;

    if p_evaluate_achievements then
        v_unlocked := private.new_achievements(p_student_id);
    end if;

    return (
        select jsonb_build_object('granted', v_granted, 'raised', v_raised, 'chests', v_chests,
                                  'essence_balance', b.essence_balance, 'equipped', b.equipped_species_key,
                                  'new_achievements', v_unlocked)
        from public.student_bestiary_state b where b.student_id = p_student_id);
end;
$$;

-- Deja sus puntos justo en el mínimo de ese rango, con un ajuste. Los ajustes no alimentan al familiar,
-- no cuentan como estrellas ni Perfects, y este tampoco evalúa logros. El rango es ranks.id, porque
-- dos rangos pueden compartir theme_key.
create function public.admin_set_student_rank(p_student_id uuid, p_rank_id smallint)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
    -- Lo más que admite un renglón de manual_rewards.
    c_most   constant integer := 10000;
    v_goal   integer;
    v_before public.student_ranks;
    v_after  public.student_ranks;
    v_delta  bigint;
    v_left   bigint;
    v_part   integer;
    v_reward uuid;
begin
    perform private.sandbox_student(p_student_id);
    select k.min_points into v_goal from public.ranks k where k.id = p_rank_id;
    if not found then
        raise exception 'Ese rango no existe.' using errcode = 'invalid_parameter_value';
    end if;
    select r.* into v_before from public.student_ranks r where r.student_id = p_student_id;
    v_delta := v_goal - v_before.points;

    perform set_config('mates.sandbox', 'on', true);
    v_left := v_delta;
    while v_left <> 0 loop
        v_part := greatest(-c_most, least(c_most, v_left));
        v_reward := gen_random_uuid();
        insert into public.manual_rewards (id, student_id, kind, amount, origin, awarded_on)
        values (v_reward, p_student_id, 'points', v_part, 'adjustment', private.local_date(now()));
        insert into public.manual_reward_notes (reward_id, note) values (v_reward, 'Prueba de rango');
        v_left := v_left - v_part;
    end loop;
    perform set_config('mates.sandbox', 'off', true);

    select r.* into v_after from public.student_ranks r where r.student_id = p_student_id;
    return jsonb_build_object(
        'previous', jsonb_build_object('id', v_before.rank_id, 'name', v_before.rank_name, 'points', v_before.points),
        'current', jsonb_build_object('id', v_after.rank_id, 'name', v_after.rank_name, 'points', v_after.points),
        'delta', v_delta);
end;
$$;

-- Deja al alumno sin criaturas, cofres ni esencia, como antes de su primer cofre. No toca puntos,
-- sesiones, repaso ni logros. No se puede deshacer.
create function public.admin_reset_student_bestiary(p_student_id uuid)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
    v_pets   integer;
    v_chests integer;
begin
    perform private.sandbox_student(p_student_id);
    -- primero el estado: apunta a la criatura equipada
    delete from public.student_bestiary_state b where b.student_id = p_student_id;
    delete from public.essence_ledger e where e.student_id = p_student_id;
    delete from public.student_chests c where c.student_id = p_student_id;
    get diagnostics v_chests = row_count;
    delete from public.student_pets p where p.student_id = p_student_id;
    get diagnostics v_pets = row_count;
    return jsonb_build_object('pets', v_pets, 'chests', v_chests);
end;
$$;


-- =============================================================================
-- 4. Permisos. Las comprueba private.is_admin(); sin sesión ni siquiera se pueden llamar.
-- =============================================================================

revoke all on function private.sandbox_student(uuid) from public, anon, authenticated;
revoke all on function
    public.admin_grant_pets(uuid, smallint, boolean, integer, boolean),
    public.admin_set_student_rank(uuid, smallint),
    public.admin_reset_student_bestiary(uuid)
from public, anon;
grant execute on function
    public.admin_grant_pets(uuid, smallint, boolean, integer, boolean),
    public.admin_set_student_rank(uuid, smallint),
    public.admin_reset_student_bestiary(uuid)
to authenticated;

-- Que la API vea lo nuevo sin esperar.
notify pgrst, 'reload schema';
