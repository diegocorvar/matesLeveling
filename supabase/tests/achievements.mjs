/*
 * Logros: las 17 reglas del repaso y el taller con sus casos que no deben contar, los disparadores del
 * profesor, que no se dupliquen, que el secreto no se filtre y que la migración reconozca el historial
 * que ya había. Las otras 15 están en bestiary.test.mjs.
 */
import { randomUUID as u } from 'node:crypto';
import { MIGRATIONS, as, build, check, clone, connect, denied, migrate, report } from './db.mjs';

const LOGROS = 'logros_grimorio';
const c = await clone('achievements');
const q = (sql, params) => c.query(sql, params).then((r) => r.rows);

/** Octubre de 2026, hora de México (UTC−6). El 5 es lunes. */
const at = (day, hour = 12, minute = 0) => new Date(Date.UTC(2026, 9, day, hour + 6, minute));
const date = (day) => `2026-10-${String(day).padStart(2, '0')}`;

/** Lo que hace falta para montar un alumno y hacerlo estudiar en la base «run». */
function world(run) {
    let serial = 0;
    async function student({ limit = null } = {}) {
        const id = u();
        await run('insert into auth.users (id) values ($1)', [id]);
        await run("insert into students (id, username, display_name, daily_card_limit) values ($1, $2, 'X', $3)", [id, `al${++serial}`, limit]);
        return id;
    }
    async function deck() {
        const [{ id }] = await run('insert into decks (name) values ($1) returning id', [`Mazo ${++serial}`]);
        return id;
    }
    /** n tarjetas de un mazo nuevo (o del indicado), ya asignadas a ese alumno. */
    async function cards(who, n, { type = 'dynamic', deckId = null } = {}) {
        const target = deckId ?? await deck();
        const ids = [];
        for (let i = 0; i < n; i++) {
            const [{ id }] = await run(`insert into cards (deck_id, card_type, front, back_mode, back, created_at)
                values ($1, $2, '1+1', $3, $4, $5) returning id`, [target, type, type === 'static' ? 'manual' : 'auto',
                type === 'static' ? '2' : null, new Date(Date.UTC(2026, 0, 1, 0, 0, ++serial))]);
            await run('insert into card_assignments (student_id, card_id) values ($1, $2)', [who, id]);
            ids.push(id);
        }
        return ids;
    }
    const answer = async (who, card, when, outcome = 'correct', mode = 'input') => {
        const [row] = await run('select * from private.record_answer($1, $2, $3, $4, $5, $6, null, $7)',
            [who, u(), card, outcome, mode, 'n', when]);
        if (!row.accepted) throw new Error(`respuesta no aceptada el ${when.toISOString()}`);
        return row;
    };
    /** Acierta esas tarjetas, un minuto cada una. */
    async function solve(who, ids, day, hour = 12, minute = 0, mode = 'input') {
        for (const [i, id] of ids.entries()) await answer(who, id, at(day, hour, minute + i), 'correct', mode);
    }
    const finish = async (who, when) => (await run('select * from private.finish_session($1, $2)', [who, when]))[0];
    return { student, deck, cards, answer, solve, finish };
}

const { student, deck, cards, answer, solve, finish } = world(q);

const evaluate = async (who) => (await q('select private.evaluate_achievements($1) as key', [who])).map((r) => r.key).sort();
const unlocked = async (who) => new Map((await q('select * from student_achievements where student_id = $1', [who])).map((r) => [r.achievement_key, r]));
const has = async (who, key) => {
    await evaluate(who);
    return (await unlocked(who)).has(key);
};
const expect = async (name, who, key, wanted) => check(name, await has(who, key) === wanted, `${key}: ${[...(await unlocked(who)).keys()].join()}`);
const activeDay = (who, day) => q('insert into study_days values ($1, $2) on conflict do nothing', [who, date(day)]);
const star = (who, day, milestone = 'habit') => q('insert into weekly_star_awards (student_id, milestone, awarded_at) values ($1, $2, $3)', [who, milestone, at(day)]);

const prof = u();
await q('insert into auth.users (id) values ($1)', [prof]);
await q("insert into admins (id, display_name) values ($1, 'P')", [prof]);
const asProf = (sql, params) => as(c, 'authenticated', prof, (x) => x(sql, params));
const reward = (who, kind, amount, origin = 'class') => asProf('select grant_reward($1, $2, $3, $4, $5)', [u(), who, kind, amount, origin]);
const only = (rows) => rows.map((r) => r.key);

