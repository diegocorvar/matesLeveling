/*
 * Tienda: bloques de 10 estrellas, Polvo Estelar, compras y lo que cierra el profesor. Que nadie escriba
 * directo, que una estrella no se gaste dos veces y que los logros históricos no se enteren.
 */
import { randomUUID as u } from 'node:crypto';
import { test } from 'node:test';

// «node --test» desde la raíz también encuentra este archivo, pero ahí no hay PostgreSQL
if (process.env.NODE_TEST_CONTEXT) test('tienda en la base', { skip: 'necesita PostgreSQL: npm test en supabase/tests' }, () => {});
else await main();

async function main() {
    const { MIGRATIONS, as, build, check, clone, connect, denied, migrate, report } = await import('./db.mjs');
    const c = await clone('shop');
    const q = (sql, params) => c.query(sql, params).then((r) => r.rows);
    const one = async (sql, params) => (await q(sql, params))[0];
    const prof = u();
    await q('insert into auth.users (id) values ($1)', [prof]);
    await q("insert into admins (id, display_name) values ($1, 'P')", [prof]);
    let serial = 0;
    const asProf = (sql, params) => as(c, 'authenticated', prof, (x) => x(sql, params));
    const asStudent = (who) => (sql, params) => as(c, 'authenticated', who, (x) => x(sql, params));
    const asAnon = (sql, params) => as(c, 'anon', null, (x) => x(sql, params));
    const stars = (who, amount, origin = 'class') => asProf("select grant_reward($1, $2, 'stars', $3, $4)", [u(), who, amount, origin]);
    async function student(howMany = 0, dust = 0) {
        const id = u();
        await q('insert into auth.users (id) values ($1)', [id]);
        await q("insert into students (id, username, display_name) values ($1, $2, 'X')", [id, `al${++serial}`]);
        if (howMany) await stars(id, howMany);
        if (dust) await asProf('select admin_grant_stardust($1, $2)', [id, dust]);
        return id;
    }
    const shop = async (who) => (await asStudent(who)('select get_shop() as r'))[0].r;
    const redeem = async (who, choice, block = null, run = asStudent(who)) => (await run('select redeem_star_block($1, $2) as r', [choice, block]))[0].r;
    const buy = async (who, item, id = u(), run = asStudent(who)) => (await run('select buy_shop_item($1, $2) as r', [item, id]))[0].r;
    const settle = async (id, note = null, run = asProf) => (await run('select admin_settle_star_redemption($1, $2) as r', [id, note]))[0].r;
    const card = (who) => one('select earned::int, pending_delivery::int, spent::int, on_card::int from star_cards where student_id = $1', [who]);
    const total = async (who) => (await one('select stars::int as n from student_totals where student_id = $1', [who])).n;
    const unlocked = async (who) => (await q('select achievement_key as k from student_achievements where student_id = $1 order by 1', [who])).map((row) => row.k);
    const count = async (table, who) => (await one(`select count(*)::int as n from ${table} where student_id = $1`, [who])).n;

    /* ---------- Quién puede ---------- */
    const [ana, beto] = [await student(20, 200), await student(10)];
    const { id: anaBlock } = await redeem(ana, 'physical_reward');
    await buy(ana, 'essence_5');
    const TABLES = ['shop_items', 'star_redemptions', 'shop_purchases', 'stardust_ledger'];
    for (const [who, run] of [['la alumna', asStudent(ana)], ['el profesor', asProf]]) {
        await denied(`${who} no inserta canjes`, run("insert into star_redemptions (student_id, block_number, choice) values ($1, 9, 'physical_reward')", [ana]), '42501');
        await denied(`${who} no inserta compras`, run("insert into shop_purchases (id, student_id, item_key, price_stardust) values (gen_random_uuid(), $1, 'essence_5', 1)", [ana]), '42501');
        await denied(`${who} no inserta Polvo`, run("insert into stardust_ledger (student_id, delta, reason) values ($1, 5, 'admin_grant')", [ana]), '42501');
        await denied(`${who} no cambia su saldo`, run('update student_bestiary_state set stardust_balance = 9999 where student_id = $1', [ana]), '42501');
        await denied(`${who} no cambia precios`, run('update shop_items set price_stardust = 1'), '42501');
        await denied(`${who} no se cierra un canje a mano`, run("update star_redemptions set status = 'settled'"), '42501');
        for (const table of TABLES) await denied(`${who} no borra en ${table}`, run(`delete from ${table}`), '42501');
    }
    for (const table of TABLES) await denied(`sin sesión no se lee ${table}`, asAnon(`select * from ${table}`), '42501');
    for (const table of TABLES.slice(1)) {
        check(`la alumna ve lo suyo en ${table}`, (await asStudent(ana)(`select student_id from ${table}`)).every((row) => row.student_id === ana)
            && (await asStudent(ana)(`select 1 from ${table}`)).length > 0);
        check(`otro alumno no ve nada en ${table}`, (await asStudent(beto)(`select 1 from ${table}`)).length === 0);
        check(`el profesor sí, en ${table}`, (await asProf(`select 1 from ${table}`)).length > 0);
    }
    for (const run of [asStudent(ana), asStudent(beto), asAnon]) {
        await denied('nadie más cierra un canje', settle(anaBlock, null, run), '42501');
        await denied('ni regala Polvo', run('select admin_grant_stardust($1, 100)', [ana]), '42501');
    }
    for (const sql of ['select get_shop()', "select redeem_star_block('stardust')", "select buy_shop_item('essence_5')"]) await denied(`sin sesión: ${sql}`, asAnon(sql), '42501');
    await denied('la parte privada no se llama desde fuera', asStudent(ana)("select private.move_stardust($1, 'admin_grant', 5)", [ana]), '42501');
    await denied('ni las cuentas de otro', asStudent(ana)('select * from private.star_blocks($1)', [beto]), '42501');
    await denied('el profesor no canjea por sí mismo', asProf("select redeem_star_block('stardust')"), '42501');
    check('para él la tienda viene vacía', (await asProf('select get_shop() as r'))[0].r === null);
    for (const name of ['get_shop', 'redeem_star_block', 'buy_shop_item', 'admin_settle_star_redemption', 'admin_grant_stardust']) {
        const rows = await q("select prosecdef as secdef, proconfig as path from pg_proc where proname = $1 and pronamespace = 'public'::regnamespace", [name]);
        check(`${name}: una sola, SECURITY DEFINER y search_path vacío`, rows.length === 1 && rows[0].secdef && rows[0].path.join() === 'search_path=""');
    }
    await denied('el registro no se corrige ni con la llave del servidor', as(c, 'service_role', null, (x) => x('update stardust_ledger set delta = 1')), '42501');
    await denied('ni se borra', as(c, 'service_role', null, (x) => x('delete from stardust_ledger')), '42501');

    /* ---------- Catálogo ---------- */
    const catalog = (await shop(beto)).items;
    check('7 artículos, en orden y con su precio', catalog.map((item) => `${item.key}:${item.price_stardust}`).join()
        === 'chest_pergamino:25,chest_cuarzo:40,chest_astral:60,chest_mitico:100,essence_5:5,essence_30:25,essence_150:100', JSON.stringify(catalog));
    const odds = (await asStudent(beto)('select get_bestiary() as r'))[0].r.odds;
    check('cada cofre tiene su renglón de probabilidades', catalog.filter((item) => item.kind === 'chest').every((item) => odds.some((row) => row.key === item.chest_type)));
    await denied('un cofre con esencia', q("insert into shop_items values ('x', 'chest', 'cuarzo', 5, 'X', 'x', 1, 90)"), '23514');
    await denied('un cofre sin tipo', q("insert into shop_items values ('x', 'chest', null, null, 'X', 'x', 1, 90)"), '23514');
    await denied('esencia sin cantidad', q("insert into shop_items values ('x', 'essence', null, null, 'X', 'x', 1, 90)"), '23514');
    await denied('esencia con cofre', q("insert into shop_items values ('x', 'essence', 'cuarzo', 5, 'X', 'x', 1, 90)"), '23514');
    await denied('gratis', q("insert into shop_items values ('x', 'essence', null, 5, 'X', 'x', 0, 90)"), '23514');
    await q("update shop_items set is_active = false where key = 'essence_5'");
    check('lo retirado no se ve', !(await shop(ana)).items.some((item) => item.key === 'essence_5') && !(await asStudent(ana)("select 1 from shop_items where key = 'essence_5'")).length);
    check('el profesor sí lo ve', (await asProf("select 1 from shop_items where key = 'essence_5'")).length === 1);
    await denied('ni se compra', buy(ana, 'essence_5'), '22023');
    check('y su compra anterior sigue en la lista', (await shop(ana)).purchases[0].title === '5 de Esencia');
    await q("update shop_items set is_active = true where key = 'essence_5'");

    /* ---------- Bloques ---------- */
    const short = await student(9);
    let view = await shop(short);
    check('con 9: ninguno listo, 9 de 10', view.ready_blocks === 0 && view.stars_in_current_block === 9 && view.available_stars === 9 && view.next_block_number === 1 && view.stardust_balance === 0, JSON.stringify(view));
    for (const choice of ['stardust', 'physical_reward']) await denied(`con 9 no se canjea por ${choice}`, redeem(short, choice), '22023');
    try { await redeem(short, 'stardust'); } catch (error) { check('y dice cuántas lleva', error.message === 'Todavía no juntas 10 estrellas: llevas 9.', error.message); }
    check('y no quedó nada', await count('star_redemptions', short) === 0 && await count('stardust_ledger', short) === 0);
    await stars(short, 1);
    view = await shop(short);
    check('con 10 exactas: uno listo', view.ready_blocks === 1 && view.stars_in_current_block === 0);
    for (const choice of ['dulces', '', null]) await denied(`opción ${JSON.stringify(choice)}`, redeem(short, choice), '22023');
    await denied('una tarjeta que no toca', redeem(short, 'stardust', 2), '22023');

    let got = await redeem(short, 'stardust', 1);
    check('Polvo: +100 al momento y pendiente de tachar', got.stardust_granted === 100 && got.stardust_balance === 100 && got.status === 'pending' && got.block_number === 1, JSON.stringify(got));
    view = await shop(short);
    check('lo ganado no baja y lo disponible sí', view.earned_stars === 10 && view.redeemed_stars === 10 && view.available_stars === 0 && view.ready_blocks === 0 && view.next_block_number === 2 && view.stardust_balance === 100);
    check('earned_stars es la cifra de «Estrellas totales»', view.earned_stars === await total(short));
    got = await redeem(short, 'stardust', 1);
    check('repetir la misma tarjeta no da más', got.block_number === 1 && got.stardust_balance === 100 && await count('star_redemptions', short) === 1);
    await denied('ni cambiarla de opción', redeem(short, 'physical_reward', 1), '22023');
    await denied('sin decir cuál, tampoco: no quedan', redeem(short, 'stardust'), '22023');

    const real = await student(27);
    got = await redeem(real, 'physical_reward');
    check('premio real: sin Polvo y pendiente de entregar', got.stardust_granted === 0 && got.stardust_balance === 0 && got.status === 'pending' && await count('stardust_ledger', real) === 0);
    view = await shop(real);
    check('quedan 17: uno listo y 7 de la siguiente', view.available_stars === 17 && view.ready_blocks === 1 && view.stars_in_current_block === 7 && view.next_block_number === 2);
    await redeem(real, 'stardust');
    view = await shop(real);
    check('los dos en la lista, el último primero', view.redemptions.map((row) => `${row.block_number}:${row.choice}:${row.status}`).join() === '2:stardust:pending,1:physical_reward:pending');
    check('la respuesta trae lo pedido y nada más', Object.keys(view.redemptions[0]).sort().join() === 'block_number,choice,created_at,note,settled_at,stardust_granted,status');

    /* ---------- Doble toque y carreras ---------- */
    const race = async (who, times, sql, params) => {
        const clients = await Promise.all(Array.from({ length: times }, () => connect('postgres', 'shop')));
        const results = await Promise.allSettled(clients.map((client, i) => as(client, 'authenticated', who, (x) => x(sql, params(i)))));
        await Promise.all(clients.map((client) => client.end()));
        return results.filter((result) => result.status === 'fulfilled').length;
    };
    const quick = await student(30);
    check('seis toques a la misma tarjeta: todos contestan', await race(quick, 6, "select redeem_star_block('stardust', $1)", () => [1]) === 6);
    check('y solo se canjea una', await count('star_redemptions', quick) === 1 && (await shop(quick)).stardust_balance === 100);
    const single = await student(10);
    check('sin número y con 10: gana uno solo', await race(single, 6, 'select redeem_star_block($1)', (i) => [i % 2 ? 'stardust' : 'physical_reward']) === 1
        && await count('star_redemptions', single) === 1);
    const spender = await student(0, 100);
    check('cuatro compras a la vez con saldo para una', await race(spender, 4, "select buy_shop_item('chest_mitico', $1)", () => [u()]) === 1
        && await count('student_chests', spender) === 1 && (await shop(spender)).stardust_balance === 0);
    const both = await student(10);
    const mixed = await Promise.all([connect('postgres', 'shop'), connect('postgres', 'shop')]);
    const outcome = await Promise.allSettled([
        as(mixed[0], 'authenticated', both, (x) => x("select redeem_star_block('stardust')")),
        as(mixed[1], 'authenticated', prof, (x) => x("select redeem_prize($1, $2, 'Dulces')", [u(), both])),
    ]);
    await Promise.all(mixed.map((client) => client.end()));
    check('la app y el profesor a la vez: una sola vez las mismas 10', outcome.filter((result) => result.status === 'fulfilled').length === 1 && (await card(both)).spent === 10);

    /* ---------- Con la tarjetita del profesor ---------- */
    const mixedCard = await student(15);
    await asProf("select redeem_prize($1, $2, 'Dulces')", [u(), mixedCard]);
    view = await shop(mixedCard);
    check('lo que ya canjeó el profesor no se vuelve a ofrecer', view.earned_stars === 15 && view.prize_stars === 10 && view.redeemed_stars === 0 && view.available_stars === 5 && view.ready_blocks === 0, JSON.stringify(view));
    await stars(mixedCard, 5);
    await redeem(mixedCard, 'stardust');
    check('y al revés, el profesor no canjea lo de la app', JSON.stringify(await card(mixedCard)) === '{"earned":20,"pending_delivery":0,"spent":20,"on_card":0}', JSON.stringify(await card(mixedCard)));
    await denied('no quedan para otro premio', asProf("select redeem_prize($1, $2, 'Dulces')", [u(), mixedCard]), '23514');
    await denied('ni se quita una estrella ya canjeada', stars(mixedCard, -1, 'adjustment'), '23514');

    const owed = await student();
    await q("insert into weekly_star_awards (student_id, milestone, awarded_at) select $1, m::star_milestone, '2026-06-01 18:00Z'::timestamptz + w * interval '7 days' from generate_series(0, 4) w, unnest(array['habit', 'constancy']) m", [owed]);
    check('las de la app cuentan aunque falte pegarlas', (await shop(owed)).ready_blocks === 1 && (await card(owed)).on_card === 0);
    await redeem(owed, 'physical_reward');
    check('mientras, la tarjetita queda en negativo', (await card(owed)).on_card === -10);
    await asProf('update weekly_star_awards set delivered_at = now() where student_id = $1', [owed]);
    check('y al entregarlas vuelve a 0', (await card(owed)).on_card === 0);

    // una base donde la corrección se hizo a mano: lo disponible no baja de 0 y nada se borra
    await q("insert into manual_rewards (id, student_id, kind, amount, origin, awarded_on) values ($1, $2, 'stars', -3, 'adjustment', '2026-10-01')", [u(), short]);
    view = await shop(short);
    check('ganadas menos que canjeadas: disponible 0', view.earned_stars === 7 && view.redeemed_stars === 10 && view.available_stars === 0 && view.stars_in_current_block === 0 && view.redemptions.length === 1);

    /* ---------- Logros históricos ---------- */
    const collector = await student();
    await q("insert into weekly_star_awards (student_id, milestone, awarded_at, delivered_at) select $1, 'habit', '2026-06-01 18:00Z'::timestamptz + w * interval '7 days', now() from generate_series(0, 5) w", [collector]);
    await stars(collector, 14);
    check('seis semanas seguidas', (await unlocked(collector)).includes('seis_lunas'), (await unlocked(collector)).join());
    await redeem(collector, 'stardust');
    await redeem(collector, 'physical_reward');
    check('canjear no quita seis_lunas', (await unlocked(collector)).includes('seis_lunas') && !(await unlocked(collector)).includes('arca_llena'));
    await stars(collector, 9);
    check('29 ganadas y 20 canjeadas: arca_llena todavía no', !(await unlocked(collector)).includes('arca_llena'));
    await stars(collector, 1);
    check('30 ganadas: arca_llena, aunque ya canjeó 20', (await unlocked(collector)).includes('arca_llena') && await total(collector) === 30);
    await redeem(collector, 'stardust');
    check('y se queda al canjear las 30', (await unlocked(collector)).includes('arca_llena') && (await shop(collector)).available_stars === 0);

    /* ---------- Comprar ---------- */
    const poor = await student(0, 24);
    for (const item of catalog.filter((row) => row.price_stardust > 24)) await denied(`${item.key} sin saldo`, buy(poor, item.key), '22023');
    try { await buy(poor, 'chest_cuarzo'); } catch (error) { check('y dice cuánto falta', error.message === 'Te faltan 16 de Polvo Estelar.', error.message); }
    await denied('algo que no existe', buy(poor, 'dragon'), '22023');
    await denied('nada', buy(poor, null), '22023');
    check('sin saldo no cambia nada', (await shop(poor)).stardust_balance === 24 && !await count('student_chests', poor) && !await count('shop_purchases', poor) && await count('stardust_ledger', poor) === 1);

    const rich = await student(0, 355);
    const today = (await one("select (now() at time zone 'America/Mexico_City')::date as d")).d;
    let left = 355;
    for (const item of catalog) {
        const bought = await buy(rich, item.key);
        left -= item.price_stardust;
        check(`${item.key}: cobra justo`, bought.stardust_balance === left && bought.price_stardust === item.price_stardust && bought.item_key === item.key, JSON.stringify(bought));
        if (item.kind === 'chest') {
            const chest = await one('select * from student_chests where id = $1', [bought.chest_id]);
            check(`${item.key}: un cofre sin abrir`, chest.student_id === rich && chest.chest_type === item.chest_type && bought.chest_type === item.chest_type
                && chest.source === 'shop' && chest.awarded_on === today && !chest.opened_at && !chest.source_session_id && bought.essence_granted === null);
        } else check(`${item.key}: solo esencia`, bought.essence_granted === item.essence_amount && bought.chest_id === null && bought.chest_type === null);
    }
    check('gastó todo: 4 cofres y 185 de esencia', left === 0 && await count('student_chests', rich) === 4 && (await shop(rich)).essence_balance === 185);
    check('la esencia queda en su registro', (await q('select reason::text, delta, species_key from essence_ledger where student_id = $1 order by delta', [rich])).map((row) => `${row.reason}:${row.delta}:${row.species_key}`).join()
        === 'shop_purchase:5:null,shop_purchase:30:null,shop_purchase:150:null');
    check('7 compras, la última primero', (await shop(rich)).purchases.length === 7 && (await shop(rich)).purchases[0].item_key === 'essence_150');
    check('comprar no da logros, puntos ni estrellas', !(await unlocked(rich)).length && await total(rich) === 0);

    const again = await student(0, 100);
    const id = u();
    const first = await buy(again, 'chest_astral', id);
    check('repetir la misma compra devuelve la misma', JSON.stringify(await buy(again, 'chest_astral', id)) === JSON.stringify(first) && await count('student_chests', again) === 1);
    await denied('ese identificador no sirve para otra cosa', buy(again, 'essence_5', id), '22023');
    await denied('ni a otro alumno', buy(poor, 'chest_astral', id), '22023');
    check('sin identificador también compra', (await asStudent(again)("select buy_shop_item('essence_5') as r"))[0].r.stardust_balance === 35);

    // si algo falla a medias no se cobra
    await q(`create function public.boom() returns trigger language plpgsql as $$ begin raise exception 'boom'; end $$;
        create trigger boom before insert on public.essence_ledger for each row execute function public.boom();`);
    const before = JSON.stringify([await shop(again), await count('stardust_ledger', again)]);
    await denied('un fallo al dar la esencia', buy(again, 'essence_5'), 'P0001');
    check('lo deshace todo', JSON.stringify([await shop(again), await count('stardust_ledger', again)]) === before);
    await q('drop trigger boom on public.essence_ledger; drop function public.boom();');

    /* ---------- Abrir lo comprado ---------- */
    const waiting = await asStudent(again)("select source, icon_key, refs from get_pending_celebrations() where kind = 'chest'");
    check('sale como cofre por abrir, de la tienda', waiting.length === 1 && waiting[0].source === 'shop' && waiting[0].icon_key === 'astral' && waiting[0].refs[0] === `chest:${first.chest_id}`, JSON.stringify(waiting));
    check('también en el Bestiario', (await asStudent(again)('select get_bestiary() as r'))[0].r.chests[0].source === 'shop');
    const found = (await asStudent(again)('select open_chest($1) as r', [first.chest_id]))[0].r;
    check('se abre como cualquiera', found.chest_type === 'astral' && Boolean(found.species_key) && found.is_equipped === true && found.pity_mythic_counter <= 1);
    check('sin tocar el Polvo', (await shop(again)).stardust_balance === 35);
    await denied('otro alumno no lo abre', asStudent(poor)('select open_chest($1)', [first.chest_id]), '22023');

    /* ---------- El profesor cierra ---------- */
    let closed = await settle(anaBlock, '  Paleta y calcomanía ');
    check('entregado, con fecha, quién y nota', closed.status === 'settled' && closed.settled_at && closed.settled_by === prof && closed.note === 'Paleta y calcomanía', JSON.stringify(closed));
    const repeat = await settle(anaBlock, 'otra');
    check('repetirlo no cambia nada', JSON.stringify(repeat) === JSON.stringify(closed));
    check('la alumna lo ve', (await shop(ana)).redemptions[0].status === 'settled' && (await shop(ana)).redemptions[0].note === 'Paleta y calcomanía');
    const { id: dustBlock } = await redeem(ana, 'stardust');
    closed = await settle(dustBlock, '   ');
    check('tachar la tarjeta: sin nota, y el Polvo se queda', closed.status === 'settled' && closed.note === null && (await shop(ana)).stardust_balance === 295);
    await denied('uno que no existe', settle(u()), '22023');
    await denied('una nota larguísima', settle(anaBlock, 'x'.repeat(201)), '22023');
    await denied('cerrado sin fecha', q("update star_redemptions set settled_at = null where id = $1", [anaBlock]), '23514');

    /* ---------- Regalar Polvo ---------- */
    const test1 = await student();
    check('+100 a quien no tenía nada', (await asProf('select admin_grant_stardust($1, 100) as n', [test1]))[0].n === 100 && (await shop(test1)).stardust_balance === 100);
    check('se suma', (await asProf('select admin_grant_stardust($1, 10000) as n', [test1]))[0].n === 10100);
    for (const amount of [0, -5, 10001, null]) await denied(`Polvo ${amount}`, asProf('select admin_grant_stardust($1, $2)', [test1, amount]), '22023');
    await denied('a quien no existe', asProf('select admin_grant_stardust($1, 5)', [u()]), '22023');

    /* ---------- Limpiar el bestiario ---------- */
    await asProf('select admin_grant_pets($1, 2::smallint)', [test1]);
    const { chest_id: lost } = await buy(test1, 'chest_mitico');
    await buy(test1, 'essence_150');
    await asProf('select admin_reset_student_bestiary($1)', [test1]);
    const clean = await one('select * from student_bestiary_state where student_id = $1', [test1]);
    check('limpiar deja el Polvo y quita lo demás', clean.stardust_balance === 9900 && clean.essence_balance === 0 && clean.equipped_species_key === null
        && !await count('student_pets', test1) && !await count('student_chests', test1) && !await count('essence_ledger', test1), JSON.stringify(clean));
    check('la compra sigue, sin su cofre', lost && (await shop(test1)).purchases.length === 2 && (await shop(test1)).purchases.every((row) => row.chest_id === null));

    /* ---------- Cuadra ---------- */
    check('saldo de Polvo y movimientos cuadran en todos', !(await q(`select 1 from student_bestiary_state b
        where b.stardust_balance <> coalesce((select sum(l.delta) from stardust_ledger l where l.student_id = b.student_id), 0)`)).length);
    check('la esencia también', !(await q(`select 1 from student_bestiary_state b
        where b.essence_balance <> coalesce((select sum(l.delta) from essence_ledger l where l.student_id = b.student_id), 0)`)).length);
    await denied('un gasto no puede sumar', q("insert into stardust_ledger (student_id, delta, reason) values ($1, -5, 'admin_grant')", [ana]), '23514');
    await denied('ni venir sin su compra', q("insert into stardust_ledger (student_id, delta, reason) values ($1, -5, 'shop_purchase')", [ana]), '23514');
    await denied('ni con la compra de otro', q("insert into stardust_ledger (student_id, delta, reason, purchase_id) select $1, -5, 'shop_purchase', id from shop_purchases where student_id = $2 limit 1", [beto, test1]), '23505');
    await q('update students set deactivated_at = now() where id = $1', [quick]);
    await denied('una cuenta de baja no canjea', redeem(quick, 'stardust'), '42501');
    await denied('ni compra', buy(quick, 'essence_5'), '42501');
    await q('delete from students where id = $1', [ana]);
    for (const table of TABLES.slice(1)) check(`borrar a la alumna se lleva lo suyo de ${table}`, !await count(table, ana));

    /* ---------- Sobre una base en uso ---------- */
    const split = MIGRATIONS.findIndex((file) => file.includes('tienda_polvo_estelar'));
    await build('shop_old', MIGRATIONS.slice(0, split));
    const old = await connect('postgres', 'shop_old');
    const run = (sql, params) => old.query(sql, params).then((r) => r.rows);
    const vet = u();
    await run('insert into auth.users (id) values ($1)', [vet]);
    await run("insert into students (id, username, display_name) values ($1, 'vet', 'X')", [vet]);
    await run("insert into manual_rewards (id, student_id, kind, amount, origin, awarded_on) values ($1, $2, 'stars', 34, 'class', '2026-10-01')", [u(), vet]);
    await run("insert into prize_redemptions (id, student_id, prize, redeemed_on) values ($1, $2, 'Dulces', '2026-10-02')", [u(), vet]);
    await run("insert into student_bestiary_state (student_id, essence_balance) values ($1, 30)", [vet]);
    await run("insert into essence_ledger (student_id, reason, delta) values ($1, 'admin_grant', 30)", [vet]);
    const snapshot = () => run('select c.*, t.stars, t.points, b.essence_balance from star_cards c join student_totals t using (student_id) join student_bestiary_state b using (student_id)');
    const was = JSON.stringify(await snapshot());
    await migrate('shop_old', MIGRATIONS.slice(split));
    check('la migración no mueve totales, tarjetita ni esencia', JSON.stringify(await snapshot()) === was);
    const [{ r: opened }] = await as(old, 'authenticated', vet, (x) => x('select get_shop() as r'));
    check('y quien ya tenía estrellas entra con sus bloques', opened.ready_blocks === 2 && opened.stars_in_current_block === 4 && opened.stardust_balance === 0 && opened.next_block_number === 1);
    await old.end();

    report('Tienda y Polvo Estelar');
    await c.end();
}
