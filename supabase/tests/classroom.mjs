/* Casos del taller: quien faltó a clase no recibe la tarjeta nueva, y los Perfects de clase. */
import { randomUUID as u } from 'node:crypto';
import { as, check, clone, report } from './db.mjs';

const c = await clone('classroom');
const q = (sql, params) => c.query(sql, params).then((r) => r.rows);
// un solo paso de aprendizaje: aquí basta un acierto para resolver una tarjeta nueva
await q("update app_settings set learning_steps = '10m'");
const [prof, vino, falto] = [u(), u(), u()];
for (const id of [prof, vino, falto]) await q('insert into auth.users (id) values ($1)', [id]);
await q("insert into admins (id, display_name) values ($1, 'P')", [prof]);
for (const [id, name] of [[vino, 'vino'], [falto, 'falto']]) {
    await q("insert into students (id, username, display_name) values ($1, $2, 'X')", [id, name]);
}
const asProf = (action) => as(c, 'authenticated', prof, action);
/** Octubre de 2026, hora de México. */
const at = (day) => new Date(Date.UTC(2026, 9, day, 18));
const answer = async (who, card, when, outcome = 'correct') => (await q(
    "select * from private.record_answer($1, $2, $3, $4, 'input', 'n', null, $5)", [who, u(), card, outcome, when]))[0];
const progress = async (card) => JSON.stringify(await q('select * from card_progress where student_id = $1 and card_id = $2', [falto, card]));

// ---------- Tarjeta nueva en un mazo asignado, excluida para quien faltó ----------
const [{ id: deck }] = await asProf((x) => x("insert into decks (name) values ('Fracciones') returning id"));
for (const id of [vino, falto]) await asProf((x) => x('insert into deck_assignments (student_id, deck_id) values ($1, $2)', [id, deck]));
const newCard = async () => (await asProf((x) => x('select save_card($1) as id', [{ deckId: deck, type: 'dynamic', front: '1+1', backMode: 'auto' }])))[0].id;
const sees = async (who, card) => (await as(c, 'authenticated', who, (x) => x('select card_id from get_study_queue() where card_id = $1', [card]))).length === 1
    && (await as(c, 'authenticated', who, (x) => x('select id from cards where id = $1', [card]))).length === 1;
const setAccess = (card, access) => asProf((x) => x(`insert into card_assignments (student_id, card_id, access) values ($1, $2, $3)
    on conflict (student_id, card_id) do update set access = excluded.access`, [falto, card, access]));

const [vieja, nueva] = [await newCard(), await newCard()];
check('la nueva les aparece sola a los dos', await sees(vino, nueva) && await sees(falto, nueva));
await setAccess(nueva, 'excluded');
check('excluida solo para quien faltó', await sees(vino, nueva) && !(await sees(falto, nueva)));
check('conserva el resto del mazo', await sees(falto, vieja));
await setAccess(nueva, 'included');
check('al ponerse al día, vuelve', await sees(falto, nueva));

// ahora con repaso avanzado: acierto, fallo, acierto y acierto
await answer(falto, nueva, at(5));
await answer(falto, nueva, at(6), 'incorrect');
await answer(falto, nueva, at(6));
await answer(falto, nueva, at(7));
const before = await progress(nueva);
check('tiene repaso', before.includes('"repetitions":2') && before.includes('"lapses":1'), before);
await setAccess(nueva, 'excluded');
check('excluida no admite respuestas', !(await answer(falto, nueva, at(20))).accepted);
check('el repaso sigue intacto', await progress(nueva) === before);
await asProf((x) => x('delete from card_assignments where student_id = $1 and card_id = $2', [falto, nueva]));
check('al quitar la exclusión, el mazo la devuelve con su repaso', await progress(nueva) === before);
await answer(falto, nueva, at(20));
check('y continúa donde iba', (await progress(nueva)).includes('"repetitions":3'));

// ---------- Perfects de clase ----------
const lote = [];
for (let i = 0; i < 5; i++) lote.push(await newCard());
/** Un día activo; con «fallo» no hay Perfect. */
async function activeDay(who, day, fail) {
    await q('delete from card_progress where student_id = $1', [who]);
    if (fail) await answer(who, vieja, at(day), 'incorrect');
    for (const card of [vieja, nueva, ...lote]) await answer(who, card, at(day));
    return (await q('select * from private.finish_session($1, $2)', [who, at(day)]))[0].perfect;
}
const stars = async (who) => (await q('select milestone from weekly_star_awards where student_id = $1 and week_start = $2 order by 1', [who, '2026-10-12'])).map((r) => r.milestone).join();
const classPerfect = (who, day) => asProf((x) => x("select grant_reward($1, $2, 'perfects', 1, 'class', null, $3)", [u(), who, `2026-10-${day}`]));

// los dos estudian 4 días: uno con 2 Perfects de la app, otro con 1 de la app y 3 de clase
for (const day of [12, 13, 14]) await classPerfect(falto, day);
for (const day of [12, 13, 14, 15]) {
    await activeDay(vino, day, day > 13);
    await activeDay(falto, day, day > 12);
}
check('2 Perfects de la app abren el atajo', await stars(vino) === 'habit,constancy', await stars(vino));
check('1 de la app y 3 de clase, no', await stars(falto) === 'habit', await stars(falto));
await classPerfect(falto, 15);
await answer(falto, vieja, at(16));
check('ni al registrarlos después', await stars(falto) === 'habit', await stars(falto));

const [totals] = await q('select perfects, app_perfects, manual_perfects from student_totals where student_id = $1', [falto]);
check('los totales los distinguen', [totals.perfects, totals.app_perfects, totals.manual_perfects].map(Number).join() === '5,1,4', JSON.stringify(totals));
const history = await q(`select origin, sum(amount)::int as n from reward_history
    where student_id = $1 and kind = 'perfects' group by origin order by origin`, [falto]);
check('el historial también', history.map((r) => `${r.origin}:${r.n}`).join() === 'app:1,class:4', JSON.stringify(history));

report('Casos del taller');
await c.end();