// un solo paso de aprendizaje: un acierto resuelve una tarjeta nueva
await q("update app_settings set learning_steps = '10m'");

const [catalog] = await q(`select count(*) as n, count(*) filter (where is_secret) as secrets,
    count(*) filter (where is_active) as active, count(distinct icon_key) as icons from achievements`);
check('32 logros, uno secreto, cada uno con su emblema', catalog.n === 32 && catalog.secrets === 1 && catalog.active === 32 && catalog.icons === 32, JSON.stringify(catalog));

/* ---------- 1. pentasello ---------- */
let who = await student();
let ids = await cards(who, 9);
await solve(who, ids.slice(0, 5), 5);
await expect('pentasello: 5 seguidas a la primera', who, 'pentasello', true);
const [first] = await q('select id from study_sessions where student_id = $1', [who]);
check('con su sesión y su hora', (await unlocked(who)).get('pentasello').source_session_id === first.id
    && (await unlocked(who)).get('pentasello').unlocked_at.getTime() === at(5, 12, 4).getTime());

who = await student();
ids = await cards(who, 9);
await solve(who, ids.slice(0, 4), 5);
await answer(who, ids[4], at(5, 12, 10), 'incorrect');
await solve(who, ids.slice(5, 9), 5, 12, 11);
await answer(who, ids[4], at(5, 12, 30));
await expect('un fallo corta la racha, y corregirlo no suma', who, 'pentasello', false);

who = await student();
ids = await cards(who, 9);
await solve(who, ids.slice(0, 4), 5);
await answer(who, ids[4], at(5, 12, 10), 'almost');
await answer(who, ids[4], at(5, 12, 11));
await solve(who, ids.slice(5, 9), 5, 12, 12);
await expect('un «casi» también la corta', who, 'pentasello', false);

who = await student({ limit: 3 });
ids = await cards(who, 5);
await solve(who, ids.slice(0, 3), 5);
await finish(who, at(5, 12, 5));
await solve(who, ids.slice(3, 5), 5, 12, 20);
await finish(who, at(5, 12, 30));
await solve(who, ids.slice(0, 2), 6);
await expect('no se juntan sesiones distintas', who, 'pentasello', false);

who = await student();
ids = await cards(who, 5, { type: 'static' });
await solve(who, ids, 5, 12, 0, 'self_grade');
await expect('la autoevaluación no cuenta', who, 'pentasello', false);

await q("update app_settings set learning_steps = '1m 10m'");
who = await student();
ids = await cards(who, 5);
await solve(who, ids.slice(0, 3), 5);
await answer(who, ids[0], at(5, 12, 15));
await solve(who, ids.slice(3, 5), 5, 12, 16);
await expect('un segundo paso entre medias no la corta', who, 'pentasello', true);
await q("update app_settings set learning_steps = '10m'");

/* ---------- 2. folio_intacto ---------- */
who = await student();
ids = await cards(who, 10);
await solve(who, ids, 5);
await expect('sin cerrar la sesión no hay folio', who, 'folio_intacto', false);
await finish(who, at(5, 13));
await expect('folio: 10 sin fallos', who, 'folio_intacto', true);

who = await student();
ids = await cards(who, 10);
await answer(who, ids[0], at(5, 11), 'incorrect');
await solve(who, ids, 5);
await finish(who, at(5, 13));
await expect('con un fallo corregido no', who, 'folio_intacto', false);

who = await student();
await solve(who, await cards(who, 9), 5);
await finish(who, at(5, 13));
await expect('9 tarjetas con tope 10 no alcanzan', who, 'folio_intacto', false);

who = await student({ limit: 5 });
await solve(who, await cards(who, 5), 5);
await finish(who, at(5, 13));
await expect('con tope 5 bastan 5', who, 'folio_intacto', true);

who = await student({ limit: 4 });
await solve(who, await cards(who, 4), 5);
await finish(who, at(5, 13));
await expect('con tope menor de 5 no', who, 'folio_intacto', false);

who = await student({ limit: 20 });
await solve(who, await cards(who, 10), 5);
await finish(who, at(5, 13));
await expect('con tope 20 sirven 10', who, 'folio_intacto', true);

