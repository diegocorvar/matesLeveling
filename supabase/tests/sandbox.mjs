/*
 * Herramientas de prueba del panel: dar criaturas, cofres y esencia, poner un rango y limpiar el
 * bestiario. Que solo las use el profesor, que no bajen nada y que no regalen logros ni experiencia.
 */
import { randomUUID as u } from 'node:crypto';
import { MIGRATIONS, as, build, check, clone, connect, denied, migrate, report } from './db.mjs';

const c = await clone('sandbox');
const q = (sql, params) => c.query(sql, params).then((r) => r.rows);
const one = async (sql, params) => (await q(sql, params))[0];
const prof = u();
await q('insert into auth.users (id) values ($1)', [prof]);
await q("insert into admins (id, display_name) values ($1, 'P')", [prof]);
let serial = 0;
async function student() {
    const id = u();
    await q('insert into auth.users (id) values ($1)', [id]);
    await q("insert into students (id, username, display_name) values ($1, $2, 'X')", [id, `al${++serial}`]);
    return id;
}
const asProf = (sql, params) => as(c, 'authenticated', prof, (x) => x(sql, params));
const asStudent = (who) => (sql, params) => as(c, 'authenticated', who, (x) => x(sql, params));

/** Como lo llama la API: por nombre, y lo que no se dice queda por defecto. */
async function call(run, name, args) {
    const keys = Object.keys(args);
    return (await run(`select ${name}(${keys.map((key, i) => `${key} => $${i + 1}`).join()}) as r`, Object.values(args)))[0].r;
}
const grant = (who, args = {}, run = asProf) => call(run, 'admin_grant_pets', { p_student_id: who, ...args });
const rank = (who, id, run = asProf) => call(run, 'admin_set_student_rank', { p_student_id: who, p_rank_id: id });
const reset = (who, run = asProf) => call(run, 'admin_reset_student_bestiary', { p_student_id: who });
const pets = (who) => q('select * from student_pets where student_id = $1 order by species_key', [who]);
const state = (who) => one('select * from student_bestiary_state where student_id = $1', [who]);
const chests = (who) => q('select * from student_chests where student_id = $1', [who]);
const unlocked = async (who) => (await q('select achievement_key as k from student_achievements where student_id = $1 order by 1', [who])).map((row) => row.k);
const points = async (who) => (await one('select points from student_totals where student_id = $1', [who])).points;
const reward = (who, amount, origin) => asProf("select grant_reward($1, $2, 'points', $3, $4)", [u(), who, amount, origin]);

/* ---------- Quién puede ---------- */
const [ana, beto] = [await student(), await student()];
const ranks = await q('select id, min_points from ranks order by min_points');
for (const [name, run] of [
    ['admin_grant_pets', (as_) => grant(ana, {}, as_)],
    ['admin_set_student_rank', (as_) => rank(ana, ranks[7].id, as_)],
    ['admin_reset_student_bestiary', (as_) => reset(ana, as_)],
]) {
    await denied(`la alumna no usa ${name}, ni consigo misma`, run(asStudent(ana)), '42501');
    await denied(`tampoco sobre otro`, run(asStudent(beto)), '42501');
    await denied(`sin sesión no se llama ${name}`, run((sql, params) => as(c, 'anon', null, (x) => x(sql, params))), '42501');
    const [{ secdef, path }] = await q('select prosecdef as secdef, proconfig as path from pg_proc where proname = $1', [name]);
    check(`${name} es SECURITY DEFINER con search_path vacío`, secdef && path.join() === 'search_path=""', path?.join());
}
try {
    await grant(ana, {}, asStudent(ana));
} catch (error) {
    check('y se le explica', error.message === 'Solo el profesor puede usar las herramientas de prueba.', error.message);
}
await denied('la parte privada no se llama desde fuera', asProf('select private.sandbox_student($1)', [ana]), '42501');
check('nada de eso escribió', !(await pets(ana)).length && !await state(ana) && await points(ana) === 0);
for (const [name, run] of [['criaturas', () => grant(u())], ['rango', () => rank(u(), ranks[0].id)], ['limpiar', () => reset(u())]]) {
    await denied(`${name}: un alumno que no existe`, run(), '22023');
}
await denied('etapa 0', grant(ana, { p_stage: 0 }), '22023');
await denied('etapa 4', grant(ana, { p_stage: 4 }), '22023');
await denied('esencia negativa', grant(ana, { p_essence_bonus: -1 }), '22023');
await denied('esencia sin medida', grant(ana, { p_essence_bonus: 10001 }), '22023');
await denied('un rango que no existe', rank(ana, 999), '22023');

