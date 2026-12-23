import { randomUUID as u } from 'node:crypto';
import { clone, connect, as, check, denied, report } from './db.mjs';
const c = await clone('prizes');
const q = (s, p) => c.query(s, p).then((r) => r.rows);
const [prof, ana, beto] = [u(), u(), u()];
for (const id of [prof, ana, beto]) await q('insert into auth.users(id) values ($1)', [id]);
await q("insert into admins(id,display_name) values ($1,'P')", [prof]);
for (const [id, n] of [
    [ana, 'ana'],
    [beto, 'beto'],
])
    await q("insert into students(id,username,display_name) values ($1,$2,'X')", [id, n]);
const P = (f) => as(c, 'authenticated', prof, f),
    A = (f) => as(c, 'authenticated', ana, f),
    B = (f) => as(c, 'authenticated', beto, f);
await denied('segundo profesor', q("insert into admins(id,display_name) values ($1,'Q')", [beto]), '23505');
await q(
    "insert into weekly_star_awards(student_id,milestone,awarded_at) values ($1,'habit','2026-10-07 18:00Z'),($1,'constancy','2026-10-09 18:00Z')",
    [ana],
);
const give = (n, o = 'class') => P((x) => x("select grant_reward($1,$2,'stars',$3,$4)", [u(), ana, n, o]));
const redeem = (id = u(), stars = 10, date = null, F = P) =>
    F((x) => x("select redeem_prize($1,$2,' Dulces ',$3,$4) n", [id, ana, stars, date])).then((r) => Number(r[0].n));
const state = async (F = P) => {
    const [r] = await F((x) => x('select * from star_cards where student_id=$1', [ana]));
    return r && [r.earned, r.pending_delivery, r.spent, r.on_card].map(Number).join();
};
check('app pendientes', (await state()) === '2,2,0,0', await state());
await give(8);
check('clase va directa', (await state()) === '10,2,0,8', await state());
await denied('sin entregar no alcanza', redeem(), '23514');
const upd = (F, v) =>
    F((x) => x(`update weekly_star_awards set delivered_at=${v} where student_id=$1 returning 1`, [ana]));
check('la alumna no se entrega', (await upd(A, 'now()')).length === 0);
await denied(
    'ni el profesor cambia la semana',
    P((x) => x('update weekly_star_awards set awarded_at=now()')),
    '42501',
);
check('entregar', (await upd(P, 'now()')).length === 2 && (await state()) === '10,0,0,10');
await upd(P, 'null');
check('deshacer', (await state()) === '10,2,0,8');
await upd(P, 'now()');
const id = u();
check('canje', (await redeem(id)) === 0);
check('doble clic', (await redeem(id)) === 0 && (await state()) === '10,0,10,0');
await denied('segundo canje', redeem(), '23514');
check(
    'el total histórico no baja',
    Number((await P((x) => x('select stars from student_totals where student_id=$1', [ana])))[0].stars) === 10,
);
await denied('no quitar estrellas canjeadas', give(-1, 'adjustment'), '23514');
await denied('fecha futura', redeem(u(), 1, '2099-01-01'), '22023');
await denied('cero estrellas', redeem(u(), 0), '23514');
check(
    'la alumna ve su tarjetita y su canje',
    (await state(A)) === '10,0,10,0' &&
        (await A((x) => x('select prize from prize_redemptions')))[0].prize === 'Dulces',
);
check(
    'otro alumno no',
    (await state(B)) === undefined && (await B((x) => x('select * from prize_redemptions'))).length === 0,
);
await denied('la alumna no canjea', redeem(u(), 1, null, A), '42501');
await denied(
    'ni inserta',
    A((x) => x("insert into prize_redemptions values (gen_random_uuid(),$1,1,'x','2026-01-01')", [ana])),
    '42501',
);
check('ni borra', (await A((x) => x('delete from prize_redemptions returning 1'))).length === 0);
await denied(
    'anon no canjea',
    redeem(u(), 1, null, (f) => as(c, 'anon', null, f)),
    '42501',
);
await denied(
    'anon no lee',
    as(c, 'anon', null, (x) => x('select * from star_cards')),
    '42501',
);
await P((x) => x('delete from prize_redemptions where id=$1', [id]));
check('borrar canje devuelve', (await state()) === '10,0,0,10');
const pool = await Promise.all(Array.from({ length: 12 }, () => connect('postgres', 'prizes')));
const res = await Promise.all(
    pool.map((x) => redeem(u(), 10, null, (f) => as(x, 'authenticated', prof, f)).catch((e) => e.code)),
);
check(
    '12 canjes a la vez: uno',
    res.filter((x) => x === 0).length === 1 && res.filter((x) => x === '23514').length === 11,
    res.join(),
);
check('sin negativos', (await state()) === '10,0,10,0');
await Promise.all(pool.map((x) => x.end()));
report('Entregas y canjes');
await c.end();
