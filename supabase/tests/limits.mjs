/* Tope diario, «Seguir estudiando», corte del día en México y que no se pueda farmear. */
import { randomUUID as u } from 'node:crypto';
import { as, check, clone, connect, denied, report } from './db.mjs';

const c = await clone('limits');
const q = (sql, params) => c.query(sql, params).then((r) => r.rows);
// un solo paso de aprendizaje: aquí basta un acierto para resolver una tarjeta nueva
await q("update app_settings set learning_steps = '10m'");
const prof = u();
await q('insert into auth.users (id) values ($1)', [prof]);
await q("insert into admins (id, display_name) values ($1, 'P')", [prof]);
const asProf = (action) => as(c, 'authenticated', prof, action);

const [{ id: deck }] = await q("insert into decks (name) values ('M') returning id");
const cards = [];
for (let i = 0; i < 25; i++) {
    const [{ id }] = await q(`insert into cards (deck_id, card_type, front, back_mode, created_at)
        values ($1, 'dynamic', '1+1', 'auto', $2) returning id`, [deck, new Date(2026, 0, 1, 0, i)]);
    cards.push(id);
}
let serial = 0;
async function student() {
    const id = u();
    await q('insert into auth.users (id) values ($1)', [id]);
    await q("insert into students (id, username, display_name) values ($1, $2, 'X')", [id, `al${++serial}`]);
    await q('insert into deck_assignments (student_id, deck_id) values ($1, $2)', [id, deck]);
    return id;
}
/** Octubre de 2026, hora de México (UTC−6). */
const at = (day, hour = 12, minute = 0) => new Date(Date.UTC(2026, 9, day, hour + 6, minute));
const answer = async (who, card, when, outcome = 'correct') => (await q(
    "select * from private.record_answer($1, $2, $3, $4, 'input', 'n', null, $5)", [who, u(), card, outcome, when]))[0];
const finish = async (who, when) => (await q('select * from private.finish_session($1, $2)', [who, when]))[0];
const queue = (who, when) => q(`select card_id, session_kind from private.study_queue($1, $2)
    order by queue_position`, [who, when]);
const split = async (who, when) => {
    const rows = await queue(who, when);
    return ['daily', 'extended'].map((kind) => rows.filter((r) => r.session_kind === kind).length).join('+');
};
const limit = (who, value) => asProf((x) => x('update students set daily_card_limit = $1 where id = $2 returning 1', [value, who]));

// configuración
const ana = await student();
const asAna = (action) => as(c, 'authenticated', ana, action);
check('10 por defecto y el resto aparte', await split(ana, at(5)) === '10+15');
await asProf((x) => x('update app_settings set daily_card_limit = 7'));
check('cambiar el general alcanza a quien no tiene tope propio', await split(ana, at(5)) === '7+18');
await limit(ana, 4);
check('el propio manda', await split(ana, at(5)) === '4+21');
await limit(ana, null);
await asProf((x) => x('update app_settings set daily_card_limit = 10'));
for (const value of [0, 101]) await denied(`tope ${value}`, limit(ana, value), '23514');
check('la alumna no cambia su tope', (await asAna((x) => x('update students set daily_card_limit = 100 returning 1'))).length === 0);
check('ni el general', (await asAna((x) => x('update app_settings set daily_card_limit = 100 returning 1'))).length === 0);
await denied('no hay segunda fila de ajustes', q('insert into app_settings (id) values (false)'), '23514');
check('la API devuelve el tipo de sesión', (await asAna((x) => x('select session_kind from get_study_queue()'))).filter((r) => r.session_kind === 'daily').length === 10);

// sesión diaria
check('la extendida espera a la diaria', !(await answer(ana, cards[10], at(5))).accepted);
await answer(ana, cards[0], at(5), 'incorrect');
check('una fallada no gasta ni libera lugar', await split(ana, at(5)) === '10+15'
    && (await queue(ana, at(5)))[9].card_id === cards[0]);
check('y vuelve la primera cuando llega su momento', (await queue(ana, at(5, 12, 10)))[0].card_id === cards[0]);
for (const card of cards.slice(0, 9)) await answer(ana, card, at(5));
let end = await finish(ana, at(5));
check('falta una: no cierra', !end.completed && end.pending_cards === 1, JSON.stringify(end));
await answer(ana, cards[9], at(5));
end = await finish(ana, at(5));
check('diez resueltas: cierra la diaria', end.completed && end.kind === 'daily' && end.graded === 11, JSON.stringify(end));
check('y dice cuántas quedan para seguir', end.extended_cards === 15 && await split(ana, at(5)) === '0+15');
check('día activo sin vaciar todo', (await q('select 1 from study_days where student_id = $1', [ana])).length === 1);
check('con un fallo no hay Perfect', !end.perfect);

