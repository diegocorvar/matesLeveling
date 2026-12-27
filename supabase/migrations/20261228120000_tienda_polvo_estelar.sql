/*
 * Tienda del Grimorio: cada 10 estrellas forman un bloque, que se cambia por 100 de Polvo Estelar o por un
 * premio en clase. El Polvo compra cofres y esencia. No cambia puntajes, estrellas ganadas, repaso ni
 * probabilidades. Las reglas y el porqué están en «Tienda y Polvo Estelar» de DESIGN.md.
 *
 *   1. Orígenes nuevos: «shop» y «shop_purchase»
 *   2. Ajustes
 *   3. Catálogo de la tienda
 *   4. Bloques canjeados, compras y Polvo Estelar
 *   5. La tarjetita también resta los bloques canjeados en la app
 *   6. Funciones del alumno
 *   7. Funciones del profesor
 *   8. Row Level Security
 *   9. Permisos
 */

-- =============================================================================
-- 1. Orígenes nuevos
--
-- Un valor recién agregado a un enum no se puede usar en la misma transacción: aquí solo se nombran dentro
-- de funciones plpgsql, que no se revisan hasta que se ejecutan. El CHECK de essence_ledger ya los admite.
-- =============================================================================

alter type public.chest_source add value 'shop';
alter type public.essence_reason add value 'shop_purchase';

create type public.shop_item_kind          as enum ('chest', 'essence');
create type public.star_redemption_choice  as enum ('stardust', 'physical_reward');
create type public.star_redemption_status  as enum ('pending', 'settled');
create type public.stardust_reason         as enum ('star_block_conversion', 'shop_purchase', 'admin_grant');


-- =============================================================================
-- 2. Ajustes
-- =============================================================================

alter table public.app_settings
    add column stardust_per_star smallint not null default 10 check (stardust_per_star between 1 and 1000),
    -- La tarjeta de papel tiene 10 casillas y star_redemptions solo admite 10: por ahora es fijo.
    add column star_block_size   smallint not null default 10 check (star_block_size = 10);


-- =============================================================================
-- 3. Catálogo de la tienda. Sin pisar lo que ya esté.
-- =============================================================================

create table public.shop_items (
    key            text primary key check (key ~ '^[a-z0-9_]{1,40}$'),
    kind           public.shop_item_kind not null,
    chest_type     text references public.chest_types (key) on update cascade,
    essence_amount integer check (essence_amount > 0),
    title          text not null check (title = btrim(title) and char_length(title) between 1 and 60),
    -- Una nota corta debajo del nombre.
    description    text not null check (description = btrim(description) and char_length(description) between 1 and 160),
    price_stardust integer not null check (price_stardust > 0),
    sort_order     smallint not null unique,
    is_active      boolean not null default true,
    check ((kind = 'chest') = (chest_type is not null)),
    check ((kind = 'essence') = (essence_amount is not null))
);
create index shop_items_chest_type_idx on public.shop_items (chest_type);

insert into public.shop_items (key, kind, chest_type, essence_amount, title, description, price_stardust, sort_order) values
    ('chest_pergamino', 'chest',   'pergamino', null, 'Cofre de Pergamino', '7 de cada 10 criaturas son comunes.',              25,  1),
    ('chest_cuarzo',    'chest',   'cuarzo',    null, 'Cofre de Cuarzo',    'Más de la mitad son raras o mejores.',             40,  2),
    ('chest_astral',    'chest',   'astral',    null, 'Cofre Astral',       '4 de cada 10 son épicas o míticas.',               60,  3),
    ('chest_mitico',    'chest',   'mitico',    null, 'Cofre Mítico',       'Nunca trae comunes.',                             100,  4),
    ('essence_5',       'essence', null,        5,    '5 de Esencia',       'Un puñado',                                         5, 11),
    ('essence_30',      'essence', null,        30,   '30 de Esencia',      '+20 %',                                            25, 12),
    ('essence_150',     'essence', null,        150,  '150 de Esencia',     'Etapa 1 → 2',                                     100, 13)