/* ---------- 3. tinta_dorada ---------- */
who = await student({ limit: 1 });
ids = await cards(who, 6);
const perfectDay = async (day, card) => {
    await answer(who, card, at(day));
    return finish(who, at(day, 13));
};
// cada día, la de repaso entra antes que las nuevas: se responde la que toque
const due = async (day) => (await q("select card_id from private.study_queue($1, $2) where session_kind = 'daily'", [who, at(day)]))[0].card_id;
for (let day = 5; day <= 8; day++) check(`Perfect del día ${day}`, (await perfectDay(day, await due(day))).perfect);
await reward(who, 'perfects', 5);
await expect('4 de la app más los de clase no bastan', who, 'tinta_dorada', false);
await perfectDay(9, await due(9));
await expect('tinta dorada: el quinto de la app', who, 'tinta_dorada', true);
check('fechada al ganar el quinto', (await unlocked(who)).get('tinta_dorada').unlocked_at.getTime() === at(9, 13).getTime());

/* ---------- 4. ciclo_inquebrantable ---------- */
who = await student();
for (const day of [5, 6, 7, 8, 9]) await activeDay(who, day);
await star(who, 7);
await expect('5 días con una sola estrella no', who, 'ciclo_inquebrantable', false);
await star(who, 9, 'constancy');
await expect('ciclo: 5 días y 2 estrellas', who, 'ciclo_inquebrantable', true);

who = await student();
for (const day of [5, 6, 7, 8, 10, 11]) await activeDay(who, day);
await star(who, 7);
await star(who, 8, 'constancy');
await expect('el fin de semana no completa los 5', who, 'ciclo_inquebrantable', false);

who = await student();
for (const day of [7, 8, 9, 12, 13]) await activeDay(who, day);
await star(who, 9);
await star(who, 9, 'constancy');
await expect('5 días repartidos en dos semanas no', who, 'ciclo_inquebrantable', false);

/* ---------- 5. llama_perenne ---------- */
who = await student();
await star(who, 7);
await star(who, 14);
await expect('dos semanas no', who, 'llama_perenne', false);
await star(who, 28);
await expect('con una semana en blanco tampoco', who, 'llama_perenne', false);
await star(who, 21);
await expect('llama: tres seguidas', who, 'llama_perenne', true);
check('fechada en la tercera', (await unlocked(who)).get('llama_perenne').unlocked_at.getTime() === at(21).getTime());

/* ---------- 6. mas_alla_del_margen ---------- */
who = await student({ limit: 1 });
ids = await cards(who, 3);
await solve(who, ids.slice(0, 1), 5);
await finish(who, at(5, 12, 2));
await solve(who, ids.slice(1, 2), 5, 13);
await finish(who, at(5, 13, 2));
await expect('dejar la extra a medias no basta', who, 'mas_alla_del_margen', false);
await solve(who, ids.slice(2), 5, 14);
await finish(who, at(5, 14, 2));
await expect('más allá: extra terminada', who, 'mas_alla_del_margen', true);

/* ---------- 7. mente_del_alba ---------- */
const dawn = async (day, hour, minute) => {
    const id = await student();
    await answer(id, (await cards(id, 1))[0], at(day, hour, minute - 1));
    await finish(id, at(day, hour, minute));
    return id;
};
await expect('mente del alba: 10:59 en México', await dawn(5, 10, 59), 'mente_del_alba', true);
await expect('a las 11:00 ya no', await dawn(5, 11, 0), 'mente_del_alba', false);
// 22:00 en México son las 04:00 del día siguiente en UTC
await expect('de noche no, aunque en UTC sea de madrugada', await dawn(5, 22, 0), 'mente_del_alba', false);

/* ---------- 8. fenix_del_abaco ---------- */
who = await student();
ids = await cards(who, 2);
await answer(who, ids[0], at(5), 'incorrect');
await answer(who, ids[1], at(5, 12, 1));
await expect('sin corregir ni cerrar no', who, 'fenix_del_abaco', false);
await answer(who, ids[0], at(5, 12, 15));
await finish(who, at(5, 12, 20));
await expect('fénix: fallada y corregida', who, 'fenix_del_abaco', true);

