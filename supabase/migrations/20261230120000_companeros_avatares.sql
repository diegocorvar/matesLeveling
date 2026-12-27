-- =============================================================================
-- La foto de cada quien en «Compañeros»
--
-- El bucket «avatars» sigue siendo privado. Lo único que cambia es que un alumno puede leer también la foto
-- vigente de la gente que ya ve en «Compañeros». Las reglas están en «Compañeros» y «Fotos» de supabase/DESIGN.md.
-- Va después de 20261229120000_grupos_y_companeros.sql. No toca ninguna fila.
-- =============================================================================

-- A quién ve quien pregunta: los activos y no ocultos de su grupo, y a sí mismo. Está una sola vez porque la usan la
-- lista y la política de las fotos: no puede verse la foto de alguien que no sale en la lista.
create function private.visible_classmates()
returns setof uuid
language sql stable security definer
set search_path = ''
as $$
    select st.id
    from public.students me
    join public.students st on st.group_id = me.group_id
    where me.id = private.my_student_id()
      and (st.id = me.id or (st.deactivated_at is null and not st.hide_from_classmates))
$$;

-- Sus fotos vigentes. Un archivo que quedó suelto en la carpeta de alguien no está aquí, así que nadie más lo lee.
create function private.classmate_avatars()
returns setof text
language sql stable security definer
set search_path = ''
as $$
    select s.avatar_path from public.students s
    where s.id in (select private.visible_classmates()) and s.avatar_path is not null
$$;

create policy avatars_read_classmates on storage.objects for select to authenticated
    using (bucket_id = 'avatars' and name in (select private.classmate_avatars()));

-- Igual que antes, con la ruta de la foto. El navegador la necesita para pedir su enlace temporal.
create or replace function public.get_classmates()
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
                'avatar_path', m.avatar_path,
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
                select st.id, st.avatar_path, coalesce(st.display_name_short, private.short_name(st.display_name)) as display_name
                from public.students st
                where st.id in (select private.visible_classmates())
            ) m
            join public.student_ranks r on r.student_id = m.id
            cross join (select max(k.min_points) as points from public.ranks k) top))
    from public.students me
    where me.id = private.my_student_id()
$$;

revoke all on function private.visible_classmates(), private.classmate_avatars() from public, anon, authenticated;
-- La política se evalúa con los permisos de quien consulta. Solo da rutas que get_classmates() ya le dio.
grant execute on function private.classmate_avatars() to authenticated, service_role;