/* ---------- Criaturas ---------- */
const XP = [0, 150, 700];
for (const stage of [1, 2, 3]) {
    const who = await student();
    const result = await grant(who, stage === 1 ? {} : { p_stage: stage });
    const rows = await pets(who);
    check(`etapa ${stage}: las 15, con su experiencia`, result.granted === 15 && result.raised === 0 && rows.length === 15
        && rows.every((pet) => pet.stage === stage && pet.xp === XP[stage - 1]), JSON.stringify(result));
    check(`etapa ${stage}: con las fechas que le tocan`, rows.every((pet) => Boolean(pet.evolved_s2_at) === stage > 1 && Boolean(pet.evolved_s3_at) === stage > 2));
    check(`etapa ${stage}: queda equipado el dragón`, result.equipped === 'dragon_infinito' && (await state(who)).equipped_species_key === 'dragon_infinito');
    check(`etapa ${stage}: ni cofres, ni esencia, ni logros`, !(await chests(who)).length && result.essence_balance === 0
        && !(await unlocked(who)).length && !result.new_achievements.length);
    const book = (await asStudent(who)('select get_bestiary() as r'))[0].r;
    check(`etapa ${stage}: el alumno las ve`, book.species.every((pet) => pet.owned && pet.stage === stage));
    const again = await grant(who, { p_stage: stage });
    check(`etapa ${stage}: repetirlo no cambia nada`, again.granted === 0 && again.raised === 0 && JSON.stringify(await pets(who)) === JSON.stringify(rows));
}

const mixed = await student();
const before = new Date('2026-10-01T18:00:00Z');
await q(`insert into student_pets (student_id, species_key, stage, xp, times_obtained, first_obtained_at, evolved_s2_at, evolved_s3_at) values
    ($1, 'zorro_grafito', 1, 200, 3, $2, null, null), ($1, 'buho_papiro', 2, 300, 1, $2, $2, null), ($1, 'golem_angulos', 3, 700, 1, $2, $2, $2)`, [mixed, before]);
await q("insert into student_bestiary_state (student_id, equipped_species_key) values ($1, 'zorro_grafito')", [mixed]);
const pet = async (key) => (await pets(mixed)).find((row) => row.species_key === key);
let result = await grant(mixed, { p_stage: 2 });
check('completa las 12 que faltan y sube solo la de etapa 1', result.granted === 12 && result.raised === 1, JSON.stringify(result));
let fox = await pet('zorro_grafito');
check('la que sube no pierde experiencia, veces ni fecha', fox.stage === 2 && fox.xp === 200 && fox.times_obtained === 3
    && +fox.first_obtained_at === +before && fox.evolved_s2_at && !fox.evolved_s3_at);
check('la que ya estaba en esa etapa queda igual', (await pet('buho_papiro')).xp === 300 && +(await pet('buho_papiro')).evolved_s2_at === +before);
check('no baja a la de etapa 3', (await pet('golem_angulos')).stage === 3 && (await pet('golem_angulos')).xp === 700);
check('no cambia al familiar que ya tenía', result.equipped === 'zorro_grafito');
result = await grant(mixed, { p_stage: 3 });
fox = await pet('zorro_grafito');
check('de la 2 a la 3 conserva la fecha de la 2', result.raised === 14 && fox.stage === 3 && fox.xp === 700
    && +(await pet('buho_papiro')).evolved_s2_at === +before);
result = await grant(mixed, { p_stage: 1 });
check('pedir la 1 no baja ninguna', result.raised === 0 && (await pets(mixed)).every((row) => row.stage === 3));

/* ---------- Cofres y esencia ---------- */
const rich = await student();
await q("insert into student_chests (student_id, chest_type, source, awarded_on) values ($1, 'pergamino', 'extended', private.local_date(now()))", [rich]);
result = await grant(rich, { p_stage: null, p_grant_chests: true });
const given = (await chests(rich)).filter((row) => row.source === 'admin_grant');
check('un cofre de cada tipo, sin abrir, junto al que ya ganó hoy', result.chests === 4 && given.length === 4 && given.every((row) => !row.opened_at && !row.source_session_id)
    && given.map((row) => row.chest_type).sort().join() === 'astral,cuarzo,mitico,pergamino', JSON.stringify(given));