who = await student();
await solve(who, await cards(who, 2), 5);
await finish(who, at(5, 13));
await expect('sin fallos no hay fénix', who, 'fenix_del_abaco', false);

// repaso fallado cuyo paso cae mañana: la sesión se cierra sin haberlo corregido
await q("update app_settings set relearning_steps = '1d'");
who = await student();
ids = await cards(who, 2);
await solve(who, ids.slice(0, 1), 5);
await finish(who, at(5, 13));
await answer(who, ids[0], at(6), 'incorrect');
await answer(who, ids[1], at(6, 12, 1));
check('la sesión sí se cierra', (await finish(who, at(6, 13))).completed);
await expect('cerrar sin corregir no cuenta', who, 'fenix_del_abaco', false);
await q("update app_settings set relearning_steps = '10m'");

/* ---------- 9. nudo_desatado ---------- */
who = await student();
[ids] = [await cards(who, 1)];
await answer(who, ids[0], at(5), 'incorrect');
await answer(who, ids[0], at(5, 12, 11), 'incorrect');
await answer(who, ids[0], at(5, 12, 22));
await expect('el mismo día no', who, 'nudo_desatado', false);
await answer(who, ids[0], at(6));
await expect('nudo: acierto otro día tras 2 fallos', who, 'nudo_desatado', true);

who = await student();
ids = await cards(who, 1);
await answer(who, ids[0], at(5), 'incorrect');
await answer(who, ids[0], at(5, 12, 11));
await answer(who, ids[0], at(6));
await expect('con un solo fallo no', who, 'nudo_desatado', false);

/* ---------- 10. retorno_al_grimorio ---------- */
const comeback = async (before, back, { complete = true } = {}) => {
    const id = await student();
    const [card] = await cards(id, 1);
    if (before) await activeDay(id, before);
    await answer(id, card, at(back, 23, 30));
    if (complete) await finish(id, at(back, 23, 40));
    return id;
};
await expect('retorno: 7 días completos sin estudiar', await comeback(1, 9), 'retorno_al_grimorio', true);
await expect('con 6 días en blanco no', await comeback(1, 8), 'retorno_al_grimorio', false);
await expect('quien empieza no «vuelve»', await comeback(null, 9), 'retorno_al_grimorio', false);
await expect('sin completar la sesión no', await comeback(1, 20, { complete: false }), 'retorno_al_grimorio', false);

/* ---------- 11. runa_grabada ---------- */
const reviewing = async (interval, dueDay) => {
    const id = await student();
    const [card] = await cards(id, 1);
    await q(`insert into card_progress (student_id, card_id, status, repetitions, interval_days, ease_factor, due_on)
        values ($1, $2, 'review', 3, $3, 2.5, $4)`, [id, card, interval, date(dueDay)]);
    return [id, card];
};
await expect('21 días: runa', (await reviewing(21, 30))[0], 'runa_grabada', true);
await expect('20 días no', (await reviewing(20, 30))[0], 'runa_grabada', false);
let card;
[who, card] = await reviewing(10, 5);
await answer(who, card, at(5));
await expect('al crecer un repaso', who, 'runa_grabada', true);
check('con la sesión que lo logró', (await unlocked(who)).get('runa_grabada').source_session_id !== null);

/* ---------- 12. memoria_ancestral ---------- */
/** Aprendida el 1 de octubre; se vuelve a ver «days» días después. */
const after = async (days, { fail = false } = {}) => {
    const id = await student();
    const [one] = await cards(id, 1);
    await answer(id, one, at(1));
    if (fail) await answer(id, one, at(1 + days, 11), 'incorrect');
    await answer(id, one, at(1 + days, 12, 30));
    return id;
};
await expect('memoria: repaso a los 30 días', await after(30), 'memoria_ancestral', true);
await expect('a los 29 no', await after(29), 'memoria_ancestral', false);
await expect('fallándola primero no', await after(40, { fail: true }), 'memoria_ancestral', false);
const [states] = await q(`select array_agg(a.prior_status::text order by a.answered_at) as list from study_answers a
    join study_sessions s on s.id = a.session_id where s.student_id = (select student_id from student_achievements
    where achievement_key = 'memoria_ancestral' limit 1)`);
check('se guarda el estado previo de la tarjeta', states.list.join() === ',review', String(states.list));
await q("update app_settings set learning_steps = '1m 10m'");
await expect('una que seguía aprendiéndose no es repaso', await after(35), 'memoria_ancestral', false);
await q("update app_settings set learning_steps = '10m'");