// «Seguir estudiando»
check('una resuelta no vuelve a puntuar', !(await answer(ana, cards[0], at(5, 13))).accepted);
check('una pendiente sí', (await answer(ana, cards[10], at(5, 13))).points === 3);
check('ni esa se repite', !(await answer(ana, cards[10], at(5, 13))).accepted);
const sessions = () => q('select kind, completed_at is not null as done from study_sessions where student_id = $1 order by kind', [ana]);
check('queda como extendida sin terminar', JSON.stringify(await sessions()) === JSON.stringify([{ kind: 'daily', done: true }, { kind: 'extended', done: false }]));
end = await finish(ana, at(5, 13));
check('dejarla a medias no cierra ni penaliza', !end.completed && end.kind === 'extended' && end.pending_cards === 14);
for (const card of cards.slice(11)) await answer(ana, card, at(5, 14));
end = await finish(ana, at(5, 14));
check('terminarla sin fallos no da el Perfect perdido', end.completed && end.kind === 'extended' && end.flawless && !end.perfect, JSON.stringify(end));
check('sin pendientes no hay nada que sumar', await split(ana, at(5, 15)) === '0+0' && !(await answer(ana, cards[3], at(5, 15))).accepted);
check('una vez cada una: 24 a la primera y 1 corregida', Number((await q('select points from student_totals where student_id = $1', [ana]))[0].points) === 24 * 3 + 1);
check('al día siguiente vuelven según su repaso', await split(ana, at(6)) === '10+15');
for (const card of cards.slice(0, 10)) await answer(ana, card, at(6));
check('las que aún no tocan no salen ni en la extendida', await split(ana, at(7)) === '10+5' && !(await answer(ana, cards[0], at(7))).accepted);

// corte del día: 18:30 en México ya es mañana en UTC
const beto = await student();
for (const card of cards.slice(0, 6)) await answer(beto, card, at(5, 17));
check('a las 18:30 sigue siendo el mismo día', await split(beto, at(5, 18, 30)) === '4+15');
for (const card of cards.slice(6, 10)) await answer(beto, card, at(5, 23, 59));
check('a las 23:59, tope cumplido', await split(beto, at(5, 23, 59)) === '0+15');
check('a las 00:01, tope nuevo', (await split(beto, at(6, 0, 1))).startsWith('10+'));

// siguió sin cerrar la diaria (se cortó la conexión): los premios no se pierden
check('la extendida cierra la diaria pendiente', (await answer(beto, cards[10], at(5, 23, 59))).accepted
    && (await q('select 1 from perfect_awards where student_id = $1', [beto])).length === 1);

// cambiar el tope a media jornada
const caro = await student();
await limit(caro, 2);
for (const card of cards.slice(0, 2)) await answer(caro, card, at(5));
check('con tope 2 el día es activo con 2', (await finish(caro, at(5))).perfect && (await q('select 1 from study_days where student_id = $1', [caro])).length === 1);
await answer(caro, cards[2], at(5), 'incorrect');
await limit(caro, 3);
check('subirlo abre un lugar más', await split(caro, at(5)) === '1+22');
check('un fallo de la extendida no se borra al pasar a la diaria', (await answer(caro, cards[2], at(5))).points === 1);
await limit(caro, 1);
check('bajarlo no da negativos', await split(caro, at(5)) === '0+22');

// doce conexiones a la vez no rebasan el tope
const dani = await student();
const pool = await Promise.all(Array.from({ length: 12 }, () => connect('postgres', 'limits')));
await Promise.all(pool.map((x, i) => x.query("select private.record_answer($1, $2, $3, 'correct', 'input', 'n', null, $4)", [dani, u(), cards[i], at(5)])));
check('en paralelo, diez en la diaria', Number((await q(`select count(*) as n from study_answers a join study_sessions s on s.id = a.session_id
    where s.student_id = $1 and s.kind = 'daily'`, [dani]))[0].n) === 10);
await Promise.all(pool.map((x) => x.end()));

report('Tope diario y sesión extendida');
await c.end();