on conflict do nothing;


-- =============================================================================
-- 4. Bloques canjeados, compras y Polvo Estelar
-- =============================================================================

alter table public.student_bestiary_state
    -- Suma de stardust_ledger. Solo lo mueve private.move_stardust(), que escribe los dos.
    add column stardust_balance integer not null default 0 check (stardust_balance >= 0);

-- Cada bloque de 10 estrellas que el alumno canjeó desde la app. Lo ganado no baja: se resta aparte.
create table public.star_redemptions (
    id               uuid primary key default gen_random_uuid(),
    student_id       uuid not null references public.students (id) on delete cascade,
    -- «Tarjeta #3»: su tercera tarjeta canjeada en la app.
    block_number     integer not null check (block_number >= 1),
    stars_spent      integer not null default 10 check (stars_spent = 10),
    choice           public.star_redemption_choice not null,
    -- Lo que dio entonces: cambiar el ajuste no reescribe lo ya canjeado.
    stardust_granted integer not null default 0 check (stardust_granted >= 0),
    -- Lo que falta en clase. Premio real: entregarlo. Polvo: tachar la tarjeta de papel.
    status           public.star_redemption_status not null default 'pending',
    -- La escribe el profesor al cerrarlo. El alumno la ve.
    note             text check (note = btrim(note) and char_length(note) between 1 and 200),
    created_at       timestamptz not null default now(),
    settled_at       timestamptz,
    settled_by       uuid references public.admins (id) on delete set null,
    unique (student_id, block_number),
    unique (id, student_id),
    check ((choice = 'stardust') = (stardust_granted > 0)),
    check ((status = 'settled') = (settled_at is not null)),
    check (status = 'settled' or (settled_by is null and note is null))
);
create index star_redemptions_settled_by_idx on public.star_redemptions (settled_by);
create index star_redemptions_pending_idx on public.star_redemptions (student_id) where status = 'pending';

alter table public.student_chests add unique (id, student_id);

create table public.shop_purchases (
    -- Lo genera la página: repetir el envío tras un corte no compra dos veces.
    id              uuid primary key,
    student_id      uuid not null references public.students (id) on delete cascade,
    item_key        text not null references public.shop_items (key) on update cascade,
    -- Lo que costó y dio ese día.
    price_stardust  integer not null check (price_stardust > 0),
    -- null también si el cofre se borró al limpiar el bestiario de una cuenta de prueba.
    chest_id        uuid unique,
    essence_granted integer check (essence_granted > 0),
    created_at      timestamptz not null default now(),
    unique (id, student_id),
    foreign key (chest_id, student_id) references public.student_chests (id, student_id) on delete set null (chest_id),
    check (chest_id is null or essence_granted is null)
);
create index shop_purchases_student_idx on public.shop_purchases (student_id, created_at);
create index shop_purchases_item_idx on public.shop_purchases (item_key);

-- De dónde salió y en qué se gastó cada punto de Polvo Estelar. Solo se agregan filas.
create table public.stardust_ledger (
    id            uuid primary key default gen_random_uuid(),
    student_id    uuid not null references public.students (id) on delete cascade,
    delta         integer not null check (delta <> 0),
    reason        public.stardust_reason not null,
    redemption_id uuid unique,
    purchase_id   uuid unique,
    created_at    timestamptz not null default now(),
    foreign key (redemption_id, student_id) references public.star_redemptions (id, student_id),
    foreign key (purchase_id, student_id) references public.shop_purchases (id, student_id),
    check ((reason = 'shop_purchase') = (delta < 0)),
    check ((reason = 'star_block_conversion') = (redemption_id is not null)),
    check ((reason = 'shop_purchase') = (purchase_id is not null))
);
create index stardust_ledger_student_idx on public.stardust_ledger (student_id, created_at);

-- El único lugar que mueve Polvo Estelar: el saldo y su renglón, juntos.
create function private.move_stardust(
    p_student_id uuid, p_reason public.stardust_reason, p_delta integer,
    p_redemption_id uuid default null, p_purchase_id uuid default null
)
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
    v_balance integer;