/* ---------- 13 a 15: lo que hace el profesor, sin llamar a la evaluación ---------- */
const now = async (who2, key) => (await unlocked(who2)).has(key);
who = await student();
await reward(who, 'perfects', 1, 'adjustment');
await reward(who, 'stars', 1);
check('un ajuste o estrellas de clase no dan la pluma', !await now(who, 'pluma_del_maestro'));
await reward(who, 'perfects', 1);
check('pluma: al instante con el primer Perfect de clase', await now(who, 'pluma_del_maestro'));

await reward(who, 'stars', 8);
await denied('un canje sin estrellas suficientes', asProf('select redeem_prize($1, $2, $3, $4)', [u(), who, 'Lápiz', 50]), '23514');
check('y no desbloquea nada', !await now(who, 'cosecha_de_estrellas'));
const redemption = u();
await asProf('select redeem_prize($1, $2, $3, $4)', [redemption, who, 'Lápiz', 5]);
check('cosecha: al instante con el primer canje', await now(who, 'cosecha_de_estrellas'));
await asProf('delete from prize_redemptions where id = $1', [redemption]);
check('borrar el canje no retira la insignia', await now(who, 'cosecha_de_estrellas'));

const pack = u();
await asProf('insert into class_packs (id, student_id, starts_on, expires_on) values ($1, $2, $3, $4)', [pack, who, date(1), date(30)]);
const stamp = (slot) => asProf('insert into class_stamps (pack_id, slot, attended_on) values ($1, $2, $3)', [pack, slot, date(slot)]);
for (let slot = 1; slot <= 7; slot++) await stamp(slot);
check('7 sellos no', !await now(who, 'octavo_sello'));
await stamp(8);
check('octavo sello: al instante, con la fecha de la última clase', await now(who, 'octavo_sello')
    && (await unlocked(who)).get('octavo_sello').unlocked_at.getTime() === at(8).getTime());

/* ---------- 16. trono ---------- */
const [{ top }] = await q('select max(min_points) as top from ranks');
who = await student();
await reward(who, 'points', top - 1);
check('un punto antes no', !await now(who, 'trono_del_cero_al_infinito'));
await reward(who, 'points', 1);
check('trono: al instante al llegar al umbral más alto', await now(who, 'trono_del_cero_al_infinito'));

who = await student();
await reward(who, 'points', top - 3);
// capturados antes de esa respuesta: el umbral se cruza al acertar
await q('update manual_rewards set created_at = $2 where student_id = $1', [who, at(1)]);
await answer(who, (await cards(who, 1))[0], at(5));
await expect('también con puntos de la app', who, 'trono_del_cero_al_infinito', true);
check('con la sesión que los sumó', (await unlocked(who)).get('trono_del_cero_al_infinito').source_session_id !== null);

await q('update ranks set min_points = 9000 where min_points = $1', [top]);
who = await student();
await reward(who, 'points', top + 100);
check('sigue al rango más alto que haya, sin número fijo', !await now(who, 'trono_del_cero_al_infinito'));
await q('update ranks set min_points = $1 where min_points = 9000', [top]);

/* ---------- 17. alquimista_mixto ---------- */
const mixed = async (days, { outcome = 'correct' } = {}) => {
    const id = await student();
    for (const [i, day] of days.entries()) {
        const [one] = await cards(id, 1);
        await answer(id, one, at(day, 12, i), i === days.length - 1 ? outcome : 'correct');
    }
    return id;
};
await expect('alquimista: 3 mazos en una semana', await mixed([5, 6, 11]), 'alquimista_mixto', true);
await expect('2 mazos no', await mixed([5, 6]), 'alquimista_mixto', false);
await expect('repartidos en dos semanas no', await mixed([10, 11, 12]), 'alquimista_mixto', false);
await expect('el tercero fallado no', await mixed([5, 6, 7], { outcome: 'incorrect' }), 'alquimista_mixto', false);
who = await student();
const shared = await deck();
await solve(who, await cards(who, 3, { deckId: shared }), 5);
await expect('3 tarjetas de un solo mazo no', who, 'alquimista_mixto', false);

