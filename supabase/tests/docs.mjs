/* Las consultas de ejemplo de DESIGN.md funcionan y devuelven lo que dicen. */
import { randomUUID as u } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { as, check, clone, report } from './db.mjs';

const doc = readFileSync(new URL('../DESIGN.md', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const [starCard, packs, overview, ...others] = [...doc.matchAll(/```sql\n([\s\S]*?)```/g)].map((m) => m[1]);
check('hay tres consultas en el documento', overview && !others.length);

const c = await clone('docs');
const q = (sql, params) => c.query(sql, params).then((r) => r.rows);
const [prof, ana, beto] = [u(), u(), u()];
for (const id of [prof, ana, beto]) await q('insert into auth.users (id) values ($1)', [id]);
await q("insert into admins (id, display_name) values ($1, 'P')", [prof]);
for (const [id, name] of [[ana, 'ana'], [beto, 'beto']]) {
    await q('insert into students (id, username, display_name) values ($1, $2, $2)', [id, name]);
}
const asProf = (action) => as(c, 'authenticated', prof, action);
await asProf((x) => x("select grant_reward($1, $2, 'stars', 10, 'class')", [u(), ana]));
const [actual, viejo] = [u(), u()];
await asProf((x) => x(`insert into class_packs (id, student_id, starts_on, expires_on)
    values ($1, $3, current_date - 90, current_date - 30), ($2, $3, current_date - 5, current_date + 50)`, [viejo, actual, ana]));
await asProf((x) => x('insert into class_stamps (pack_id, slot) values ($1, 1)', [actual]));

const [stars] = await as(c, 'authenticated', ana, (x) => x(starCard));
check('saldo de estrellas', Number(stars.on_card) === 10 && stars.can_redeem === true, JSON.stringify(stars));
const slots = await as(c, 'authenticated', ana, (x) => x(packs));
check('dos paquetes de 8 casillas, primero el que está en uso', slots.length === 16
    && slots[0].pack_id === actual && slots[0].stamped && !slots[1].stamped && slots[8].status === 'vencida');
check('otro alumno no ve paquetes ajenos', (await as(c, 'authenticated', beto, (x) => x(packs))).length === 0);
const list = await asProf((x) => x(overview));
check('resumen del profesor', list.map((r) => `${r.display_name}:${r.on_card}:${r.active_packs}`).join() === 'ana:10:1,beto:0:0', JSON.stringify(list));

report('Consultas de DESIGN.md');
await c.end();
