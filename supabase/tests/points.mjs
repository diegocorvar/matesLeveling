/* Puntajes configurables: valores de la semilla, cambios y quién puede hacerlos. */
import { randomUUID as u } from 'node:crypto';
import { as, check, clone, denied, report } from './db.mjs';

const FORBIDDEN = '42501';
const c = await clone('points');
const q = (sql, params) => c.query(sql, params).then((r) => r.rows);
const [prof, ana] = [u(), u()];
for (const id of [prof, ana]) await q('insert into auth.users (id) values ($1)', [id]);
await q("insert into admins (id, display_name) values ($1, 'P')", [prof]);
await q("insert into students (id, username, display_name) values ($1, 'ana', 'Ana')", [ana]);
const asProf = (action) => as(c, 'authenticated', prof, action);
const asAna = (action) => as(c, 'authenticated', ana, action);

const [{ id: deck }] = await q("insert into decks (name) values ('M') returning id");
async function newCard(isStatic = false) {
    const [{ id }] = await q(`insert into cards (deck_id, card_type, front, back_mode, back)
        values ($1, $2, '1+1', $3, $4) returning id`,
    [deck, isStatic ? 'static' : 'dynamic', isStatic ? 'manual' : 'auto', isStatic ? '2' : null]);
    await q('insert into card_assignments (student_id, card_id) values ($1, $2)', [ana, id]);
    return id;
}
/** Responde una tarjeta nueva con esos resultados y devuelve los puntos del último. */
async function play(outcomes, mode = 'input') {
    const card = await newCard(mode === 'self_grade');
    let last;
    for (const outcome of outcomes) {
        [last] = await asAna((x) => x('select * from submit_answer($1, $2, $3, $4, $5)', [u(), card, outcome, mode, 'n']));
    }
    return last.points;
}
const total = async () => Number((await q('select points from student_totals where student_id = $1', [ana]))[0].points);

check('a la primera: 3', await play(['correct']) === 3);
check('«casi» corregido: 2', await play(['almost', 'correct']) === 2);
check('error corregido: 1', await play(['incorrect', 'correct']) === 1);
check('error manda sobre «casi»: 1', await play(['almost', 'incorrect', 'correct']) === 1);
check('autoevaluación: 1', await play(['correct'], 'self_grade') === 1);
check('fallar no da ni quita', await play(['incorrect']) === 0);
check('total', await total() === 8);

const change = (action, value) => action((x) => x("update point_rules set points = $1 where achievement = 'first_try' returning 1", [value]));
check('la alumna ve la escala', (await asAna((x) => x('select * from point_rules'))).length === 4);
check('la alumna no la cambia', (await change(asAna, 100)).length === 0);
check('el profesor sí', (await change(asProf, 5)).length === 1);
check('lo siguiente vale 5', await play(['correct']) === 5);
check('lo ya ganado no cambia', await total() === 13);
await denied('fuera de rango', change(asProf, 101), '23514');
await denied('no se borran logros', asProf((x) => x('delete from point_rules')), FORBIDDEN);
await denied('sin sesión no se lee', as(c, 'anon', null, (x) => x('select * from point_rules')), FORBIDDEN);
await q('delete from point_rules');
await denied('sin configurar avisa en vez de dar 0', play(['correct']), 'P0002');

report('Puntajes');
await c.end();