/* ---------- complete_session() los devuelve ---------- */
who = await student({ limit: 5 });
ids = await cards(who, 5);
const asStudent = (id) => (sql, params) => as(c, 'authenticated', id, (x) => x(sql, params));
const me = asStudent(who);
for (const id of ids) await me("select * from submit_answer($1, $2, 'correct', 'input', 'n', '2')", [u(), id]);
const [totalsBefore] = await q('select * from student_totals where student_id = $1', [who]);
const [closed] = await me('select * from complete_session()');
const keys = only(closed.new_achievements);
check('el cierre devuelve los nuevos', closed.completed && keys.includes('pentasello') && keys.includes('folio_intacto'), JSON.stringify(closed.new_achievements));
check('listos para mostrar', closed.new_achievements.every((a) => a.title && a.description && a.rarity && a.icon_key));
const [again] = await me('select * from complete_session()');
check('una sola vez', !again.completed && again.new_achievements.length === 0, JSON.stringify(again.new_achievements));
const [totals] = await q('select * from student_totals where student_id = $1', [who]);
check('no dan puntos ni estrellas', totals.points === totalsBefore.points + 0 && totals.stars === totalsBefore.stars, JSON.stringify([totalsBefore, totals]));
check('evaluar otra vez no suma filas', (await evaluate(who)).length === 0 && (await unlocked(who)).size >= 2);

/* ---------- Concurrencia ---------- */
who = await student();
await solve(who, await cards(who, 10), 5, 9);
await finish(who, at(5, 9, 30));
const pool = await Promise.all(Array.from({ length: 12 }, () => connect('postgres', 'achievements')));
const results = await Promise.all(pool.map((x) => x.query('select private.evaluate_achievements($1) as key', [who])));
const granted = results.flatMap((r) => r.rows.map((row) => row.key)).sort();
const rows = [...(await unlocked(who)).keys()].sort();
check('doce a la vez: cada logro se entrega una sola vez', granted.join() === rows.join() && rows.length >= 3, `${granted} | ${rows}`);
await Promise.all(pool.map((x) => x.end()));

/* ---------- Secreto, permisos y RLS ---------- */
const ana = await student();
const beto = await student();
const asAna = asStudent(ana);
const album = await asAna('select * from achievement_album');
const secret = album.filter((r) => r.is_secret);
check('el álbum trae los 32', album.length === 32);
check('el secreto pendiente viene en blanco', secret.length === 1 && ['key', 'title', 'description', 'rarity', 'icon_key', 'unlocked_at']
    .every((column) => secret[0][column] === null), JSON.stringify(secret));
check('y nada de él aparece en ninguna parte', !/alquimista|alembic|3 mazos/i.test(JSON.stringify(album)));
const table = await asAna('select * from achievements');
check('tampoco consultando la tabla a mano', table.length === 31 && !/alquimista|3 mazos/i.test(JSON.stringify(table)));
check('ni por llave', (await asAna("select * from achievements where key = 'alquimista_mixto'")).length === 0);
for (const day of [5, 6, 7]) await answer(ana, (await cards(ana, 1))[0], at(day));
await evaluate(ana);
const revealed = (await asAna('select * from achievement_album where is_secret'))[0];
check('al desbloquearlo se revela', revealed.title === 'Alquimista mixto' && revealed.unlocked_at !== null, JSON.stringify(revealed));
check('y ya sale en la tabla', (await asAna('select * from achievements')).length === 32);
check('para otro alumno sigue oculto', (await asStudent(beto)('select * from achievements')).length === 31);
check('cada quien ve solo los suyos', (await asStudent(beto)('select * from student_achievements')).length === 0
    && (await asAna('select distinct student_id from student_achievements')).every((r) => r.student_id === ana));
check('el profesor ve el catálogo entero y los de todos', (await asProf('select * from achievements')).length === 32
    && (await asProf('select distinct student_id from student_achievements')).length > 10);