begin
    insert into public.stardust_ledger (student_id, reason, delta, redemption_id, purchase_id)
    values (p_student_id, p_reason, p_delta, p_redemption_id, p_purchase_id);
    insert into public.student_bestiary_state (student_id) values (p_student_id) on conflict do nothing;
    update public.student_bestiary_state b set stardust_balance = b.stardust_balance + p_delta
    where b.student_id = p_student_id
    returning b.stardust_balance into v_balance;
    return v_balance;
end;
$$;


-- =============================================================================
-- 5. La tarjetita también resta los bloques canjeados en la app
--
-- «spent» son todas las canjeadas: las que anotó el profesor (prize_redemptions) y las de la tienda. Así
-- redeem_prize() y grant_reward(), que miran on_card, no dejan gastar dos veces la misma estrella.
-- «earned» sigue siendo student_totals.stars: nunca baja. on_card puede quedar en negativo mientras el
-- alumno canjee estrellas que todavía no le entregan en papel; las páginas muestran 0.
-- =============================================================================

create or replace view public.star_cards with (security_invoker = true) as
select t.student_id,
       t.stars as earned,
       coalesce(w.pending, 0) as pending_delivery,
       coalesce(c.spent, 0) + coalesce(r.spent, 0) as spent,
       t.stars - coalesce(w.pending, 0) - coalesce(c.spent, 0) - coalesce(r.spent, 0) as on_card
from public.student_totals t
left join (
    select student_id, count(*) as pending from public.weekly_star_awards
    where delivered_at is null group by student_id
) w on w.student_id = t.student_id
left join (
    select student_id, sum(stars_spent) as spent from public.prize_redemptions group by student_id
) c on c.student_id = t.student_id
left join (
    select student_id, sum(stars_spent) as spent from public.star_redemptions group by student_id
) r on r.student_id = t.student_id;


-- =============================================================================
-- 6. Funciones del alumno. Nunca reciben de quién se trata: lo sacan de la sesión.
-- =============================================================================

-- Las cuentas de estrellas de un alumno, en un solo lugar. «earned» es la misma cifra que «Estrellas
-- totales» del inicio (student_totals.stars). Si una corrección la dejara debajo de lo canjeado, lo
-- disponible es 0: no se borra nada ni se debe nada.
create function private.star_blocks(
    p_student_id uuid,
    out earned integer, out redeemed integer, out prize_stars integer, out available integer,
    out ready integer, out in_current integer, out next_number integer
)
language sql stable security definer
set search_path = ''
as $$
    select x.earned, x.redeemed, x.prize_stars, a.available,
           a.available / g.star_block_size, a.available % g.star_block_size, x.last_number + 1
    from (
        select (select t.stars from public.student_totals t where t.student_id = p_student_id)::integer as earned,
               r.redeemed, r.last_number,
               (select coalesce(sum(z.stars_spent), 0) from public.prize_redemptions z
                where z.student_id = p_student_id)::integer as prize_stars
        from (select coalesce(sum(s.stars_spent), 0)::integer as redeemed, coalesce(max(s.block_number), 0) as last_number
              from public.star_redemptions s where s.student_id = p_student_id) r
    ) x
    cross join lateral (select greatest(x.earned - x.redeemed - x.prize_stars, 0) as available) a
    cross join public.app_settings g
$$;

