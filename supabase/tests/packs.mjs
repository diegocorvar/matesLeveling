/* Paquetes de 8 clases: casillas, vigencia, estado calculado y quién puede tocarlos. */
import { randomUUID as u } from 'node:crypto';
import { as, check, clone, connect, denied, report } from './db.mjs';

const CHECK = '23514';
const DUPLICATE = '23505';
const FORBIDDEN = '42501';

const c = await clone('packs');
const q = (sql, params) => c.query(sql, params).then((r) => r.rows);
const [prof, ana, beto] = [u(), u(), u()];
for (const id of [prof, ana, beto]) await q('insert into auth.users (id) values ($1)', [id]);
await q("insert into admins (id, display_name) values ($1, 'P')", [prof]);
for (const [id, name] of [[ana, 'ana'], [beto, 'beto']]) {
    await q("insert into students (id, username, display_name) values ($1, $2, 'X')", [id, name]);
}
const asProf = (action) => as(c, 'authenticated', prof, action);
const asAna = (action) => as(c, 'authenticated', ana, action);
const asBeto = (action) => as(c, 'authenticated', beto, action);

// días contados desde hoy en México, no desde el hoy del servidor
const [{ hoy }] = await q('select private.local_date(now()) as hoy');
const day = (offset) => new Date(Date.parse(hoy) + offset * 864e5).toISOString().slice(0, 10);

async function newPack(from, to, id = u()) {
    await asProf((x) => x('insert into class_packs (id, student_id, starts_on, expires_on) values ($1, $2, $3, $4)', [id, ana, day(from), day(to)]));
    return id;
}
const stamp = (pack, slot, date, note = null) => asProf((x) => x(
    'insert into class_stamps (pack_id, slot, attended_on, note) values ($1, $2, $3, $4)', [pack, slot, date, note]));
const status = async (pack, who = asProf) => {
    const [row] = await who((x) => x('select status, used, remaining from class_pack_status where pack_id = $1', [pack]));
    return row && `${row.status} ${row.used} ${row.remaining}`;
};

const pack = await newPack(-30, 30);
check('nuevo: activa', await status(pack) === 'activa 0 8');
await asProf((x) => x('insert into class_stamps (pack_id, slot) values ($1, 1)', [pack]));
check('sin decir fecha, es hoy en México', (await q('select attended_on from class_stamps'))[0].attended_on === hoy);
await stamp(pack, 2, day(-7), 'Fracciones');
await stamp(pack, 3, null);
check('fecha desconocida y nota opcional', await status(pack) === 'activa 3 5');

await denied('casilla repetida', stamp(pack, 2, hoy), DUPLICATE);
await denied('novena casilla', stamp(pack, 9, hoy), CHECK);
await denied('casilla cero', stamp(pack, 0, hoy), CHECK);
await denied('clase futura', stamp(pack, 4, day(1)), CHECK);
await denied('antes del inicio', stamp(pack, 4, day(-31)), CHECK);
await denied('vence antes de empezar', newPack(0, -1), CHECK);
await denied('mismo paquete dos veces', newPack(-30, 30, pack), DUPLICATE);

const move = (id, offset) => asProf((x) => x('update class_packs set expires_on = $1 where id = $2', [day(offset), id]));
await denied('vencer antes de un sello', move(pack, -1), CHECK);
await move(pack, 0);
check('el último día todavía vale', await status(pack) === 'activa 3 5');

const old = await newPack(-60, -10);
await stamp(old, 1, day(-20));
check('pasó la fecha: vencida', await status(old) === 'vencida 1 7');
await stamp(old, 2, day(-12));
check('se puede capturar tarde una clase de cuando valía', await status(old) === 'vencida 2 6');
await denied('una clase posterior al vencimiento, no', stamp(old, 3, day(-5)), CHECK);
await move(old, 5);
await stamp(old, 3, day(-5));
check('ampliar el vencimiento la reactiva', await status(old) === 'activa 3 5');