for (const [name, sql] of Object.entries({
    'darse un logro': `insert into student_achievements (student_id, achievement_key) values ('${ana}', 'octavo_sello')`,
    'cambiar la fecha': 'update student_achievements set unlocked_at = now()',
    'borrar un logro': 'delete from student_achievements',
    'editar el catálogo': "update achievements set is_secret = false",
    'inventar uno': "insert into achievement_categories values ('yo', 'Yo', 99)",
    'evaluarse': `select private.evaluate_achievements('${ana}')`,
    'ver las pruebas de otro': `select * from private.achievement_evidence('${beto}')`,
})) await denied(`la alumna no puede ${name}`, asAna(sql), '42501');
for (const [name, sql] of Object.entries({
    'darlos': `insert into student_achievements (student_id, achievement_key) values ('${beto}', 'octavo_sello')`,
    'editar el catálogo': "update achievements set title = 'x'",
})) await denied(`el profesor tampoco puede ${name} a mano`, asProf(sql), '42501');
for (const relation of ['achievements', 'achievement_album', 'student_achievements', 'achievement_categories']) {
    await denied(`sin sesión no se lee ${relation}`, as(c, 'anon', null, (x) => x(`select * from ${relation}`)), '42501');
}
const stranger = u();
await q('insert into auth.users (id) values ($1)', [stranger]);
check('una cuenta sin ficha no ve nada', (await asStudent(stranger)('select * from achievement_album')).length === 0
    && (await asStudent(stranger)('select * from achievements')).length === 0);
await q('update students set deactivated_at = now() where id = $1', [beto]);
check('ni una dada de baja', (await asStudent(beto)('select * from achievement_album')).length === 0);
await q("update achievements set is_active = false where key = 'pluma_del_maestro'");
who = await student();
await reward(who, 'perfects', 1);
check('uno retirado del catálogo no se entrega ni se muestra', !await now(who, 'pluma_del_maestro')
    && (await asStudent(who)('select * from achievement_album')).length === 31);
await q("update achievements set is_active = true where key = 'pluma_del_maestro'");
await q('delete from students where id = $1', [ana]);
check('borrar a un alumno se lleva sus logros', (await q('select 1 from student_achievements where student_id = $1', [ana])).length === 0);
await c.end();

/* ---------- Retroactividad: la migración sobre una base que ya se usaba ---------- */
const split = MIGRATIONS.findIndex((file) => file.includes(LOGROS));
await build('retro', MIGRATIONS.slice(0, split));
const old = await connect('postgres', 'retro');
const r = (sql, params) => old.query(sql, params).then((x) => x.rows);
const past = world(r);
await r("update app_settings set learning_steps = '10m'");
const boss = u();
await r('insert into auth.users (id) values ($1)', [boss]);
await r("insert into admins (id, display_name) values ($1, 'P')", [boss]);
const asBoss = (sql, params) => as(old, 'authenticated', boss, (x) => x(sql, params));

const veteran = await past.student({ limit: 5 });
const lot = await past.cards(veteran, 5);
await past.solve(veteran, lot, 1, 9);
await past.finish(veteran, at(1, 9, 30));
// 31 días después, sin prior_status: se reconoce por lo último calificado
await past.solve(veteran, lot, 32, 9);
await past.finish(veteran, at(32, 9, 30));
await asBoss('select grant_reward($1, $2, $3, 1, $4)', [u(), veteran, 'perfects', 'class']);
// puntos que se capturaron por error y se quitaron: no dan el trono
await asBoss("select grant_reward($1, $2, 'points', 9000, 'class')", [u(), veteran]);
await asBoss("select grant_reward($1, $2, 'points', -9000, 'adjustment')", [u(), veteran]);
const rookie = await past.student();
const [{ n: answersBefore }] = await r('select count(*) as n from study_answers');

await migrate('retro', MIGRATIONS.slice(split));
const got = new Map((await r('select * from student_achievements where student_id = $1', [veteran])).map((x) => [x.achievement_key, x]));
check('al migrar se reconoce lo ya ganado', ['folio_intacto', 'memoria_ancestral', 'mente_del_alba', 'pentasello', 'pluma_del_maestro', 'retorno_al_grimorio']
    .every((key) => got.has(key)) && !got.has('trono_del_cero_al_infinito'), [...got.keys()].join());
check('con la fecha en que pasó', got.get('pentasello')?.unlocked_at.getTime() === at(1, 9, 4).getTime());
check('quien no tiene historial, nada', (await r('select 1 from student_achievements where student_id = $1', [rookie])).length === 0);
check('sin tocar el historial', (await r('select count(*) as n from study_answers where prior_status is null'))[0].n === answersBefore);

report('Logros del Grimorio');
await old.end();
