/*
 * Celebraciones: los seis tipos de evento, que nada se pierda ni se repita, que las notas del
 * profesor no salgan y que nadie toque lo de otro. Corre con las demás: «npm test -- celebrations».
 */
import { randomUUID as u } from 'node:crypto';
import { test } from 'node:test';

// «node --test» desde la raíz también encuentra este archivo, pero ahí no hay PostgreSQL
if (process.env.NODE_TEST_CONTEXT) test('celebraciones en la base', { skip: 'necesita PostgreSQL: npm test en supabase/tests' }, () => {});
else await main();

async function main() {
    const { MIGRATIONS, as, build, check, clone, connect, denied, migrate, report } = await import('./db.mjs');
    const c = await clone('celebrations');
    const q = (sql, params) => c.query(sql, params).then((r) => r.rows);

    /** Octubre de 2026, hora de México (UTC−6). El 5 es lunes. */
    const at = (day, hour = 12, minute = 0) => new Date(Date.UTC(2026, 9, day, hour + 6, minute));
    const date = (day) => `2026-10-${String(day).padStart(2, '0')}`;

    /** Alumnos y premios en la base de esa conexión. */
    async function world(client) {
        const run = (sql, params) => client.query(sql, params).then((r) => r.rows);
        const prof = u();
        await run('insert into auth.users (id) values ($1)', [prof]);
        await run("insert into admins (id, display_name) values ($1, 'P')", [prof]);
        await run("update app_settings set learning_steps = '10m'");
        let serial = 0;
        async function student(gender = 'unspecified') {
            const id = u();
            await run('insert into auth.users (id) values ($1)', [id]);
            await run("insert into students (id, username, display_name, gender) values ($1, $2, 'X', $3)", [id, `al${++serial}`, gender]);
            return id;
        }
        async function cards(who, n) {
            const [{ id: deckId }] = await run('insert into decks (name) values ($1) returning id', [`Mazo ${++serial}`]);
            await run('insert into deck_assignments (student_id, deck_id) values ($1, $2)', [who, deckId]);
            const rows = await run(`insert into cards (deck_id, card_type, front, back_mode)
                select $1, 'dynamic', '1+1', 'auto' from generate_series(1, $2) returning id`, [deckId, n]);
            return rows.map((row) => row.id);
        }
        /** Acierta todo a la primera y cierra la sesión de ese día. */
        async function perfectDay(who, ids, day) {
            for (const [i, id] of ids.entries()) {
                await run("select private.record_answer($1, $2, $3, 'correct', 'input', 'n', null, $4)", [who, u(), id, at(day, 12, i)]);
            }
            return (await run('select * from private.finish_session($1, $2)', [who, at(day, 13)]))[0];
        }
        const asProf = (sql, params) => as(client, 'authenticated', prof, (x) => x(sql, params));
        /** Devuelve el id del premio. */
        async function reward(who, kind, amount, { origin = 'class', note = null, on = date(5) } = {}) {
            const id = u();
            await asProf('select grant_reward($1, $2, $3, $4, $5, $6, $7)', [id, who, kind, amount, origin, note, on]);
            return id;
        }
        const star = (who, day, milestone = 'habit') => run('insert into weekly_star_awards (student_id, milestone, awarded_at) values ($1, $2, $3)', [who, milestone, at(day)]);
        return { run, student, cards, perfectDay, asProf, reward, star };
    }
    const { student, cards, perfectDay, asProf, reward, star } = await world(c);

    const asStudent = (who) => (sql, params) => as(c, 'authenticated', who, (x) => x(sql, params));
    const pending = (who) => asStudent(who)('select * from get_pending_celebrations()');
    const refsOf = (events) => events.flatMap((event) => event.refs);
    const seen = async (who, refs) => (await asStudent(who)('select acknowledge_celebrations($1) as n', [refs]))[0].n;
    /** Abre todos sus cofres, como lo haría desde el diálogo. */
    const openChests = async (who) => {
        for (const { refs: [ref] } of (await pending(who)).filter((event) => event.kind === 'chest')) await asStudent(who)('select open_chest($1)', [ref.slice(6)]);
    };
    const kinds = (events) => events.map((event) => [event.kind, event.source].filter(Boolean).join(':')).join();
    /** Todas las filas de las tablas de marcas. */
    const marks = async () => (await q(`select (select count(*) from manual_reward_celebrations) + (select count(*) from perfect_award_celebrations)
        + (select count(*) from weekly_star_celebrations) + (select count(*) from achievement_celebrations) as n`))[0].n;

    /* ---------- Puntos de clase ---------- */
    let who = await student();
    check('un alumno nuevo no tiene nada pendiente', (await pending(who)).length === 0);
    const older = await reward(who, 'points', 5, { on: date(1) });
    const newer = await reward(who, 'points', 10, { on: date(6), note: 'SECRETO del profe' });
    let events = await pending(who);
    check('varios premios de puntos: una sola tarjeta con la suma', kinds(events) === 'points_class:class' && events[0].amount === 15, JSON.stringify(events));
    check('con la fecha y el id de cada uno', events[0].awarded_on.join() === [date(1), date(6)].join()
        && events[0].refs.join() === [`reward:${older}`, `reward:${newer}`].join(), JSON.stringify(events));
    check('la nota del profesor no sale', !JSON.stringify(events).includes('SECRETO') && !Object.keys(events[0]).some((key) => /note|nota/.test(key)));
    await reward(who, 'points', 50, { origin: 'adjustment' });
    await reward(who, 'points', -20, { origin: 'adjustment' });
    await reward(who, 'stars', 4, { origin: 'adjustment' });
    await reward(who, 'perfects', 2, { origin: 'adjustment' });
    events = await pending(who);
    check('un ajuste no se celebra, ni positivo ni negativo', kinds(events) === 'points_class:class' && events[0].amount === 15, JSON.stringify(events));

    /* ---------- Perfects y estrellas, por origen ---------- */
    who = await student();
    await perfectDay(who, await cards(who, 1), 5);
    await reward(who, 'perfects', 1);
    await reward(who, 'perfects', 2, { on: date(6) });
    await star(who, 7);
    await star(who, 9, 'constancy');
    await reward(who, 'stars', 3);
    events = (await pending(who)).filter((event) => !['chest', 'achievement'].includes(event.kind));
    check('Perfects y estrellas separados por origen', kinds(events) === 'perfect:app,perfect:class,star:app,star:class', kinds(events));
    check('y agrupados con su cantidad', events.map((event) => event.amount).join() === '1,3,2,3', JSON.stringify(events));
    check('con el día de cada uno', events[0].awarded_on.join() === date(5) && events[2].awarded_on.join() === [date(7), date(9)].join(), JSON.stringify(events));
    check('un ref por premio', events.map((event) => event.refs.length).join() === '1,2,2,1');

    /* ---------- Subida de rango ---------- */
    const names = {};
    for (const gender of ['female', 'male', 'unspecified']) {
        const id = await student(gender);
        await reward(id, 'points', 2300);
        names[gender] = (await pending(id)).find((event) => event.kind === 'rank_up');
    }
    check('rango con el nombre según el género y su dibujo', names.female.title === 'Sabia Astral' && names.male.title === 'Sabio Astral'
        && names.unspecified.title === 'Sabio Astral' && names.female.theme_key === 'astral', JSON.stringify(names));

    who = await student();
    await reward(who, 'points', 120);
    const [, up] = await pending(who);
    await reward(who, 'points', 140);
    check('al confirmar un rango, el que alcanzó mientras tanto sigue pendiente', await seen(who, up.refs) === 1
        && (await pending(who)).find((event) => event.kind === 'rank_up')?.theme_key === 'weaver', JSON.stringify(await pending(who)));
    await seen(who, refsOf(await pending(who)));
    await reward(who, 'points', -200, { origin: 'adjustment' });
    await reward(who, 'points', 200, { origin: 'adjustment' });
    check('bajar y volver a subir no lo repite', (await pending(who)).length === 0, JSON.stringify(await pending(who)));
    const [top] = await q('select id from ranks order by min_points desc limit 1');
    check('no se puede dar por visto un rango que no se tiene', await seen(who, [`rank:${top.id}`]) === 0
        && (await q('select k.theme_key from students s join ranks k on k.id = s.celebrated_rank_id where s.id = $1', [who]))[0].theme_key === 'weaver');
    who = await student();
    await reward(who, 'points', 100, { origin: 'adjustment' });
    check('un ajuste no se celebra, pero el rango que alcanza sí', kinds(await pending(who)) === 'rank_up');

    /* ---------- Logros ---------- */
    who = await student();
    await q("insert into student_achievements (student_id, achievement_key, unlocked_at) values ($1, 'runa_grabada', $2), ($1, 'mente_del_alba', $3)", [who, at(6), at(5)]);
    events = await pending(who);
    check('logros en el orden en que se ganaron, listos para mostrar', kinds(events) === 'achievement,achievement'
        && events[0].title === 'Mente del alba' && events[0].rarity === 'common' && events[1].icon_key === 'rune' && events.every((event) => event.description), JSON.stringify(events));
    await q("update achievements set is_active = false where key = 'runa_grabada'");
    check('uno retirado del catálogo no se celebra', (await pending(who)).length === 1);
    await q("update achievements set is_active = true where key = 'runa_grabada'");
    await q("update achievements set key = 'mente_del_alba_2' where key = 'mente_del_alba'");
    check('renombrar la llave no lo pierde', (await pending(who)).length === 2 && await seen(who, ['achievement:mente_del_alba_2']) === 1);
    await q("update achievements set key = 'mente_del_alba' where key = 'mente_del_alba_2'");
    check('ni lo repite', (await pending(who)).length === 1);

    /* ---------- Los seis a la vez, y premios que llegan con el modal abierto ---------- */
    who = await student('female');
    await perfectDay(who, await cards(who, 1), 6);
    await star(who, 7);
    await reward(who, 'points', 100);
    await reward(who, 'perfects', 1);
    events = await pending(who);
    check('los seis tipos, en orden', [...new Set(events.map((event) => event.kind))].join() === 'points_class,perfect,star,rank_up,chest,achievement', kinds(events));
    const late = [await reward(who, 'points', 7), await reward(who, 'stars', 1)];
    const before = await marks();
    const chest = events.find((event) => event.kind === 'chest');
    check('el cofre trae su nombre, su dibujo y de dónde salió', chest.title === 'Cofre de Cuarzo' && chest.icon_key === 'cuarzo' && chest.source === 'perfect_upgrade'
        && chest.refs.length === 1 && chest.awarded_on.join() === date(6), JSON.stringify(chest));
    // el del cofre no cuenta: solo abrirlo lo da por visto
    const count = refsOf(events).length - 1;
    check('se marca exactamente lo mostrado', await seen(who, refsOf(events)) === count && await marks() === before + count - 1, `${count}`);
    check('un cofre sin abrir sigue pendiente aunque se cierre el modal', kinds(await pending(who)) === 'points_class:class,star:class,chest:perfect_upgrade');
    await openChests(who);
    events = (await pending(who)).filter((event) => event.kind !== 'achievement');
    await seen(who, refsOf(await pending(who)).filter((ref) => ref.startsWith('achievement:')));
    check('lo que llegó con el modal abierto sigue pendiente', kinds(events) === 'points_class:class,star:class'
        && events[0].amount === 7 && refsOf(events).join() === late.map((id) => `reward:${id}`).join(), JSON.stringify(events));
    check('repetirla no cambia nada', await seen(who, refsOf(events)) === 2 && await seen(who, refsOf(events)) === 0 && (await pending(who)).length === 0);
    check('lo que no se reconoce se ignora', await seen(who, ['reward:x', 'star:ayer:habit', 'rank:', 'otra', '', null]) === 0
        && await seen(who, []) === 0 && await seen(who, null) === 0);

    /* ---------- Dos celulares a la vez ---------- */
    who = await student();
    for (let i = 0; i < 5; i++) await reward(who, 'points', 1);
    const list = refsOf(await pending(who));
    const pool = await Promise.all(Array.from({ length: 8 }, () => connect('postgres', 'celebrations')));
    const counts = await Promise.all(pool.map((x) => as(x, 'authenticated', who, (run) => run('select acknowledge_celebrations($1) as n', [list]))));
    check('ocho a la vez: cada premio se marca una sola vez', counts.reduce((sum, [row]) => sum + row.n, 0) === 5, JSON.stringify(counts));
    await Promise.all(pool.map((x) => x.end()));

    /* ---------- Del estudio al inicio ---------- */
    who = await student('female');
    const ids = await cards(who, 5);
    await reward(who, 'points', 90);
    await q('insert into study_days values ($1, $2), ($1, $3)', [who, date(5), date(6)]);
    const summary = await perfectDay(who, ids, 7);
    check('la sesión anuncia Perfect, estrella y rango', summary.perfect && summary.stars === 1 && summary.rank_up_id !== null, JSON.stringify(summary));
    await q('select private.evaluate_achievements($1)', [who]);
    events = await pending(who);
    check('cerrar la pestaña no los pierde: el inicio los tiene', ['perfect', 'star', 'rank_up', 'achievement'].every((kind) => events.some((event) => event.kind === kind)), kinds(events));
    const won = events.filter((event) => event.kind !== 'points_class');
    await openChests(who);
    await seen(who, refsOf(won));
    await seen(who, refsOf(await pending(who)).filter((ref) => ref.startsWith('achievement:'))); // los de abrir el cofre
    check('vistos en el estudio, el inicio solo trae lo de clase', kinds(await pending(who)) === 'points_class:class', kinds(await pending(who)));
    const next = await perfectDay(who, ids, 8);
    check('y la siguiente sesión no vuelve a anunciar el rango', next.completed && next.rank_up_id === null, JSON.stringify(next));

    /* ---------- Permisos ---------- */
    const ana = await student();
    const beto = await student();
    await reward(beto, 'points', 100, { note: 'nota de Beto' });
    await star(beto, 7);
    await q("insert into student_achievements (student_id, achievement_key) values ($1, 'octavo_sello')", [beto]);
    const his = refsOf(await pending(beto));
    check('nadie ve lo de otro', (await pending(ana)).length === 0);
    check('ni lo da por visto', await seen(ana, his) === 0 && refsOf(await pending(beto)).join() === his.join());
    const TABLES = ['manual_reward_celebrations', 'perfect_award_celebrations', 'weekly_star_celebrations', 'achievement_celebrations'];
    for (const table of TABLES) {
        for (const [name, sql] of Object.entries({ leer: `select * from ${table}`, vaciar: `delete from ${table}`, tocar: `update ${table} set celebrated_at = now()` })) {
            await denied(`la alumna no puede ${name} ${table}`, asStudent(beto)(sql), '42501');
            await denied(`ni el profesor ${name} ${table}`, asProf(sql), '42501');
        }
    }
    for (const [name, sql] of Object.entries({
        'marcar a mano': `insert into manual_reward_celebrations (reward_id) values ('${his[0].slice(7)}')`,
        'cambiar su rango celebrado': 'update students set celebrated_rank_id = null',
        'ver lo de otro por dentro': `select * from private.uncelebrated_awards('${ana}')`,
        'ver el rango de otro por dentro': `select * from private.uncelebrated_rank('${ana}')`,
    })) await denied(`un alumno no puede ${name}`, asStudent(beto)(sql), '42501');
    check('un alumno no lee las notas', (await asStudent(beto)('select * from manual_reward_notes')).length === 0);
    for (const call of ['get_pending_celebrations()', "acknowledge_celebrations('{}')"]) {
        await denied(`sin sesión no se llama ${call}`, as(c, 'anon', null, (x) => x(`select * from ${call}`)), '42501');
    }
    check('el profesor no tiene celebraciones', (await asProf('select * from get_pending_celebrations()')).length === 0);
    await denied('ni las confirma', asProf('select acknowledge_celebrations($1)', [his]), '42501');
    await q('update students set deactivated_at = now() where id = $1', [beto]);
    check('de baja no ve nada', (await pending(beto)).length === 0);
    await denied('ni confirma', seen(beto, his), '42501');
    await q('update students set deactivated_at = null where id = $1', [beto]);
    await seen(beto, his);
    await q('delete from weekly_star_awards where student_id = $1', [beto]);
    check('la marca se va con su premio', (await q('select 1 from weekly_star_celebrations where student_id = $1', [beto])).length === 0);
    await q('delete from students where id = $1', [beto]);
    check('y borrar a un alumno se lleva las suyas', (await q('select 1 from achievement_celebrations where student_id = $1', [beto])).length === 0
        && (await q('select 1 from manual_reward_celebrations where reward_id = $1', [his[0].slice(7)])).length === 0);
    await c.end();

    /* ---------- Retroactividad: la migración sobre una base que ya se usaba ---------- */
    const split = MIGRATIONS.findIndex((file) => file.includes('celebraciones_grimorio'));
    await build('celebrations_retro', MIGRATIONS.slice(0, split));
    const old = await connect('postgres', 'celebrations_retro');
    const past = await world(old);
    const veteran = await past.student('male');
    await past.perfectDay(veteran, await past.cards(veteran, 5), 5);
    await past.star(veteran, 7);
    for (const kind of ['points', 'perfects', 'stars']) await past.reward(veteran, kind, 3);
    await past.reward(veteran, 'points', 950);
    await past.reward(veteran, 'points', 5, { origin: 'adjustment' });
    // celebró un rango alto y una corrección lo bajó: conserva el que ya vio
    const corrected = await past.student();
    await past.reward(corrected, 'points', 300);
    await past.run("update students set celebrated_rank_id = (select id from ranks where theme_key = 'weaver') where id = $1", [corrected]);
    await past.reward(corrected, 'points', -250, { origin: 'adjustment' });
    const rookie = await past.student();
    const snapshot = async () => JSON.stringify([await past.run('select * from manual_rewards order by id'), await past.run('select * from student_totals order by student_id'),
        await past.run('select * from student_achievements order by student_id, achievement_key')]);
    const history = await snapshot();
    await migrate('celebrations_retro', MIGRATIONS.slice(split));
    const now = (id) => as(old, 'authenticated', id, (x) => x('select * from get_pending_celebrations()'));
    for (const id of [veteran, corrected, rookie]) check('al migrar nadie tiene nada pendiente', (await now(id)).length === 0, JSON.stringify(await now(id)));
    const themes = Object.fromEntries((await past.run('select s.id, k.theme_key from students s join ranks k on k.id = s.celebrated_rank_id')).map((row) => [row.id, row.theme_key]));
    check('cada quien queda en su rango', themes[veteran] === 'guardian' && themes[corrected] === 'weaver' && themes[rookie] === 'zero', JSON.stringify(themes));
    check('sin tocar premios, totales ni logros', await snapshot() === history);
    await past.reward(veteran, 'points', 2);
    const [fresh, ...rest] = await now(veteran);
    check('lo nuevo sí se celebra, y solo lo nuevo', fresh?.amount === 2 && !rest.length, JSON.stringify([fresh, rest]));

    report('Celebraciones');
    await old.end();
}