for (let slot = 4; slot <= 8; slot++) await stamp(pack, slot, hoy);
check('ocho sellos: agotada', await status(pack) === 'agotada 8 0');
await q("update class_stamps set attended_on = $1 where pack_id = $2 and attended_on = $3", [day(-7), pack, hoy]);
await move(pack, -2);
check('llena y pasada de fecha sigue siendo agotada', await status(pack) === 'agotada 8 0');
await asProf((x) => x('delete from class_stamps where pack_id = $1 and slot = 8', [pack]));
check('quitar un sello lo corrige', await status(pack) === 'vencida 7 1');

check('ana ve sus dos paquetes y sus sellos', (await asAna((x) => x('select * from class_pack_status'))).length === 2
    && (await asAna((x) => x('select * from class_stamps'))).length === 10);
check('ana lee la nota de su sello', (await asAna((x) => x('select note from class_stamps where note is not null')))[0].note === 'Fracciones');
for (const table of ['class_packs', 'class_stamps', 'class_pack_status']) {
    check(`beto no ve ${table} de ana`, (await asBeto((x) => x(`select * from ${table}`))).length === 0);
    await denied(`sin sesión no se lee ${table}`, as(c, 'anon', null, (x) => x(`select * from ${table}`)), FORBIDDEN);
}
await denied('ana no crea paquetes', asAna((x) => x('insert into class_packs values ($1, $2, $3, $3)', [u(), ana, hoy])), FORBIDDEN);
await denied('ana no sella', asAna((x) => x('insert into class_stamps (pack_id, slot) values ($1, 4)', [old])), FORBIDDEN);
check('ana no amplía su vencimiento', (await asAna((x) => x('update class_packs set expires_on = expires_on + 90 returning 1'))).length === 0);
check('ana no borra sellos', (await asAna((x) => x('delete from class_stamps returning 1'))).length === 0);
await asProf((x) => x('delete from class_packs where id = $1', [old]));
check('borrar un paquete mal creado quita sus sellos', (await q('select 1 from class_stamps where pack_id = $1', [old])).length === 0);

// ---------- Vigencia por defecto ----------
const create = async (columns, values, student = ana) => {
    const id = u();
    const marks = values.map((_, i) => `$${i + 3}`);
    await asProf((x) => x(`insert into class_packs (${['id', 'student_id', ...columns]}) values (${['$1', '$2', ...marks]})`, [id, student, ...values]));
    const [row] = await q('select starts_on, expires_on from class_packs where id = $1', [id]);
    return { id, ...row };
};
const later = (date, days) => new Date(Date.parse(date) + days * 864e5).toISOString().slice(0, 10);
const carla = u();
await q('insert into auth.users (id) values ($1)', [carla]);
await q("insert into students (id, username, display_name) values ($1, 'carla', 'X')", [carla]);
await q('delete from class_packs');

check('la semilla trae 42 días', (await q('select class_pack_days from app_settings'))[0].class_pack_days === 42);
const dated = await create(['starts_on'], ['2026-10-03'], carla);
check('sin vencimiento: inicio + 42', dated.expires_on === '2026-11-14', JSON.stringify(dated));
const bare = await create([], [], carla);
check('sin fechas: hoy en México + 42', bare.starts_on === hoy && bare.expires_on === later(hoy, 42), JSON.stringify(bare));
const empty = await create(['starts_on', 'expires_on'], ['2026-10-03', null], carla);
check('un vencimiento null también se propone', empty.expires_on === '2026-11-14');
const custom = await create(['starts_on', 'expires_on'], ['2026-10-03', '2026-12-31'], carla);
check('una fecha explícita manda', custom.expires_on === '2026-12-31');

const setDays = (who, days) => who((x) => x('update app_settings set class_pack_days = $1 returning 1', [days]));
check('el profesor cambia la vigencia', (await setDays(asProf, 56)).length === 1);
check('el siguiente paquete usa 56', (await create(['starts_on'], ['2026-10-03'], carla)).expires_on === '2026-11-28');
check('los anteriores no cambian', (await q('select expires_on from class_packs where id = $1', [dated.id]))[0].expires_on === '2026-11-14');
check('la alumna no la cambia', (await setDays(asAna, 90)).length === 0);
await denied('vigencia de 0 días', setDays(asProf, 0), CHECK);
await setDays(asProf, 42);

