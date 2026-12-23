/*
 * Repetición espaciada: los valores que da Anki, escritos a mano, y lo que la rodea (cola, puntos,
 * ajustes). Que srs.js y el SQL coincidan entre sí lo comprueba parity.mjs.
 */
import { randomUUID as u } from 'node:crypto';
import { as, check, clone, denied, report } from './db.mjs';

const c = await clone('anki');
const q = (sql, params) => c.query(sql, params).then((r) => r.rows);
const prof = u();
await q('insert into auth.users (id) values ($1)', [prof]);
await q("insert into admins (id, display_name) values ($1, 'P')", [prof]);
const asProf = (action) => as(c, 'authenticated', prof, action);
const set = (changes) => q(`update app_settings set ${changes}`);

const [{ id: deck }] = await q("insert into decks (name) values ('M') returning id");
let serial = 0;
async function newCard(who, isStatic = true) {
    const [{ id }] = await q(`insert into cards (deck_id, card_type, front, back_mode, back, created_at)
        values ($1, $2, '1+1', $3, $4, $5) returning id`,
    [deck, isStatic ? 'static' : 'dynamic', isStatic ? 'manual' : 'auto', isStatic ? '2' : null, new Date(2026, 0, 1, 0, ++serial)]);
    await q('insert into card_assignments (student_id, card_id) values ($1, $2)', [who, id]);
    return id;
}
async function student(limit = 100) {
    const id = u();
    await q('insert into auth.users (id) values ($1)', [id]);
    await q("insert into students (id, username, display_name, daily_card_limit) values ($1, $2, 'X', $3)", [id, `al${++serial}`, limit]);
    return id;
}
/** Octubre de 2026, hora de México (UTC−6). */
const at = (day, hour = 12, minute = 0, second = 0) => new Date(Date.UTC(2026, 9, day, hour + 6, minute, second));
const rate = async (who, card, when, rating) => (await q("select * from private.record_answer($1, $2, $3, $4, 'self_grade', 'n', null, $5, $6)",
    [who, u(), card, rating === 'again' ? 'incorrect' : 'correct', when, rating]))[0];
const answer = async (who, card, when, outcome = 'correct') => (await q("select * from private.record_answer($1, $2, $3, $4, 'input', 'n', null, $5)",
    [who, u(), card, outcome, when]))[0];
const row = async (who, card) => (await q('select * from card_progress where student_id = $1 and card_id = $2', [who, card]))[0];
/** «estado paso intervalo facilidad fallos» */
const state = async (who, card) => { const r = await row(who, card); return `${r.status} ${r.step} ${r.interval_days} ${Number(r.ease_factor)} ${r.lapses}`; };
const queue = async (who, when) => (await q('select card_id, session_kind, status, due_in from private.study_queue($1, $2) order by queue_position', [who, when]));
const ids = async (who, when) => (await queue(who, when)).map((r) => r.card_id).join();
const same = (name, got, wanted) => check(name, got === wanted, `«${got}» ≠ «${wanted}»`);

const ana = await student();

// ---------- Nueva: 1m 10m → 1 día ----------
const first = {};
for (const rating of ['again', 'hard', 'good', 'easy']) {
    const card = await newCard(ana);
    const got = await rate(ana, card, at(1), rating);
    first[rating] = `${got.due_in ?? `${got.interval_days} d`} ${got.still_today} | ${await state(ana, card)}`;
}
same('nueva, «Otra vez»: 1m', first.again, '60 true | learning 0 0 2.5 0');
same('nueva, «Difícil»: 5,5m, entre los dos pasos', first.hard, '330 true | learning 0 0 2.5 0');
same('nueva, «Bien»: 10m', first.good, '600 true | learning 1 0 2.5 0');
same('nueva, «Fácil»: 4 días', first.easy, '4 d false | review 0 4 2.5 0');