check('sin etapa no da criaturas ni familiar', result.granted === 0 && result.equipped === null && !(await pets(rich)).length);
await grant(rich, { p_stage: null, p_grant_chests: true });
check('otra vez el mismo día da otros 4', (await chests(rich)).length === 9);
const pending = await asStudent(rich)("select source, icon_key from get_pending_celebrations() where kind = 'chest'");
check('el alumno los ve por abrir', pending.filter((row) => row.source === 'admin_grant').length === 8);
const opened = (await asStudent(rich)('select open_chest($1) as r', [given[0].id]))[0].r;
check('y se abren como cualquiera', Boolean(opened.species_key) && (await state(rich)).equipped_species_key === opened.species_key, JSON.stringify(opened));

const saver = await student();
result = await grant(saver, { p_stage: null, p_essence_bonus: 100 });
check('100 de esencia sin criaturas', result.essence_balance === 100 && !(await pets(saver)).length);
result = await grant(saver, { p_stage: 1, p_essence_bonus: 50 });
const ledger = await q('select reason::text, delta, species_key from essence_ledger where student_id = $1 order by delta', [saver]);
check('cada una con su renglón', result.essence_balance === 150 && ledger.map((row) => `${row.reason}:${row.delta}:${row.species_key}`).join() === 'admin_grant:50:null,admin_grant:100:null', JSON.stringify(ledger));
await asStudent(saver)("select * from invest_essence('dragon_infinito', 60)");
check('y se puede invertir', (await state(saver)).essence_balance === 90);
await denied('invertir no puede sumar', q("insert into essence_ledger (student_id, reason, delta) values ($1, 'invest_evolution', 5)", [saver]), '23514');
await denied('ni un regalo restar', q("insert into essence_ledger (student_id, reason, delta) values ($1, 'admin_grant', -5)", [saver]), '23514');
await denied('ni una repetida', q("insert into essence_ledger (student_id, reason, delta) values ($1, 'chest_duplicate', -5)", [saver]), '23514');
await grant(saver, { p_stage: null, p_essence_bonus: 0 });
check('con 0 no hay renglón', (await q('select 1 from essence_ledger where student_id = $1', [saver])).length === 3);

/* ---------- Logros, solo si se piden ---------- */
const judged = await student();
await grant(judged, { p_stage: 3 });
check('sin pedirlo, ninguno', !(await unlocked(judged)).length);
result = await grant(judged, { p_stage: 3, p_evaluate_achievements: true });
const WANTED = ['ascenso_mitico', 'bestiario_en_marcha', 'cronista_del_taller', 'guardian_del_bestiario', 'metamorfosis', 'vinculo_mitico'];
check('al pedirlo, los seis del bestiario completo', (await unlocked(judged)).join() === WANTED.join(), (await unlocked(judged)).join());
check('y los devuelve para mostrarlos', result.new_achievements.map((row) => row.key).sort().join() === WANTED.join() && result.new_achievements.every((row) => row.title));

/* ---------- Rango ---------- */
const climber = await student();
await grant(climber, { p_stage: 1 });
const quiet = async (name) => check(`${name}: ni logros, ni experiencia, ni estrellas, ni Perfects`, !(await unlocked(climber)).length && (await pets(climber)).every((row) => row.xp === 0)
    && !(await q('select 1 from weekly_star_awards where student_id = $1 union all select 1 from perfect_awards where student_id = $1', [climber])).length);
result = await rank(climber, ranks[7].id);
check('sube del primero al último', result.previous.id === ranks[0].id && result.current.id === ranks[7].id && result.delta === ranks[7].min_points
    && result.current.name && await points(climber) === ranks[7].min_points, JSON.stringify(result));