-- Todo lo que pinta la Tienda. Las probabilidades de cada cofre están en get_bestiary().odds, con la misma
-- llave que chest_type: es la misma tabla que enseña el Bestiario.
create function public.get_shop()
returns jsonb
language sql stable security definer
set search_path = ''
as $$
    select jsonb_build_object(
        'stardust_balance', coalesce(b.stardust_balance, 0),
        'essence_balance', coalesce(b.essence_balance, 0),
        'earned_stars', s.earned,
        'redeemed_stars', s.redeemed,
        'prize_stars', s.prize_stars,
        'available_stars', s.available,
        'ready_blocks', s.ready,
        'stars_in_current_block', s.in_current,
        'star_block_size', cfg.star_block_size,
        'stardust_per_star', cfg.stardust_per_star,
        'next_block_number', s.next_number,
        'items', (
            select coalesce(jsonb_agg(jsonb_build_object(
                'key', i.key, 'kind', i.kind, 'chest_type', i.chest_type, 'essence_amount', i.essence_amount,
                'title', i.title, 'description', i.description, 'price_stardust', i.price_stardust)
                order by i.sort_order), '[]')
            from public.shop_items i where i.is_active),
        'redemptions', (
            select coalesce(jsonb_agg(to_jsonb(r) order by r.block_number desc), '[]')
            from (select z.block_number, z.choice, z.status, z.stardust_granted, z.created_at, z.settled_at, z.note
                  from public.star_redemptions z where z.student_id = me.id
                  order by z.block_number desc limit 20) r),
        'purchases', (
            select coalesce(jsonb_agg(to_jsonb(p) order by p.created_at desc, p.id), '[]')
            from (select z.id, z.item_key, i.title, z.price_stardust, z.chest_id, z.essence_granted, z.created_at
                  from public.shop_purchases z join public.shop_items i on i.key = z.item_key
                  where z.student_id = me.id
                  order by z.created_at desc, z.id limit 15) p))
    from (select private.my_student_id() as id) me
    cross join public.app_settings cfg
    cross join lateral private.star_blocks(me.id) s
    left join public.student_bestiary_state b on b.student_id = me.id
    where me.id is not null
$$;

-- Canjea un bloque de 10 estrellas. p_block_number es la tarjeta que el alumno tenía en pantalla: si ya se
-- había canjeado (doble toque, otra pestaña o respuesta perdida) no toma la siguiente. Sin él, la que siga.
create function public.redeem_star_block(p_choice text, p_block_number integer default null)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
    v_student uuid := private.my_student_id();
    v_cfg     public.app_settings;
    v_stars   record;
    v_row     public.star_redemptions;
    v_choice  public.star_redemption_choice;
begin
    if p_choice is null or p_choice not in ('stardust', 'physical_reward') then
        raise exception 'Elige Polvo Estelar o premio real.' using errcode = 'invalid_parameter_value';
    end if;
    v_choice := p_choice::public.star_redemption_choice;
    perform private.lock_active_student(v_student);
    insert into public.student_bestiary_state (student_id) values (v_student) on conflict do nothing;
    perform 1 from public.student_bestiary_state b where b.student_id = v_student for update;
    select g.* into v_cfg from public.app_settings g;
    select * into v_stars from private.star_blocks(v_student);

    if p_block_number <> v_stars.next_number then
        select r.* into v_row from public.star_redemptions r
        where r.student_id = v_student and r.block_number = p_block_number;
        if not found then
            raise exception 'Esa tarjeta todavía no toca.' using errcode = 'invalid_parameter_value';
        end if;
        if v_row.choice <> v_choice then
            raise exception 'La tarjeta #% ya se canjeó.', p_block_number using errcode = 'invalid_parameter_value';
        end if;
    else
        if v_stars.available < v_cfg.star_block_size then
            raise exception 'Todavía no juntas % estrellas: llevas %.', v_cfg.star_block_size, v_stars.available
                using errcode = 'invalid_parameter_value';
        end if;
        insert into public.star_redemptions (student_id, block_number, stars_spent, choice, stardust_granted)
        values (v_student, v_stars.next_number, v_cfg.star_block_size, v_choice,
                case v_choice when 'stardust' then v_cfg.star_block_size * v_cfg.stardust_per_star else 0 end)
        returning * into v_row;
        if v_row.stardust_granted > 0 then
            perform private.move_stardust(v_student, 'star_block_conversion', v_row.stardust_granted, p_redemption_id => v_row.id);
        end if;
    end if;

    return (
        select jsonb_build_object(
            'id', v_row.id, 'block_number', v_row.block_number, 'choice', v_row.choice, 'status', v_row.status,
            'stardust_granted', v_row.stardust_granted, 'stardust_balance', b.stardust_balance)
        from public.student_bestiary_state b where b.student_id = v_student);