const card = await newCard(ana);
await rate(ana, card, at(1), 'good');
same('en el último paso, «Difícil» lo repite', String((await rate(ana, card, at(1, 12, 10), 'hard')).due_in), '600');
await rate(ana, card, at(1, 12, 20), 'again');
same('«Otra vez» vuelve al primero, sin bajar la facilidad', await state(ana, card), 'learning 0 0 2.5 0');
await rate(ana, card, at(1, 12, 21), 'good');
await rate(ana, card, at(1, 12, 31), 'good');
same('dos «Bien» la gradúan a 1 día', await state(ana, card), 'review 0 1 2.5 0');

// ---------- Repaso ----------
/** Deja la tarjeta en repaso, con ese intervalo y tocando ese día, y la califica. */
async function review(rating, { interval = 10, ease = 2.5, due = 10, on = 10, lapses = 0 } = {}) {
    const id = await newCard(ana);
    await q(`insert into card_progress (student_id, card_id, status, repetitions, lapses, interval_days, ease_factor, due_on)
        values ($1, $2, 'review', 1, $3, $4, $5, $6)`, [ana, id, lapses, interval, ease, `2026-10-${String(due).padStart(2, '0')}`]);
    await rate(ana, id, at(on), rating);
    return [id, await state(ana, id)];
}
same('«Difícil»: ×1.2 y −0.15', (await review('hard'))[1], 'review 0 12 2.35 0');
same('«Bien»: × facilidad', (await review('good'))[1], 'review 0 25 2.5 0');
same('«Fácil»: × facilidad × 1.3 y +0.15', (await review('easy'))[1], 'review 0 33 2.65 0');
same('de 1 día, «Difícil» llega a 2', (await review('hard', { interval: 1 }))[1], 'review 0 2 2.35 0');
same('de 1 día, «Bien» llega a 3', (await review('good', { interval: 1 }))[1], 'review 0 3 2.5 0');
same('de 1 día, «Fácil» llega a 4', (await review('easy', { interval: 1 }))[1], 'review 0 4 2.65 0');
same('con la facilidad mínima tampoco se estanca', (await review('good', { interval: 1, ease: 1.3 }))[1], 'review 0 3 1.3 0');
same('la facilidad no baja de 1.3', (await review('hard', { ease: 1.35 }))[1], 'review 0 12 1.3 0');
same('el intervalo no pasa de un año', (await review('easy', { interval: 300 }))[1], 'review 0 365 2.65 0');

// ---------- Fallar un repaso ----------
const [lapsed, afterLapse] = await review('again', { interval: 40 });
same('«Otra vez»: −0.20 y a reaprender', afterLapse, 'relearning 0 1 2.3 1');
same('en 10m', String(Math.round((+(await row(ana, lapsed)).due_at - at(10)) / 1000)), '600');
await rate(ana, lapsed, at(10, 12, 10), 'again');
same('otro fallo mientras reaprende no la castiga más', await state(ana, lapsed), 'relearning 0 1 2.3 1');
same('«Difícil» con un solo paso: 15m', String((await rate(ana, lapsed, at(10, 12, 20), 'hard')).due_in), '900');
await rate(ana, lapsed, at(10, 12, 35), 'good');
same('al corregirla vuelve a 1 día', await state(ana, lapsed), 'review 0 1 2.3 1');
const [eased] = await review('again', { interval: 40 });
await rate(ana, eased, at(10, 12, 10), 'easy');
same('o a 2 con «Fácil»', await state(ana, eased), 'review 0 2 2.3 1');

// ---------- Atraso: no caduca, y cuenta a favor ----------
same('10 días tarde, «Bien»: (10 + 5) × 2.5', (await review('good', { due: 10, on: 20 }))[1], 'review 0 38 2.5 0');
same('10 días tarde, «Fácil»: 20 × 2.5 × 1.3', (await review('easy', { due: 10, on: 20 }))[1], 'review 0 65 2.65 0');
same('10 días tarde, «Difícil» no gana nada', (await review('hard', { due: 10, on: 20 }))[1], 'review 0 12 2.35 0');
const beto = await student();
const [old, older] = [await newCard(beto), await newCard(beto)];
for (const [id, due] of [[old, '2026-08-02'], [older, '2024-01-01']]) {
    await q(`insert into card_progress (student_id, card_id, status, repetitions, interval_days, ease_factor, due_on)
        values ($1, $2, 'review', 3, 8, 2.5, $3)`, [beto, id, due]);
}
same('60 días y casi 3 años tarde: siguen ahí, la más atrasada primero', await ids(beto, at(1)), [older, old].join());
const got = await rate(beto, old, at(1), 'good');
same('y se responde con su bono: (8 + 30) × 2.5', `${got.accepted} ${got.interval_days}`, 'true 95');