await quiet('subir al rango máximo');
check('el trigger sigue vivo después', (await one("select coalesce(current_setting('mates.sandbox', true), '') as v")).v !== 'on');
const seen = async () => (await asStudent(climber)("select kind from get_pending_celebrations()")).map((row) => row.kind).join();
check('se celebra la subida, no los puntos', await seen() === 'rank_up', await seen());
result = await rank(climber, ranks[2].id);
check('baja', result.delta === ranks[2].min_points - ranks[7].min_points && result.current.id === ranks[2].id && await points(climber) === ranks[2].min_points);
result = await rank(climber, ranks[2].id);
check('al que ya tiene, delta 0 y sin renglón', result.delta === 0 && (await q('select 1 from manual_rewards where student_id = $1', [climber])).length === 2);
result = await rank(climber, ranks[0].id);
check('hasta el primero se queda en 0, nunca menos', await points(climber) === 0 && result.current.points === 0 && result.delta === -ranks[2].min_points);
await quiet('bajar');
const rows = await q('select m.kind, m.origin, n.note from manual_rewards m left join manual_reward_notes n on n.reward_id = m.id where m.student_id = $1', [climber]);
check('todo son ajustes de puntos con su nota', rows.length === 3 && rows.every((row) => row.kind === 'points' && row.origin === 'adjustment' && row.note === 'Prueba de rango'), JSON.stringify(rows));
await reward(climber, 320, 'class');
result = await rank(climber, ranks[1].id);
check('a medio rango, lo deja en el mínimo del elegido', result.previous.points === 320 && result.delta === ranks[1].min_points - 320 && await points(climber) === ranks[1].min_points);
for (let i = 0; i < 3; i++) await reward(climber, 10000, 'adjustment');
result = await rank(climber, ranks[1].id);
check('una diferencia mayor que un renglón se reparte', result.delta === -30000 && await points(climber) === ranks[1].min_points);

const judge = await student();
await grant(judge, { p_stage: 3 });
await reward(judge, 1, 'adjustment');
check('un ajuste normal sigue evaluando logros, como siempre', (await unlocked(judge)).length === 6);

/* ---------- Limpiar ---------- */
const tidy = await student();
await reward(tidy, 40, 'class');
await grant(tidy, { p_stage: 3, p_grant_chests: true, p_essence_bonus: 100, p_evaluate_achievements: true });
await asStudent(tidy)('select open_chest($1)', [(await chests(tidy))[0].id]);
// los seis del bestiario completo y �Primer pacto�, por abrir el cofre
const kept = await unlocked(tidy);
const others = async () => JSON.stringify([await pets(saver), await state(saver), await chests(rich)]);
const untouched = await others();
result = await reset(tidy);
check('dice qué borró', result.pets === 15 && result.chests === 4, JSON.stringify(result));
check('sin criaturas, cofres, esencia ni familiar', !(await pets(tidy)).length && !(await chests(tidy)).length && !await state(tidy)
    && !(await q('select 1 from essence_ledger where student_id = $1', [tidy])).length);
check('sus puntos y logros siguen', await points(tidy) === 40 && kept.length === 7 && (await unlocked(tidy)).join() === kept.join());
check('los demás alumnos no cambian', await others() === untouched);
const empty = (await asStudent(tidy)('select get_bestiary() as r'))[0].r;
check('su Bestiario vuelve a estar vacío', empty.essence === 0 && !empty.chests.length && empty.species.every((row) => !row.owned));
result = await reset(tidy);
check('limpiar otra vez no falla', result.pets === 0 && result.chests === 0);
check('y se puede volver a dar todo', (await grant(tidy, { p_grant_chests: true })).granted === 15);

/* ---------- A la vez ---------- */
const busy = await student();
await Promise.all(Array.from({ length: 6 }, async () => {
    const client = await connect('postgres', 'sandbox');
    await as(client, 'authenticated', prof, (x) => x('select admin_grant_pets($1, 2::smallint, false, 10)', [busy]));
    await client.end();
}));
check('seis a la vez: 15 criaturas y 60 de esencia', (await pets(busy)).length === 15 && (await state(busy)).essence_balance === 60);
check('saldo y movimientos cuadran en todos', !(await q(`select 1 from student_bestiary_state b
    where b.essence_balance <> coalesce((select sum(e.delta) from essence_ledger e where e.student_id = b.student_id), 0)`)).length);

/* ---------- Sobre una base en uso ---------- */
const mine = MIGRATIONS.filter((file) => file.endsWith('_admin_sandbox.sql'));
await build('sandbox_old', MIGRATIONS.filter((file) => file < mine[0]));
const old = await connect('postgres', 'sandbox_old');
const veteran = u();
await old.query('insert into auth.users (id) values ($1)', [veteran]);
await old.query("insert into students (id, username, display_name) values ($1, 'vet', 'X')", [veteran]);
await old.query('insert into student_bestiary_state (student_id, essence_balance) values ($1, 30)', [veteran]);
await old.query("insert into essence_ledger (student_id, reason, delta) values ($1, 'chest_duplicate', 40), ($1, 'invest_evolution', -10)", [veteran]);
await migrate('sandbox_old', mine);
const { rows: [{ n }] } = await old.query('select count(*)::integer as n from essence_ledger');
check('la migración acepta los movimientos que ya había', n === 2);
await old.end();

report('Herramientas de prueba');
await c.end();