end;
$$;

-- Compra una cosa de la tienda. p_purchase_id lo genera la página: con el mismo, devuelve la compra que ya
-- se hizo en vez de cobrar otra.
create function public.buy_shop_item(p_item_key text, p_purchase_id uuid default null)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
    v_student  uuid := private.my_student_id();
    v_id       uuid := coalesce(p_purchase_id, gen_random_uuid());
    v_item     public.shop_items;
    v_purchase public.shop_purchases;
    v_balance  integer;
    v_chest    uuid;
begin
    perform private.lock_active_student(v_student);
    insert into public.student_bestiary_state (student_id) values (v_student) on conflict do nothing;
    select b.stardust_balance into v_balance
    from public.student_bestiary_state b where b.student_id = v_student for update;

    select p.* into v_purchase from public.shop_purchases p where p.id = v_id;
    if found then
        if v_purchase.student_id <> v_student or v_purchase.item_key is distinct from p_item_key then
            raise exception 'Identificador de compra no válido.' using errcode = 'invalid_parameter_value';
        end if;
    else
        select i.* into v_item from public.shop_items i where i.key = p_item_key and i.is_active;
        if not found then
            raise exception 'Eso ya no está en la tienda.' using errcode = 'invalid_parameter_value';
        end if;
        if v_balance < v_item.price_stardust then
            raise exception 'Te faltan % de Polvo Estelar.', v_item.price_stardust - v_balance
                using errcode = 'invalid_parameter_value';
        end if;

        if v_item.kind = 'chest' then
            insert into public.student_chests (student_id, chest_type, source, awarded_on)
            values (v_student, v_item.chest_type, 'shop', private.local_date(now()))
            returning id into v_chest;
        end if;
        insert into public.shop_purchases (id, student_id, item_key, price_stardust, chest_id, essence_granted)
        values (v_id, v_student, v_item.key, v_item.price_stardust, v_chest, v_item.essence_amount)
        returning * into v_purchase;
        perform private.move_stardust(v_student, 'shop_purchase', -v_item.price_stardust, p_purchase_id => v_id);
        if v_item.kind = 'essence' then
            perform private.move_essence(v_student, 'shop_purchase', v_item.essence_amount, null);
        end if;
    end if;

    return (
        select jsonb_build_object(
            'id', v_purchase.id, 'item_key', v_purchase.item_key, 'price_stardust', v_purchase.price_stardust,
            'chest_id', v_purchase.chest_id, 'chest_type', c.chest_type, 'essence_granted', v_purchase.essence_granted,
            'stardust_balance', b.stardust_balance, 'essence_balance', b.essence_balance)
        from public.student_bestiary_state b
        left join public.student_chests c on c.id = v_purchase.chest_id
        where b.student_id = v_student);
end;
$$;


-- =============================================================================
-- 7. Funciones del profesor
-- =============================================================================

-- Cierra lo que faltaba en clase: el premio se entregó, o la tarjeta de papel se tachó. Repetirla no
-- cambia la fecha ni la nota.
create function public.admin_settle_star_redemption(p_redemption_id uuid, p_note text default null)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
    v_row public.star_redemptions;
begin
    if not private.is_admin() then
        raise exception 'Solo el profesor puede cerrar canjes.' using errcode = 'insufficient_privilege';
    end if;
    if char_length(btrim(p_note)) > 200 then
        raise exception 'La nota es de 200 caracteres como máximo.' using errcode = 'invalid_parameter_value';
    end if;
    select r.* into v_row from public.star_redemptions r where r.id = p_redemption_id for update;
    if not found then
        raise exception 'Ese canje no existe.' using errcode = 'invalid_parameter_value';
    end if;
    if v_row.status = 'pending' then
        update public.star_redemptions r
        set status = 'settled', settled_at = now(), settled_by = (select auth.uid()), note = nullif(btrim(p_note), '')
        where r.id = p_redemption_id
        returning * into v_row;
    end if;
    return to_jsonb(v_row);