// ---------- Edición individual ----------
const expiry = async (id) => (await q('select expires_on from class_packs where id = $1', [id]))[0].expires_on;
const mine = await create(['starts_on', 'expires_on'], [day(-30), day(20)]);
check('el profesor edita un vencimiento', (await asProf((x) => x('update class_packs set expires_on = $1 where id = $2 returning 1', [day(25), mine.id]))).length === 1
    && await expiry(mine.id) === day(25));
check('la alumna no edita el suyo', (await asAna((x) => x('update class_packs set expires_on = $1 where id = $2 returning 1', [day(90), mine.id]))).length === 0
    && await expiry(mine.id) === day(25));
check('solo cambió ese paquete', await expiry(custom.id) === '2026-12-31');

// ---------- Recorrido del grupo ----------
await q('delete from class_packs');
const running = await create(['starts_on', 'expires_on'], [day(-20), day(10)]);
const lastDay = await create(['starts_on', 'expires_on'], [day(-20), day(0)], beto);
const ahead = await create(['starts_on', 'expires_on'], [day(5), day(47)], carla);
const expired = await create(['starts_on', 'expires_on'], [day(-60), day(-1)]);
const full = await create(['starts_on', 'expires_on'], [day(-20), day(10)], beto);
for (let slot = 1; slot <= 8; slot++) await stamp(full.id, slot, day(-2));
await stamp(running.id, 1, day(-2));

const extend = (days, id = u(), reason = null, who = asProf) => who((x) => x('select extend_active_packs($1, $2, $3) as n', [id, days, reason])).then((r) => r[0].n);
const snapshot = async () => (await q('select id, expires_on from class_packs order by id')).map((r) => `${r.id} ${r.expires_on}`).join();
const before = await snapshot();
await denied('la alumna no recorre', extend(7, u(), null, asAna), FORBIDDEN);
await denied('sin sesión no se recorre', extend(7, u(), null, (action) => as(c, 'anon', null, action)), FORBIDDEN);
for (const days of [0, -7, null]) await denied(`recorrer ${days} días`, extend(days), '22023');
await denied('más de 90 días', extend(91), CHECK);
check('nada cambió con los rechazos', await snapshot() === before && (await q('select 1 from pack_extensions')).length === 0);

const operation = u();
check('alcanza a los tres activos', await extend(7, operation, '  No hubo clase ') === 3);
check('activo: +7', await expiry(running.id) === day(17));
check('en su último día: +7', await expiry(lastDay.id) === day(7));
check('comprado por adelantado: también es activo', await expiry(ahead.id) === day(54));
check('el vencido queda igual', await expiry(expired.id) === day(-1) && await status(expired.id) === 'vencida 0 8');
check('el agotado queda igual', await expiry(full.id) === day(10) && await status(full.id) === 'agotada 8 0');
check('doble clic: no vuelve a sumar', await extend(7, operation) === 3 && await expiry(running.id) === day(17));
const [log] = await asProf((x) => x('select days, reason from pack_extensions'));
check('queda el motivo', log.days === 7 && log.reason === 'No hubo clase', JSON.stringify(log));
check('y a quién alcanzó', (await asProf((x) => x('select pack_id from pack_extension_packs'))).map((r) => r.pack_id).sort().join()
    === [running.id, lastDay.id, ahead.id].sort().join());
for (const table of ['pack_extensions', 'pack_extension_packs']) {
    check(`la alumna no lee ${table}`, (await asAna((x) => x(`select * from ${table}`))).length === 0);
}
await denied('ni escribe el historial', asAna((x) => x('insert into pack_extensions (id, days) values ($1, 7)', [u()])), FORBIDDEN);
check('otro recorrido sí suma, sin motivo', await extend(7) === 3 && await expiry(running.id) === day(24));

// doce pestañas con la misma operación
const pool = await Promise.all(Array.from({ length: 12 }, () => connect('postgres', 'packs')));
const same = u();
const results = await Promise.all(pool.map((x) => extend(7, same, null, (action) => as(x, 'authenticated', prof, action))));
check('12 a la vez: una sola suma', results.every((n) => n === 3) && await expiry(running.id) === day(31), results.join());
await Promise.all(pool.map((x) => x.end()));

report('Paquetes de 8 clases');
await c.end();
