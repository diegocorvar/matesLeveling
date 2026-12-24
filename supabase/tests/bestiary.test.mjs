/*
 * Bestiario y cofres: qué sesión da cuál, el sorteo y su seguro, la esencia, los puntos que hacen
 * crecer a una criatura, los 15 logros nuevos, que nadie escriba a mano y que la migración no regale
 * nada sobre una base en uso. Corre con las demás: «npm test -- bestiary».
 */
import { randomUUID as u } from 'node:crypto';
import { existsSync } from 'node:fs';
import { test } from 'node:test';

// «node --test» desde la raíz también encuentra este archivo, pero ahí no hay PostgreSQL
if (process.env.NODE_TEST_CONTEXT) test('bestiario en la base', { skip: 'necesita PostgreSQL: npm test en supabase/tests' }, () => {});
else await main();

async function main() {
    const { MIGRATIONS, as, build, check, clone, connect, denied, migrate, report } = await import('./db.mjs');
    const c = await clone('bestiary');
    const q = (sql, params) => c.query(sql, params).then((r) => r.rows);
    const one = async (sql, params) => (await q(sql, params))[0];

    /** Octubre de 2026, hora de México (UTC−6). El 5 es lunes. */
    const at = (day, hour = 12, minute = 0) => new Date(Date.UTC(2026, 9, day, hour + 6, minute));
    const date = (day) => new Date(Date.UTC(2026, 9, day)).toISOString().slice(0, 10);

    async function world(client) {
        const run = (sql, params) => client.query(sql, params).then((r) => r.rows);
        const prof = u();
        await run('insert into auth.users (id) values ($1)', [prof]);
        await run("insert into admins (id, display_name) values ($1, 'P')", [prof]);
        // un solo paso de aprendizaje: un acierto resuelve una tarjeta nueva
        await run("update app_settings set learning_steps = '10m'");
        let serial = 0;
        async function student({ limit = null } = {}) {
            const id = u();
            await run('insert into auth.users (id) values ($1)', [id]);
            await run("insert into students (id, username, display_name, daily_card_limit) values ($1, $2, 'X', $3)", [id, `al${++serial}`, limit]);
            return id;
        }
        async function cards(who, n) {
            const [{ id: deckId }] = await run('insert into decks (name) values ($1) returning id', [`Mazo ${++serial}`]);
            await run('insert into deck_assignments (student_id, deck_id) values ($1, $2)', [who, deckId]);
            return (await run(`insert into cards (deck_id, card_type, front, back_mode, created_at)
                select $1, 'dynamic', '1+1', 'auto', timestamptz '2026-01-01' + $3 * interval '1 hour' + n * interval '1 second'
                from generate_series(1, $2) n returning id`, [deckId, n, serial])).map((row) => row.id);
        }
        const answer = async (who, card, when, outcome = 'correct') => {
            const [row] = await run("select * from private.record_answer($1, $2, $3, $4, 'input', 'n', null, $5)", [who, u(), card, outcome, when]);
            if (!row.accepted) throw new Error(`respuesta no aceptada el ${when.toISOString()}`);
            return row;
        };
        const finish = async (who, when) => (await run('select * from private.finish_session($1, $2)', [who, when]))[0];
        /** Estudia esas tarjetas y cierra; las primeras «misses» las falla una vez. */
        async function session(who, ids, day, { misses = 0, hour = 12 } = {}) {
            for (const [i, id] of ids.entries()) {
                if (i < misses) await answer(who, id, at(day, hour, i), 'incorrect');
                else await answer(who, id, at(day, hour, i));
            }
            for (const [i, id] of ids.slice(0, misses).entries()) await answer(who, id, at(day, hour, 20 + i));
            return finish(who, at(day, hour, 40));
        }
        const asProf = (sql, params) => as(client, 'authenticated', prof, (x) => x(sql, params));
        const reward = (who, kind, amount, origin = 'class') => asProf('select grant_reward($1, $2, $3, $4, $5)', [u(), who, kind, amount, origin]);
        return { run, student, cards, answer, finish, session, asProf, reward };
    }
    const { student, cards, answer, finish, session, asProf, reward } = await world(c);
    const asStudent = (who) => (sql, params) => as(c, 'authenticated', who, (x) => x(sql, params));

    const chests = (who) => q('select * from student_chests where student_id = $1 order by created_at, id', [who]);
    const kinds = async (who) => (await chests(who)).map((row) => `${row.chest_type}:${row.source}`).join();
    const give = async (who, type = 'pergamino') => (await one(`insert into student_chests (student_id, chest_type, source, awarded_on)
        values ($1, $2, 'daily', '2026-10-05') returning id`, [who, type])).id;
    const open = async (who, id) => (await asStudent(who)('select open_chest($1) as r', [id]))[0].r;
    const state = (who) => one('select * from student_bestiary_state where student_id = $1', [who]);
    const pity = (who, epic, mythic) => q(`insert into student_bestiary_state (student_id, pity_epic_counter, pity_mythic_counter) values ($1, $2, $3)
        on conflict (student_id) do update set pity_epic_counter = $2, pity_mythic_counter = $3`, [who, epic, mythic]);
    const bestiary = async (who) => (await asStudent(who)('select get_bestiary() as r'))[0].r;
    const petOf = (who, key) => one('select * from student_pets where student_id = $1 and species_key = $2', [who, key]);
    const evaluate = (who) => q('select private.evaluate_achievements($1)', [who]);
    const has = async (who, key) => {
        await evaluate(who);
        return Boolean(await one('select 1 from student_achievements where student_id = $1 and achievement_key = $2', [who, key]));
    };
    const expect = async (name, who, key, wanted) => check(`${key}: ${name}`, await has(who, key) === wanted);
    /** Le da esas especies, una por día, como si hubieran salido de sus cofres. */
    const species = (await q('select key, rarity from pet_species order by sort_order'));
    async function own(who, keys) {
        for (const [i, key] of keys.entries()) await q('insert into student_pets (student_id, species_key, first_obtained_at) values ($1, $2, $3) on conflict do nothing', [who, key, at(1 + i)]);
        await q('insert into student_bestiary_state (student_id, equipped_species_key) values ($1, $2) on conflict (student_id) do update set equipped_species_key = $2', [who, keys[0]]);
    }
    const ofRarity = (rarity) => species.filter((row) => row.rarity === rarity).map((row) => row.key);

    /* ---------- Catálogos ---------- */
    check('15 especies: 5 comunes, 4 raras, 4 épicas y 2 míticas', ['common', 'rare', 'epic', 'mythic'].map((r) => ofRarity(r).length).join() === '5,4,4,2');
    check('cada una con sus 3 etapas y sus dibujos', (await q('select species_key from pet_species_stages group by 1 having count(*) = 3')).length === 15
        && species.every(({ key }) => [1, 2, 3].every((stage) => existsSync(new URL(`../../assets/pets/${key}_s${stage}.webp`, import.meta.url)))));
    check('los 4 cofres también tienen dibujo', (await q('select key from chest_types')).every(({ key }) => existsSync(new URL(`../../assets/chests/${key}.webp`, import.meta.url))));
    const ODDS = { pergamino: [70, 24, 5, 1], cuarzo: [45, 38, 14, 3], astral: [20, 40, 32, 8], mitico: [0, 30, 50, 20] };
    for (const [type, weights] of Object.entries(ODDS)) {
        // los 100 números que puede sacar el sorteo, uno por uno
        const rolls = await one(`select count(*) filter (where r = 'common') as a, count(*) filter (where r = 'rare') as b,
            count(*) filter (where r = 'epic') as c, count(*) filter (where r = 'mythic') as d
            from generate_series(0, 99) n cross join lateral private.chest_rarity($1, n) r`, [type]);
        check(`probabilidades exactas del cofre ${type}`, Object.values(rolls).join() === weights.join(), JSON.stringify(rolls));
    }
    const settings = await one('select pet_stage2_xp, pet_stage3_xp, pet_pity_epic_threshold, pet_pity_mythic_threshold from app_settings');
    check('ajustes por defecto', Object.values(settings).join() === '150,700,10,35', JSON.stringify(settings));

    /* ---------- Cofre de la diaria: rango y Perfect ---------- */
    const bands = ['pergamino', 'pergamino', 'cuarzo', 'cuarzo', 'astral', 'astral', 'mitico', 'mitico'];
    const next = { pergamino: 'cuarzo', cuarzo: 'astral', astral: 'mitico' };
    const thresholds = (await q('select min_points from ranks order by min_points')).map((row) => row.min_points);
    const byRank = async (label) => {
        for (const [position, points] of thresholds.entries()) {
            const [flawed, perfect] = [await student(), await student()];
            for (const who of [flawed, perfect]) if (points) await reward(who, 'points', points);
            await session(flawed, await cards(flawed, 1), 5, { misses: 1 });
            await session(perfect, await cards(perfect, 1), 5);
            const base = bands[position];
            const better = next[base] ? `${next[base]}:perfect_upgrade` : `${base}:daily`;
            check(`${label}, rango ${position}: ${base}, y con Perfect ${better}`, await kinds(flawed) === `${base}:daily` && await kinds(perfect) === better,
                `${await kinds(flawed)} | ${await kinds(perfect)}`);
        }
    };
    await byRank('diaria');
    // borrar y volver a crear los rangos les cambia el id, pero no la posición
    await c.query('begin');
    await q('delete from ranks');
    await q("insert into ranks (min_points, theme_key) select m, 'zero' from unnest($1::integer[]) m order by m desc", [thresholds]);
    await q("insert into rank_names (rank_id, gender, name) select id, 'male', 'R' || id from ranks");
    const renumbered = await student();
    await q("insert into manual_rewards (id, student_id, kind, amount, origin, awarded_on) values ($1, $2, 'points', 900, 'class', '2026-10-01')", [u(), renumbered]);
    await session(renumbered, await cards(renumbered, 1), 5, { misses: 1 });
    check('la banda sale de la posición del rango, no de su id', await kinds(renumbered) === 'astral:daily', await kinds(renumbered));
    await c.query('rollback');

    let who = await student();
    await c.query('begin');
    await q('update ranks set min_points = 5 where min_points = 0');
    await session(who, await cards(who, 1), 5, { misses: 1 });
    check('con menos puntos que el primer rango, el más sencillo', await kinds(who) === 'pergamino:daily');
    await c.query('rollback');

    who = await student();
    await session(who, await cards(who, 2), 5);
    await finish(who, at(5, 14));
    check('cerrarla dos veces da un solo cofre', (await chests(who)).length === 1);
    const [first] = await chests(who);
    check('con su sesión y su día', first.source_session_id !== null && first.awarded_on === date(5) && first.opened_at === null);
    await denied('la llave tampoco deja otro de esa sesión', q("insert into student_chests (student_id, chest_type, source, source_session_id, awarded_on) values ($1, 'mitico', 'daily', $2, '2026-10-05')", [who, first.source_session_id]), '23505');

    who = await student();
    let ids = await cards(who, 2);
    await answer(who, ids[0], at(5));
    await finish(who, at(5, 12, 5));
    check('a medias no hay cofre', (await chests(who)).length === 0);

    /* ---------- Cofre de «Seguir estudiando» ---------- */
    who = await student({ limit: 1 });
    ids = await cards(who, 41);
    await reward(who, 'points', 3500);
    await session(who, ids.slice(0, 1), 5, { misses: 1 });
    const extended = async (list, day, options) => {
        // el tope deja una sola en la diaria: las demás son de la extendida
        await q("update students set daily_card_limit = 1 where id = $1", [who]);
        await q('delete from card_assignments where student_id = $1', [who]);
        await q("insert into card_assignments (student_id, card_id, access) select $1, c.id, 'excluded' from cards c where c.id = any ($2)", [who, ids.filter((id) => !list.includes(id))]);
        const result = await session(who, list, day, options);
        check('es una sesión extendida cerrada', result.completed && result.kind === 'extended', JSON.stringify(result));
    };
    await extended(ids.slice(1, 11), 5, { misses: 4, hour: 13 });
    check('60 %: sin cofre', await kinds(who) === 'mitico:daily', await kinds(who));
    await extended(ids.slice(11, 21), 5, { misses: 3, hour: 14 });
    check('70 % justo: un pergamino, aunque su rango sea el más alto', await kinds(who) === 'mitico:daily,pergamino:extended', await kinds(who));
    await extended(ids.slice(21, 25), 5, { hour: 15 });
    check('la segunda del día ya no da', (await chests(who)).length === 2);
    await q("insert into study_sessions (id, student_id, kind, started_at, completed_at) values ($1, $2, 'extended', $3, $3)", [u(), who, at(5, 16)]);
    await denied('ni metiendo la fila a mano', q("insert into student_chests (student_id, chest_type, source, awarded_on) values ($1, 'pergamino', 'extended', '2026-10-05')", [who]), '23505');
    // 23:30 del 5 en México ya es el 6 en UTC
    const lone = async (day, hour, minute) => {
        const session_id = u();
        await q("insert into study_sessions (id, student_id, kind, started_at) values ($1, $2, 'extended', $3)", [session_id, night, at(day, hour, minute)]);
        await q("insert into study_answers (id, session_id, card_id, answered_at, answer_mode, outcome, instance_signature) values ($1, $2, $3, $4, 'input', 'correct', '')", [u(), session_id, ids[0], at(day, hour, minute)]);
        await q('update study_sessions set completed_at = started_at where id = $1', [session_id]);
        await q('select private.award_chest($1, false, $2)', [session_id, at(day, hour, minute)]);
    };
    const night = await student();
    await lone(5, 9, 0);
    await lone(5, 23, 30);
    check('de noche sigue siendo el mismo día en México', (await chests(night)).length === 1);
    await lone(6, 0, 10);
    check('pasada la medianoche de México, otro', (await chests(night)).map((row) => row.awarded_on).join() === [date(5), date(6)].join());

    who = await student({ limit: 1 });
    ids = await cards(who, 2);
    await answer(who, ids[0], at(5));
    await answer(who, ids[1], at(5, 12, 5));
    check('seguir sin cerrar la diaria no pierde su cofre', await kinds(who) === 'cuarzo:perfect_upgrade', await kinds(who));

    /* ---------- Lo que devuelve complete_session() ---------- */
    who = await student();
    ids = await cards(who, 1);
    await asStudent(who)("select * from submit_answer($1, $2, 'correct', 'input', 'n', null)", [u(), ids[0]]);
    const closed = (await asStudent(who)('select * from complete_session()'))[0];
    const [won] = await chests(who);
    check('complete_session() trae el cofre', closed.completed && closed.perfect && closed.awarded_chest.id === won.id && closed.awarded_chest.chest_type === 'cuarzo'
        && closed.awarded_chest.name === 'Cofre de Cuarzo' && closed.awarded_chest.upgraded === true, JSON.stringify(closed));
    const again = (await asStudent(who)('select * from complete_session()'))[0];
    check('y sin nada que cerrar, ninguno', !again.completed && again.awarded_chest === null);

    /* ---------- Abrir un cofre ---------- */
    let result = await open(who, won.id);
    check('la primera criatura es nueva, en etapa 1, y queda equipada', !result.is_duplicate && result.essence === 0 && result.is_equipped
        && result.species_name && result.stage_name && (await petOf(who, result.species_key)).stage === 1 && (await state(who)).equipped_species_key === result.species_key, JSON.stringify(result));
    check('con su logro', result.new_achievements.some((a) => a.key === 'primer_pacto' && a.title && a.icon_key), JSON.stringify(result.new_achievements));
    const { new_achievements: _, ...same } = result;
    const { new_achievements: none, ...repeat } = await open(who, won.id);
    check('abrirlo otra vez devuelve lo mismo, sin sortear', JSON.stringify(same) === JSON.stringify(repeat) && none.length === 0
        && (await petOf(who, result.species_key)).times_obtained === 1);
    const foreign = await student();
    await denied('no se abre el de otro', open(foreign, await give(who)), '22023');
    await denied('ni uno que no existe', open(who, u()), '22023');
    await denied('ni null', open(who, null), '22023');

    const race = await give(who, 'mitico');
    const before = await state(who);
    const pool = await Promise.all(Array.from({ length: 8 }, () => connect('postgres', 'bestiary')));
    const results = await Promise.all(pool.map((x) => as(x, 'authenticated', who, (run) => run('select open_chest($1) as r', [race]))));
    check('ocho a la vez: un solo sorteo', new Set(results.map(([{ r }]) => r.species_key)).size === 1
        && (await state(who)).pity_mythic_counter === (results[0][0].r.rarity === 'mythic' ? 0 : before.pity_mythic_counter + 1)
        && Number((await one('select sum(times_obtained) as n from student_pets where student_id = $1', [who])).n) === 2);

    /* ---------- El seguro ---------- */
    who = await student();
    await pity(who, 8, 20);
    result = await open(who, await give(who));
    check('en el noveno todavía no interviene', result.pity === null, JSON.stringify(result));
    for (let i = 0; i < 12; i++) {
        await pity(who, 9, 20);
        result = await open(who, await give(who));
        const now = await state(who);
        check('el décimo sin épica da épica o mejor', ['epic', 'mythic'].includes(result.rarity) && now.pity_epic_counter === 0
            && now.pity_mythic_counter === (result.rarity === 'mythic' ? 0 : 21) && (result.rarity === 'mythic' || result.pity === 'epic'), JSON.stringify(result));
    }
    await pity(who, 3, 33);
    result = await open(who, await give(who));
    check('en el 34 la mítica todavía depende de la suerte', result.pity === null, JSON.stringify(result));
    for (const epic of [3, 9]) {
        await pity(who, epic, 34);
        result = await open(who, await give(who));
        const now = await state(who);
        check('el 35 da mítica, y reinicia los dos', result.rarity === 'mythic' && result.pity === 'mythic' && now.pity_epic_counter === 0 && now.pity_mythic_counter === 0, JSON.stringify(result));
    }
    // de corrido, desde cero: los contadores siempre cuadran con lo que salió
    who = await student();
    let [epicRun, mythicRun, ok] = [0, 0, true];
    for (let i = 0; i < 120; i++) {
        result = await open(who, await give(who));
        epicRun = ['epic', 'mythic'].includes(result.rarity) ? 0 : epicRun + 1;
        mythicRun = result.rarity === 'mythic' ? 0 : mythicRun + 1;
        ok &&= epicRun < 10 && mythicRun < 35 && result.pity_epic_counter === epicRun && result.pity_mythic_counter === mythicRun
            && ofRarity(result.rarity).includes(result.species_key);
    }
    check('120 seguidos: nunca 10 sin épica ni 35 sin mítica', ok);
    const totals = await one(`select b.essence_balance, (select sum(delta) from essence_ledger where student_id = b.student_id) as ledger,
        (select sum(result_essence) from student_chests where student_id = b.student_id) as chests,
        (select sum(times_obtained) from student_pets where student_id = b.student_id) as pets
        from student_bestiary_state b where b.student_id = $1`, [who]);
    check('el saldo es la suma de sus movimientos, y cada cofre dio una criatura', totals.essence_balance === totals.ledger && totals.ledger === totals.chests && totals.pets === 120, JSON.stringify(totals));

    /* ---------- Repetidas ---------- */
    who = await student();
    await own(who, species.map((row) => row.key));
    for (const [rarity, essence] of Object.entries({ common: 10, rare: 20, epic: 40, mythic: 80 })) {
        await c.query('begin');
        await q('update chest_rarity_odds set weight = case when rarity = $1 then 100 else 0 end', [rarity]);
        await q("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: who })]);
        const old = (await state(who)).essence_balance;
        ({ r: result } = await one('select open_chest($1) as r', [await give(who)]));
        const entry = await one('select * from essence_ledger where student_id = $1', [who]);
        check(`repetida ${rarity}: +${essence}`, result.is_duplicate && result.essence === essence && result.essence_balance === old + essence
            && entry.delta === essence && entry.reason === 'chest_duplicate' && entry.species_key === result.species_key
            && (await petOf(who, result.species_key)).times_obtained === 2, JSON.stringify(result));
        check('y no cambia a la equipada', (await state(who)).equipped_species_key === species[0].key);
        await c.query('rollback');
    }
    await c.query('begin');
    await q("update chest_rarity_odds set weight = case when rarity = 'mythic' then 100 else 0 end");
    await q("update pet_species set is_active = false where key = 'dragon_infinito'");
    await q("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: who })]);
    const drawn = new Set();
    for (let i = 0; i < 8; i++) drawn.add((await one('select open_chest($1) as r', [await give(who)])).r.species_key);
    check('una especie retirada no sale', [...drawn].join() === 'quimera_grimorio');
    await c.query('rollback');

    /* ---------- Los puntos nuevos, al familiar equipado ---------- */
    who = await student();
    ids = await cards(who, 4);
    await answer(who, ids[0], at(5));
    await own(who, ['zorro_grafito', 'buho_papiro']);
    const xp = async (key = 'zorro_grafito') => (await petOf(who, key)).xp;
    check('los de antes de tenerlo no cuentan', await xp() === 0);
    await answer(who, ids[1], at(5, 12, 1));
    check('acierto a la primera: +3', await xp() === 3);
    await answer(who, ids[2], at(5, 12, 2), 'incorrect');
    check('un fallo no suma', await xp() === 3);
    await answer(who, ids[2], at(5, 12, 3));
    check('corregida: +1', await xp() === 4);
    await reward(who, 'points', 10);
    check('puntos de clase: también', await xp() === 14);
    await reward(who, 'points', 50, 'adjustment');
    await reward(who, 'points', -20, 'adjustment');
    await reward(who, 'stars', 5);
    await reward(who, 'perfects', 5);
    check('ni ajustes, ni negativos, ni estrellas o Perfects', await xp() === 14);
    await asStudent(who)("select equip_pet('buho_papiro')");
    await reward(who, 'points', 7);
    check('al equipar otro, los siguientes van a ese', await xp() === 14 && await xp('buho_papiro') === 7);
    await q("update student_pets set xp = 695 where student_id = $1 and species_key = 'buho_papiro'", [who]);
    await reward(who, 'points', 300);
    check('se detiene en lo que pide la etapa 3', await xp('buho_papiro') === 700);
    await reward(await student(), 'points', 5);
    check('sin familiar no pasa nada', true);
    await denied('no se equipa una que no se tiene', asStudent(who)("select equip_pet('dragon_infinito')"), '22023');
    await denied('ni una inventada', asStudent(who)("select equip_pet('gato')"), '22023');

    /* ---------- Evolucionar ---------- */
    const evolve = async (key) => (await asStudent(who)('select * from evolve_pet($1)', [key]))[0];
    await q("update student_pets set xp = 149 where student_id = $1 and species_key = 'zorro_grafito'", [who]);
    await denied('con 149 todavía no', evolve('zorro_grafito'), '22023');
    await expect('sin evolucionar', who, 'metamorfosis', false);
    await q("update student_pets set xp = 150 where student_id = $1 and species_key = 'zorro_grafito'", [who]);
    let evolved = await evolve('zorro_grafito');
    let pet = await petOf(who, 'zorro_grafito');
    check('con 150 pasa a la 2, con su nombre y su logro', evolved.stage === 2 && evolved.stage_name === 'Zorro Trazador' && evolved.new_achievements.map((a) => a.key).join() === 'metamorfosis'
        && pet.stage === 2 && pet.xp === 150 && pet.evolved_s2_at && !pet.evolved_s3_at, JSON.stringify(evolved));
    await q("update student_pets set xp = 699 where student_id = $1 and species_key = 'zorro_grafito'", [who]);
    await denied('con 699 no llega a la 3', evolve('zorro_grafito'), '22023');
    await expect('en etapa 2', who, 'ascenso_mitico', false);
    await q("update student_pets set xp = 700 where student_id = $1 and species_key = 'zorro_grafito'", [who]);
    evolved = await evolve('zorro_grafito');
    pet = await petOf(who, 'zorro_grafito');
    check('con 700 pasa a la 3', evolved.stage === 3 && evolved.new_achievements.map((a) => a.key).join() === 'ascenso_mitico' && pet.evolved_s2_at < pet.evolved_s3_at, JSON.stringify(evolved));
    await denied('y de ahí no pasa', evolve('zorro_grafito'), '22023');
    await denied('no se evoluciona una que no se tiene', evolve('dragon_infinito'), '22023');
    await asStudent(who)("select equip_pet('zorro_grafito')");
    await reward(who, 'points', 9);
    check('en la etapa 3 ya no suma', await xp() === 700);

    /* ---------- Invertir esencia ---------- */
    who = await student();
    await own(who, ['tigre_cuarzo', 'fenix_margen']);
    const invest = async (key, amount) => (await asStudent(who)('select * from invest_essence($1, $2)', [key, amount]))[0];
    await denied('sin saldo no', invest('tigre_cuarzo', 10), '22023');
    await q("select private.move_essence($1, 'chest_duplicate', 900, 'tigre_cuarzo')", [who]);
    let spent = await invest('tigre_cuarzo', 10);
    check('pasa de esencia a experiencia, una a una', spent.invested === 10 && spent.xp === 10 && spent.essence_balance === 890, JSON.stringify(spent));
    for (const amount of [0, -5, null]) await denied(`no se invierte ${amount}`, invest('tigre_cuarzo', amount), '22023');
    await denied('ni en una que no se tiene', invest('dragon_infinito', 10), '22023');
    spent = await invest('tigre_cuarzo', 5000);
    check('solo gasta lo que hace falta', spent.invested === 690 && spent.xp === 700 && spent.essence_balance === 200, JSON.stringify(spent));
    await denied('completa, ya no acepta', invest('tigre_cuarzo', 10), '22023');
    await denied('más de lo que se tiene no', invest('fenix_margen', 201), '22023');
    check('un rechazo no mueve nada', (await state(who)).essence_balance === 200 && (await petOf(who, 'fenix_margen')).xp === 0);
    const spends = await Promise.allSettled(pool.map((x) => as(x, 'authenticated', who, (run) => run("select * from invest_essence('fenix_margen', 60)"))));
    const after = await state(who);
    check('ocho a la vez no gastan de más', spends.filter((s) => s.status === 'fulfilled').length === 3 && after.essence_balance === 20 && (await petOf(who, 'fenix_margen')).xp === 180, JSON.stringify(after));
    check('y todo queda anotado', Number((await one('select sum(delta) as n from essence_ledger where student_id = $1', [who])).n) === 20
        && (await q("select 1 from essence_ledger where student_id = $1 and reason = 'invest_evolution'", [who])).length === 5);
    await Promise.all(pool.map((x) => x.end()));
    for (let i = 0; i < 2; i++) await asStudent(who)("select evolve_pet('tigre_cuarzo')");
    await q("select private.move_essence($1, 'chest_duplicate', 100, 'tigre_cuarzo')", [who]);
    await denied('en la etapa 3 no se invierte', invest('tigre_cuarzo', 1), '22023');

    /* ---------- get_bestiary() ---------- */
    who = await student();
    let book = await bestiary(who);
    check('vacío: las 15 sin descubrir, solo con su rareza y su silueta', book.species.length === 15 && book.species.every((s) => !s.owned && s.key && s.rarity
        && s.name === null && s.description === null && s.stages === null && s.xp === null && !s.is_equipped), JSON.stringify(book.species[0]));
    check('sin cofres ni esencia, y con las reglas', book.chests.length === 0 && book.essence === 0 && book.stage2_xp === 150 && book.stage3_xp === 700
        && book.pity_epic_threshold === 10 && book.pity_mythic_threshold === 35 && book.rarities.map((r) => r.duplicate_essence).join() === '10,20,40,80'
        && book.odds.map((o) => `${o.key}${o.min_rank_position}`).join() === 'pergamino0,cuarzo2,astral4,mitico6'
        && book.odds.every((o) => [o.weights.common, o.weights.rare, o.weights.epic, o.weights.mythic].join() === ODDS[o.key].join()), JSON.stringify(book.odds));
    await own(who, ['golem_angulos', 'can_tricefalo']);
    await give(who, 'astral');
    book = await bestiary(who);
    const golem = book.species.find((s) => s.key === 'golem_angulos');
    check('con colección: nombre, historia, etapas y la equipada', golem.owned && golem.name === 'Gólem de Ángulos' && golem.description && golem.stages.length === 3
        && golem.is_equipped && golem.stage === 1 && golem.times_obtained === 1 && book.species.filter((s) => s.is_equipped).length === 1, JSON.stringify(golem));
    check('y el cofre pendiente', book.chests.length === 1 && book.chests[0].name === 'Cofre Astral' && !JSON.stringify(book).includes('Dragón'));

    /* ---------- Los 15 logros. «primer_pacto», «metamorfosis» y «ascenso_mitico» ya salieron arriba. ---------- */
    who = await student();
    await give(who);
    await expect('un cofre sin abrir no basta', who, 'primer_pacto', false);
    for (const [key, goal] of [['bestiario_en_marcha', 5], ['guardian_del_bestiario', 10], ['cronista_del_taller', 13]]) {
        who = await student();
        // sin las míticas, que son las dos últimas
        await own(who, species.slice(0, goal - 1).map((row) => row.key));
        await expect(`con ${goal - 1} no`, who, key, false);
        await own(who, species.slice(0, goal).map((row) => row.key));
        await expect(`con ${goal} sí`, who, key, true);
        const { unlocked_at } = await one('select unlocked_at from student_achievements where student_id = $1 and achievement_key = $2', [who, key]);
        check(`${key}: fechado el día de la número ${goal}`, unlocked_at.getTime() === at(goal).getTime());
    }
    await expect('13 sin ninguna mítica', who, 'vinculo_mitico', false);
    await own(who, [...species.slice(0, 13).map((row) => row.key), 'dragon_infinito']);
    await expect('la primera mítica', who, 'vinculo_mitico', true);

    const days = (id, count) => q("insert into study_days select $1, date '2026-01-01' + 2 * n from generate_series(1, $2) n on conflict do nothing", [id, count]);
    for (const [key, goal] of [['folio_tras_folio', 20], ['centuria_arcana', 80]]) {
        who = await student();
        await days(who, goal - 1);
        await expect(`${goal - 1} días no`, who, key, false);
        await days(who, goal);
        await expect(`${goal} días, aunque no sean seguidos`, who, key, true);
    }

    who = await student();
    ids = await cards(who, 50);
    const progress = (list, status, interval) => q(`insert into card_progress (student_id, card_id, status, repetitions, lapses, interval_days, ease_factor, due_on, due_at)
        select $1, c, $3::srs_status, 1, 0, $4, 2.5, case when $3 = 'review' then date '2027-01-01' else private.local_date('2026-10-09 18:00Z') end,
               case when $3 <> 'review' then timestamptz '2026-10-09 18:00Z' end from unnest($2::uuid[]) c
        on conflict (student_id, card_id) do update set status = excluded.status, interval_days = excluded.interval_days, due_on = excluded.due_on, due_at = excluded.due_at`, [who, list, status, interval]);
    await progress(ids.slice(0, 49), 'review', 44);
    await progress(ids.slice(49), 'relearning', 60);
    await expect('49 en repaso y una reaprendiéndose', who, 'sello_de_bronce', false);
    await progress(ids.slice(0, 14), 'review', 45);
    await expect('14 a 45 días, las demás a 44 y una reaprendiéndose', who, 'archivo_viviente', false);
    await progress(ids.slice(14, 15), 'review', 45);
    await expect('15 a la vez', who, 'archivo_viviente', true);
    await progress(ids.slice(49), 'review', 1);
    await expect('50 en repaso', who, 'sello_de_bronce', true);

    who = await student();
    const pack = async (starts, count) => {
        const id = u();
        await q('insert into class_packs (id, student_id, starts_on, expires_on) values ($1, $2, $3, $4)', [id, who, date(starts), date(starts + 60)]);
        await q("insert into class_stamps (pack_id, slot, attended_on) select $1, n, $2::date + n from generate_series(1, $3) n", [id, date(starts), count]);
        return id;
    };
    await pack(-100, 8);
    const second = await pack(-60, 7);
    await expect('uno completo y otro a 7 de 8', who, 'doble_sello', false);
    await q('insert into class_stamps (pack_id, slot, attended_on) values ($1, 8, $2)', [second, date(-20)]);
    check('doble_sello: el segundo completo, al sellarlo', Boolean(await one("select 1 from student_achievements where student_id = $1 and achievement_key = 'doble_sello'", [who])));

    who = await student();
    const weeks = (id, list) => q("insert into weekly_star_awards (student_id, milestone, awarded_at) select $1, 'habit', timestamptz '2026-01-07 18:00Z' + n * interval '7 days' from unnest($2::integer[]) n on conflict do nothing", [id, list]);
    await weeks(who, [1, 2, 3, 4, 5, 7, 8, 9]);
    await expect('5 semanas, un hueco y 3 más', who, 'seis_lunas', false);
    await weeks(who, [6]);
    await expect('6 seguidas', who, 'seis_lunas', true);
    await reward(who, 'stars', 20);
    await reward(who, 'stars', 5, 'adjustment');
    await expect('29 y una corrección no', who, 'arca_llena', false);
    await reward(who, 'stars', 1);
    check('arca_llena: 30 entre la app y la clase, al otorgarla', Boolean(await one("select 1 from student_achievements where student_id = $1 and achievement_key = 'arca_llena'", [who])));

    who = await student();
    const perfects = async (from, to) => {
        for (let day = from; day <= to; day++) {
            const id = u();
            await q("insert into study_sessions (id, student_id, started_at, completed_at) values ($1, $2, $3, $3)", [id, who, at(day)]);
            await q('insert into perfect_awards (student_id, study_date, session_id) values ($1, $2, $3)', [who, date(day), id]);
        }
    };
    await perfects(1, 9);
    await reward(who, 'perfects', 5);
    await expect('9 de la app y 5 de clase no', who, 'pluma_de_obsidiana', false);
    await perfects(10, 10);
    await expect('10 de la app', who, 'pluma_de_obsidiana', true);

    /* ---------- Permisos ---------- */
    const [ana, beto] = [await student(), await student()];
    for (const id of [ana, beto]) {
        await own(id, ['ajolote_tinta', 'tortuga_abaco']);
        await give(id);
        await q("select private.move_essence($1, 'chest_duplicate', 10, 'ajolote_tinta')", [id]);
    }
    const asAna = asStudent(ana);
    const CATALOG = ['pet_rarities', 'pet_species', 'pet_species_stages', 'chest_types', 'chest_rarity_odds'];
    const OWN = ['student_pets', 'student_bestiary_state', 'student_chests', 'essence_ledger'];
    for (const table of CATALOG) check(`la alumna lee ${table}`, (await asAna(`select * from ${table}`)).length > 0);
    for (const table of OWN) {
        check(`de ${table} solo ve lo suyo`, (await asAna(`select distinct student_id from ${table}`)).map((row) => row.student_id).join() === ana);
        check(`y el profesor, lo de todos`, (await asProf(`select distinct student_id from ${table}`)).length > 1);
    }
    for (const table of [...CATALOG, ...OWN]) {
        for (const [who_, run] of [['la alumna', asAna], ['el profesor', asProf]]) {
            const [column] = (await q("select column_name as n from information_schema.columns where table_name = $1 order by ordinal_position limit 1", [table])).map((row) => row.n);
            await denied(`${who_} no borra ${table}`, run(`delete from ${table}`), '42501');
            await denied(`${who_} no edita ${table}`, run(`update ${table} set ${column} = ${column}`), '42501');
            await denied(`${who_} no agrega a ${table}`, run(`insert into ${table} default values`), '42501');
        }
        await denied(`sin sesión no se lee ${table}`, as(c, 'anon', null, (x) => x(`select * from ${table}`)), '42501');
    }
    for (const [name, sql] of Object.entries({
        'darse un cofre': `select private.award_chest('${u()}', true, now())`,
        'darse esencia': `select private.move_essence('${ana}', 'chest_duplicate', 999, null)`,
        'adivinar el sorteo': "select private.chest_rarity('mitico', 99)",
        'ver las pruebas de otro': `select * from private.bestiary_evidence('${beto}')`,
        'cambiar los umbrales': 'update app_settings set pet_stage2_xp = 1',
    })) {
        if (name === 'cambiar los umbrales') check(`la alumna no puede ${name}`, (await asAna(`${sql} returning 1`)).length === 0);
        else await denied(`la alumna no puede ${name}`, asAna(sql), '42501');
    }
    const [hers] = await chests(beto);
    await denied('ni abrir el de Beto', open(ana, hers.id), '22023');
    for (const call of ['get_bestiary()', `open_chest('${hers.id}')`, "equip_pet('ajolote_tinta')", "invest_essence('ajolote_tinta', 1)", "evolve_pet('ajolote_tinta')"]) {
        await denied(`sin sesión no se llama ${call}`, as(c, 'anon', null, (x) => x(`select * from ${call}`)), '42501');
        if (call !== 'get_bestiary()') await denied(`el profesor no juega: ${call}`, asProf(`select * from ${call}`), '42501');
    }
    check('el profesor no tiene bestiario', (await asProf('select get_bestiary() as r'))[0].r === null);
    await denied('el registro de esencia no lo cambia ni el servidor', as(c, 'service_role', null, (x) => x('delete from essence_ledger')), '42501');
    await q('update students set deactivated_at = now() where id = $1', [beto]);
    await denied('de baja no abre cofres', open(beto, hers.id), '42501');
    check('ni ve su bestiario', await bestiary(beto) === null && (await asStudent(beto)('select * from student_pets')).length === 0);
    await q('delete from students where id = $1', [beto]);
    check('borrar a un alumno se lleva lo suyo', (await q(`select 1 from student_pets where student_id = $1 union all select 1 from student_chests where student_id = $1
        union all select 1 from essence_ledger where student_id = $1 union all select 1 from student_bestiary_state where student_id = $1`, [beto])).length === 0);
    check('nadie se quedó con saldo distinto de sus movimientos', (await q(`select 1 from student_bestiary_state b
        where b.essence_balance <> (select coalesce(sum(l.delta), 0) from essence_ledger l where l.student_id = b.student_id)`)).length === 0);
    await c.end();

    /* ---------- Retroactividad: la migración sobre una base que ya se usaba ---------- */
    const split = MIGRATIONS.findIndex((file) => file.includes('bestiario_cofres'));
    await build('bestiary_retro', MIGRATIONS.slice(0, split));
    const old = await connect('postgres', 'bestiary_retro');
    const past = await world(old);
    const veteran = await past.student();
    const rookie = await past.student();
    await past.session(veteran, await past.cards(veteran, 3), 5);
    await past.run("insert into study_days select $1, date '2026-01-01' + n from generate_series(1, 25) n on conflict do nothing", [veteran]);
    await past.reward(veteran, 'stars', 40);
    await past.reward(veteran, 'points', 2);
    const seen = (await as(old, 'authenticated', veteran, (x) => x('select * from get_pending_celebrations()'))).length;
    const snapshot = async () => JSON.stringify([await past.run('select * from manual_rewards order by id'), await past.run('select * from student_totals order by student_id'),
        await past.run('select * from card_progress order by card_id'), await past.run('select * from weekly_star_awards'), await past.run('select * from perfect_awards')]);
    const history = await snapshot();
    await migrate('bestiary_retro', MIGRATIONS.slice(split));
    const got = (await past.run("select achievement_key as k from student_achievements where student_id = $1 and achievement_key in ('folio_tras_folio', 'arca_llena', 'centuria_arcana') order by 1", [veteran])).map((row) => row.k);
    check('reconoce los logros que ya se habían cumplido', got.join() === 'arca_llena,folio_tras_folio', got.join());
    const waiting = await as(old, 'authenticated', veteran, (x) => x('select * from get_pending_celebrations()'));
    check('sin celebrarlos de golpe, y conserva lo que ya esperaba', waiting.length === seen && !waiting.some((row) => ['arca_llena', 'folio_tras_folio'].includes(row.icon_key)), JSON.stringify(waiting));
    check('sin cofres, criaturas ni esencia por lo anterior', (await past.run('select 1 from student_chests union all select 1 from student_pets union all select 1 from essence_ledger')).length === 0);
    check('sin tocar premios, repaso ni totales', await snapshot() === history);
    await past.session(rookie, await past.cards(rookie, 1), 6);
    check('desde ahí, la siguiente sesión sí da cofre', (await past.run('select chest_type from student_chests')).map((row) => row.chest_type).join() === 'cuarzo');
    await old.end();

    report('Bestiario y cofres');
}