end;
$$;

-- Herramienta de prueba: Polvo Estelar sin gastar estrellas. Devuelve el saldo.
create function public.admin_grant_stardust(p_student_id uuid, p_amount integer)
returns integer
language plpgsql security definer
set search_path = ''
as $$
begin
    perform private.sandbox_student(p_student_id);
    if p_amount is null or p_amount not between 1 and 10000 then
        raise exception 'El Polvo Estelar va de 1 a 10000.' using errcode = 'invalid_parameter_value';
    end if;
    return private.move_stardust(p_student_id, 'admin_grant', p_amount);
end;
$$;

-- Igual que antes, pero el Polvo Estelar se queda: sale de sus estrellas, no del Bestiario, y borrarlo
-- dejaría el saldo distinto de sus movimientos.
create or replace function public.admin_reset_student_bestiary(p_student_id uuid)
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
    delete from public.student_bestiary_state b where b.student_id = p_student_id and b.stardust_balance = 0;
    update public.student_bestiary_state b
    set equipped_species_key = null, pity_epic_counter = 0, pity_mythic_counter = 0, essence_balance = 0
    where b.student_id = p_student_id;
    delete from public.essence_ledger e where e.student_id = p_student_id;
    delete from public.student_chests c where c.student_id = p_student_id;
    get diagnostics v_chests = row_count;
    delete from public.student_pets p where p.student_id = p_student_id;
    get diagnostics v_pets = row_count;
    return jsonb_build_object('pets', v_pets, 'chests', v_chests);
end;
$$;


-- =============================================================================
-- 8. Row Level Security
-- =============================================================================

alter table public.shop_items       enable row level security;
alter table public.star_redemptions enable row level security;
alter table public.shop_purchases   enable row level security;
alter table public.stardust_ledger  enable row level security;

create policy admin_read on public.shop_items for select to authenticated using ((select private.is_admin()));
create policy student_read_active on public.shop_items for select to authenticated
    using (is_active and (select private.my_student_id()) is not null);
create policy admin_read on public.star_redemptions for select to authenticated using ((select private.is_admin()));
create policy student_read_own on public.star_redemptions for select to authenticated
    using (student_id = (select private.my_student_id()));
create policy admin_read on public.shop_purchases for select to authenticated using ((select private.is_admin()));
create policy student_read_own on public.shop_purchases for select to authenticated
    using (student_id = (select private.my_student_id()));
create policy admin_read on public.stardust_ledger for select to authenticated using ((select private.is_admin()));
create policy student_read_own on public.stardust_ledger for select to authenticated
    using (student_id = (select private.my_student_id()));


-- =============================================================================
-- 9. Permisos. Nadie escribe directo en estas tablas, tampoco el profesor.
-- =============================================================================

revoke all on public.shop_items, public.star_redemptions, public.shop_purchases, public.stardust_ledger
    from public, anon, authenticated;
grant select on public.shop_items, public.star_redemptions, public.shop_purchases, public.stardust_ledger
    to authenticated;
grant select, insert, update, delete on public.shop_items, public.star_redemptions, public.shop_purchases to service_role;
-- Como el de esencia: ni la llave del servidor lo corrige.
revoke all on public.stardust_ledger from service_role;
grant select, insert on public.stardust_ledger to service_role;

revoke all on function
    private.move_stardust(uuid, public.stardust_reason, integer, uuid, uuid),
    private.star_blocks(uuid)
from public, anon, authenticated;
revoke all on function
    public.get_shop(), public.redeem_star_block(text, integer), public.buy_shop_item(text, uuid),
    public.admin_settle_star_redemption(uuid, text), public.admin_grant_stardust(uuid, integer)
from public, anon;
grant execute on function
    public.get_shop(), public.redeem_star_block(text, integer), public.buy_shop_item(text, uuid),
    public.admin_settle_star_redemption(uuid, text), public.admin_grant_stardust(uuid, integer)
to authenticated;

-- Que la API vea lo nuevo sin esperar.
notify pgrst, 'reload schema';
