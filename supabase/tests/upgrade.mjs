/* La migración de repetición espaciada sobre una base en uso: nadie pierde progreso, puntos ni premios. */
import { randomUUID as u } from 'node:crypto';
import { MIGRATIONS, as, build, check, connect, migrate, report } from './db.mjs';

const [initial, ...rest] = MIGRATIONS;
await build('upgrade', [initial]);
const c = await connect('postgres', 'upgrade');
const q = (sql, params) => c.query(sql, params).then((r) => r.rows);
const at = (day, hour = 12) => new Date(Date.UTC(2026, 9, day, hour + 6));

const ana = u();
await q('insert into auth.users (id) values ($1)', [ana]);
await q("insert into students (id, username, display_name) values ($1, 'ana', 'Ana')", [ana]);
const [{ id: deck }] = await q("insert into decks (name) values ('M') returning id");
await q('insert into deck_assignments (student_id, deck_id) values ($1, $2)', [ana, deck]);
// con las funciones de antes: 1 = acierto, 0 = fallo, un día cada una
const HISTORY = { nueva: '', fallada: '0', aprendida: '1', avanzada: '111', recaida: '110', recuperada: '1101', 'muchos fallos': '10101010101010101' };
const cards = {};
for (const [name, history] of Object.entries(HISTORY)) {
    const [{ id }] = await q("insert into cards (deck_id, card_type, front, back_mode) values ($1, 'dynamic', '1+1', 'auto') returning id", [deck]);
    cards[name] = id;
    let day = 1;
    for (const mark of history) {
        await q("select private.record_answer($1, $2, $3, $4, 'input', 'n', null, $5)", [ana, u(), id, mark === '1' ? 'correct' : 'incorrect', at(day)]);
        const [progress] = await q("select due_on - '2026-10-01'::date + 1 as day from card_progress where card_id = $1", [id]);
        day = progress.day;
    }
}
const snapshot = async () => ({
    progress: await q('select card_id, status, repetitions, lapses, ease_factor::float as ease, due_on from card_progress order by card_id'),
    intervals: await q("select card_id, interval_days from card_progress where status = 'review' order by card_id"),
    answers: await q('select id, outcome, points_awarded, answered_at from study_answers order by id'),
    results: await q('select * from session_results order by session_id'),
    totals: await q('select * from student_totals'),
    ranks: await q('select * from student_ranks'),
});
const before = await snapshot();
await migrate('upgrade', rest);
const after = await snapshot();
for (const key of Object.keys(before)) check(`${key} intacto`, JSON.stringify(after[key]) === JSON.stringify(before[key]), `${JSON.stringify(before[key])} → ${JSON.stringify(after[key])}`);
check('había de todo', new Set(before.progress.map((r) => r.status)).size === 3 && before.progress.some((r) => r.ease === 1.3) && before.answers.length === 29, String(before.answers.length));

const state = async (name) => { const [r] = await q('select * from card_progress where card_id = $1', [cards[name]]); return `${r.status} ${r.step} ${r.interval_days} ${Number(r.ease_factor)}`; };
check('las falladas quedan en el primer paso', await state('fallada') === 'learning 0 0 2.5' && await state('recaida') === 'relearning 0 1 2.3', `${await state('fallada')} | ${await state('recaida')}`);
const queue = await q('select card_id, status from private.study_queue($1, $2)', [ana, at(31)]);
check('todas siguen saliendo', queue.length === Object.keys(cards).length, String(queue.length));

// una página que todavía no se ha recargado envía como antes: sin «rating»
const old = await as(c, 'authenticated', ana, (x) => x("select * from submit_answer(p_answer_id => $1, p_card_id => $2, p_outcome => 'correct', p_answer_mode => 'input', p_instance_signature => 'n', p_response => '2')", [u(), cards.nueva]));
check('la página anterior sigue guardando', old[0].accepted && old[0].points === 3, JSON.stringify(old));
const [{ n }] = await q(`select count(*) as n from pg_proc p join pg_namespace s on s.oid = p.pronamespace
    where p.proname in ('submit_answer', 'record_answer', 'study_queue', 'get_study_queue') and s.nspname in ('public', 'private')`);
check('sin funciones duplicadas', n === 4, String(n));

report('Migración sobre datos anteriores');
await c.end();
