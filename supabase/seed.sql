-- =============================================================================
-- Datos iniciales: ajustes generales, puntajes de la app y los 8 rangos del Grimorio Arcano.
--
-- Umbrales de RANKS (assets/js/gamification.js) y colores de THEMES
-- (assets/js/ranks-theme.js). Sin usuarios ni contraseñas. Los catálogos de logros, criaturas,
-- cofres y artículos de la tienda no van aquí: los crean sus migraciones, para que lleguen también a
-- una base que ya tiene datos. Los ajustes de la tienda (10 estrellas por tarjeta, 10 de Polvo Estelar
-- por estrella) entran con el valor por defecto de su columna. Los grupos tampoco van aquí: los crea el profesor.
--
-- Solo llena lo que esté vacío, para no deshacer los cambios que el profesor haya hecho.
-- =============================================================================

-- Tope diario y vigencia de los paquetes de clases (6 semanas). La migración ya crea la fila;
-- aquí solo se repone si faltara.
insert into public.app_settings (id, daily_card_limit, class_pack_days)
values (true, 10, 42)
on conflict (id) do nothing;

-- Escala equilibrada con la clase, donde cada buena a la primera vale 1 punto. La misma está en
-- POINTS (assets/js/gamification.js). Ver «Puntajes» en DESIGN.md.
insert into public.point_rules (achievement, points)
values ('first_try', 3), ('after_almost', 2), ('corrected', 1), ('self_graded', 1)
on conflict (achievement) do nothing;

with source (theme_key, min_points, male_name, female_name, base, light, deep, metal, shade, accent) as (
    values
    ('zero',        0, 'Novicio del Cero',         'Novicia del Cero',          '#94a3b8', '#cbd5e1', '#1e232b', '#6b7280', '#3b424d', '#94a3b8'),
    ('tracer',    100, 'Trazador Arcano',          'Trazadora Arcana',          '#38bdf8', '#bae6fd', '#0b2836', '#b98552', '#6e4a2a', '#67e8f9'),
    ('weaver',    250, 'Tejedor de Cifras',        'Tejedora de Cifras',        '#34d399', '#a7f3d0', '#0a2b20', '#d3d9c4', '#7d8670', '#d9c27a'),
    ('oracle',    500, 'Oráculo del Álgebra',      'Oráculo del Álgebra',       '#4f7cff', '#93c5fd', '#101d4a', '#f2dca6', '#a38a4f', '#60a5fa'),
    ('guardian',  900, 'Guardián de la Ecuación',  'Guardiana de la Ecuación',  '#a78bfa', '#c4b5fd', '#1f1745', '#cfa64f', '#7d6128', '#7c8bff'),
    ('arcane',   1500, 'Arcano de los Números',    'Arcana de los Números',     '#e11d48', '#fca5a5', '#3d0a15', '#f7c948', '#9a6f12', '#f87171'),
    ('astral',   2300, 'Sabio Astral',             'Sabia Astral',              '#fbbf24', '#fde7a3', '#2b1a28', '#f6cf7a', '#b0675f', '#f4a29b'),
    ('archmage', 3500, 'Archimago Matemático',     'Archimaga Matemática',      '#fcd34d', '#fff4c2', '#0b1b30', '#fcd34d', '#a87d10', '#22d3ee')
),
pending as (
    select * from source where not exists (select 1 from public.ranks)
),
themes as (
    insert into public.rank_themes (key, base_color, light_color, deep_color, metal_color, shade_color, accent_color)
    select theme_key, base, light, deep, metal, shade, accent from pending
    on conflict (key) do nothing
),
inserted as (
    insert into public.ranks (min_points, theme_key)
    select min_points, theme_key from pending order by min_points
    returning id, min_points
)
insert into public.rank_names (rank_id, gender, name)
select i.id, n.gender, n.name
from inserted i
join pending p on p.min_points = i.min_points
cross join lateral (values ('male'::public.gender, p.male_name), ('female', p.female_name)) as n (gender, name);