// ---------- Orden y «learn ahead» ----------
const caro = await student();
const [n1, n2, n3] = [await newCard(caro), await newCard(caro), await newCard(caro)];
same('nuevas en el orden en que se crearon', await ids(caro, at(1)), [n1, n2, n3].join());
await rate(caro, n1, at(1), 'again');
same('la fallada espera su minuto detrás de las demás', await ids(caro, at(1, 12, 0, 30)), [n2, n3, n1].join());
same('y al cumplirlo pasa al frente', await ids(caro, at(1, 12, 1)), [n1, n2, n3].join());
await rate(caro, n2, at(1, 12, 1), 'good');
await rate(caro, n3, at(1, 12, 1), 'easy');
await rate(caro, n1, at(1, 12, 1), 'easy');
same('sin otras, se adelanta la de 10m', await ids(caro, at(1, 12, 1)), n2);
await set('learn_ahead_minutes = 5');
same('con 5m de margen, no', await ids(caro, at(1, 12, 1)), '');
const end = (await q('select * from private.finish_session($1, $2)', [caro, at(1, 12, 2)]))[0];
check('y no impide terminar', end.completed && end.pending_cards === 0 && !end.flawless, JSON.stringify(end));
same('vuelve más tarde', await ids(caro, at(1, 12, 8)), n2);
await rate(caro, n2, at(1, 12, 11), 'good');
check('sin segunda oportunidad de Perfect', !(await q('select * from private.finish_session($1, $2)', [caro, at(1, 12, 12)]))[0].flawless);
await set('learn_ahead_minutes = 20');

const dora = await student();
const late = await newCard(dora);
await rate(dora, late, at(1, 23, 55), 'good');
same('un paso que cruza la medianoche ya no sale hoy', await ids(dora, at(1, 23, 56)), '');
same('sino desde que empieza el día siguiente', await ids(dora, at(2, 0, 0)), late);

const many = await student(5);
const lote = [];
for (let i = 0; i < 12; i++) lote.push(await newCard(many));
await set("new_card_order = 'random'");
const shuffled = await ids(many, at(1));
check('al azar: otro orden, las mismas', shuffled !== lote.join() && [...shuffled.split(',')].sort().join() === [...lote].sort().join());
same('pero estable entre consultas', await ids(many, at(1, 13)), shuffled);
await set("new_card_order = 'sequential'");

// ---------- Tope diario con pasos ----------
for (const id of lote.slice(0, 5)) await rate(many, id, at(1), 'good');
const daily = await queue(many, at(1, 12, 1));
check('a medio aprender siguen siendo de la diaria', daily.slice(0, 5).every((r) => r.session_kind === 'daily' && r.status === 'learning')
    && daily.length === 12 && daily[5].session_kind === 'extended', JSON.stringify(daily));
check('y la extendida espera', !(await rate(many, lote[5], at(1, 12, 1), 'good')).accepted);
for (const id of lote.slice(0, 5)) await rate(many, id, at(1, 12, 10), 'good');
check('al graduarse, la diaria termina', (await q('select * from private.finish_session($1, $2)', [many, at(1, 12, 11)]))[0].completed);

// ---------- Puntos: una vez al día por tarjeta ----------
const eva = await student();
const total = async () => Number((await q('select points from student_totals where student_id = $1', [eva]))[0].points);
const calc = await newCard(eva, false);
const steps = [];
for (const minute of [0, 10]) steps.push((await answer(eva, calc, at(5, 12, minute))).points);
same('3 al acertarla y 0 en el segundo paso', steps.join(), '3,0');
const [result] = await q('select graded, first_try, corrected, points from session_results where student_id = $1', [eva]);
same('el resumen la cuenta una vez', Object.values(result).map(Number).join(), '2,1,0,3');
const nearly = await newCard(eva, false);
await answer(eva, nearly, at(5, 13), 'almost');
same('«casi» y acierto: «Difícil», +2', `${(await answer(eva, nearly, at(5, 13, 1))).points} ${await state(eva, nearly)}`, '2 learning 0 0 2.5 0');
same('acertarla limpia después: «Bien»', `${(await answer(eva, nearly, at(5, 13, 7))).points} ${await state(eva, nearly)}`, '0 learning 1 0 2.5 0');
const wrong = await newCard(eva, false);
await answer(eva, wrong, at(5, 14), 'incorrect');
await answer(eva, wrong, at(5, 14, 1), 'almost');
same('tras un fallo, corregirla es «Bien», +1', `${(await answer(eva, wrong, at(5, 14, 2))).points} ${await state(eva, wrong)}`, '1 learning 1 0 2.5 0');
same('total', String(await total()), '6');
for (const [rating, points] of [['hard', 1], ['good', 1], ['easy', 1], ['again', 0]]) {
    same(`autoevaluación «${rating}»: ${points}`, String((await rate(eva, await newCard(eva), at(5, 15), rating)).points), String(points));
}
await denied('«Otra vez» no puede ser acierto', q("select private.record_answer($1, $2, $3, 'correct', 'self_grade', 'n', null, $4, 'again')", [eva, u(), await newCard(eva), at(5)]), '22023');
await denied('ni se elige botón escribiendo', q("select private.record_answer($1, $2, $3, 'correct', 'input', 'n', null, $4, 'easy')", [eva, u(), await newCard(eva, false), at(5)]), '22023');

// reenvío: la misma respuesta, el mismo estado
const resent = await newCard(eva);
const once = u();
const send = async () => (await q("select * from private.record_answer($1, $2, $3, 'correct', 'self_grade', 'n', null, $4, 'good')", [eva, once, resent, at(5, 16)]))[0];
same('reenviar no avanza otro paso', JSON.stringify(await send()), JSON.stringify(await send()));

// ---------- Ajustes ----------
const change = (action, changes) => action((x) => x(`update app_settings set ${changes} returning 1`));
check('el profesor los cambia', (await change(asProf, "learning_steps = '30s 5m 2h 1d', relearning_steps = '5m', starting_ease = 2, min_ease = 1.5, interval_modifier = 0.9")).length === 1);
check('la alumna los lee, no los cambia', (await as(c, 'authenticated', eva, (x) => x('select learning_steps from app_settings'))).length === 1
    && (await change((action) => as(c, 'authenticated', eva, action), 'starting_ease = 3')).length === 0);
for (const bad of ["learning_steps = ''", "learning_steps = '1m  10m'", "learning_steps = '10'", "learning_steps = '0m'", "relearning_steps = '1x'",
    'starting_ease = 1.4', 'min_ease = 1', 'interval_modifier = 0', 'easy_interval_days = 0', 'graduating_interval_days = 5', 'learn_ahead_minutes = 721']) {
    await denied(bad, change(asProf, bad), '23514');
}
const custom = await newCard(eva);
const waits = [];
for (const minute of [0, 5, 125]) waits.push((await rate(eva, custom, at(6, 8, minute), 'good')).due_in);
same('valen desde la siguiente respuesta', waits.slice(0, 2).join(), '300,7200');
same('un paso de un día queda para mañana', String((await row(eva, custom)).due_on), '2026-10-07');
await set("learning_steps = '10m'");
await rate(eva, custom, at(7), 'good');
same('con menos pasos de los que llevaba, se gradúa', await state(eva, custom), 'review 0 1 2 0');

report('Repetición espaciada (Anki)');
await c.end();
