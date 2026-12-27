/*
 * Grupos y Compañeros: que un grupo no vea a otro, que entre alumnos no se escape ningún dato de más, que los mazos
 * y las clases del grupo lleguen solo a él, y que cambiar de grupo, quitarle un mazo o archivarlo no borre nada.
 */
import { randomUUID as u } from 'node:crypto';
import { test } from 'node:test';

// «node --test» desde la raíz también encuentra este archivo, pero ahí no hay PostgreSQL
if (process.env.NODE_TEST_CONTEXT) test('grupos en la base', { skip: 'necesita PostgreSQL: npm test en supabase/tests' }, () => {});
else await main();

async function main() {
    const { MIGRATIONS, as, build, check, clone, connect, denied, migrate, report } = await import('./db.mjs');
    const { levelFor } = await import('../../assets/js/levels.js');
    const { byName, isGroupCode, normalizeCode, shortName } = await import('../../assets/js/groups.js');
    const c = await clone('groups');
    const q = (sql, params) => c.query(sql, params).then((r) => r.rows);
    const one = async (sql, params) => (await q(sql, params))[0];
    const prof = u();
    await q('insert into auth.users (id) values ($1)', [prof]);
    await q("insert into admins (id, display_name) values ($1, 'P')", [prof]);
    const P = (sql, params) => as(c, 'authenticated', prof, (x) => x(sql, params));
    const as_ = (who) => (sql, params) => as(c, 'authenticated', who, (x) => x(sql, params));
    const anon = (sql, params) => as(c, 'anon', null, (x) => x(sql, params));
    let serial = 0;
    async function student(name, gender = 'unspecified') {
        const id = u();
        await q('insert into auth.users (id) values ($1)', [id]);
        await q('insert into students (id, username, display_name, gender) values ($1, $2, $3, $4)', [id, `al${++serial}`, name, gender]);
        return id;
    }
    const saveGroup = async (code, name, from = null, to = null, id = u(), run = P) => (await run(
        'select * from admin_save_group($1, $2, $3, $4, $5)', [id, code, name, from, to]))[0];
    const archive = (id, on = true, run = P) => run('select * from admin_archive_group($1, $2)', [id, on]);
    const place = (who, group, run = P) => run('select admin_set_student_group($1, $2)', [who, group]);
    const profile = async (who, hidden, short = null, run = P) => (await run('select admin_set_classmate_profile($1, $2, $3) as name', [who, hidden, short]))[0].name;
    const giveDeck = (group, deck, on = true, run = P) => run('select admin_set_group_deck($1, $2, $3)', [group, deck, on]);
    const giveTopic = (group, topic, on = true, enabled = true, run = P) => run('select admin_set_group_topic($1, $2, $3, $4)', [group, topic, on, enabled]);
    const classmates = async (who) => (await as_(who)('select get_classmates() as r'))[0].r;
    const names = async (who) => (await classmates(who)).members.map((m) => m.display_name).join();
    const reward = (who, amount, kind = 'points', origin = 'class') => P('select grant_reward($1, $2, $3, $4, $5)', [u(), who, kind, amount, origin]);

    /* ---------- Grupos ---------- */

    const enero = await saveGroup(' grupo 090127 ', '  Sábados   Enero 2027 ', '2027-01-09', '2027-06-26');
    check('el código queda en mayúsculas y sin espacios', enero.code === 'GRUPO090127' && enero.name === 'Sábados Enero 2027' && !enero.is_archived, JSON.stringify(enero));
    const agosto = await saveGroup('GRUPO150827', 'Domingos Agosto 2027');
    const viejo = await saveGroup('GRUPO050926', 'Septiembre 2026');
    const again = await saveGroup('GRUPO050926', 'Septiembre 2026, tarde', null, null, viejo.id);
    check('repetir con el mismo id edita, no duplica', again.name.endsWith('tarde') && again.updated_at > viejo.updated_at
        && (await q('select 1 from groups')).length === 3);
    await denied('código repetido', saveGroup('grupo090127', 'Otro'), '22023');
    await denied('código de otro al editar', saveGroup('GRUPO090127', 'x', null, null, agosto.id), '22023');
    for (const code of ['', 'AB', 'GRUPO/1', 'NIÑOS', 'G'.repeat(33), null]) await denied(`código «${code}»`, saveGroup(code, 'x'), '22023');
    await denied('sin nombre', saveGroup('GRUPO1', '   '), '22023');
    await denied('termina antes de empezar', saveGroup('GRUPO1', 'x', '2027-02-01', '2027-01-01'), '22023');
    await denied('el CHECK también lo impide', q("insert into groups (code, name) values ('grupo 1', 'x')"), '23514');
    for (const raw of [' grupo 090127 ', 'ab', 'a-b_1', 'niños', 'g'.repeat(33)]) {
        const sql = await one("select upper(regexp_replace($1, '\\s+', '', 'g')) ~ '^[A-Z0-9_-]{3,32}$' as ok", [raw]);
        check(`el panel opina igual de «${raw}»`, sql.ok === isGroupCode(normalizeCode(raw)));
    }

    /* ---------- Compañeros: quién ve a quién ---------- */

    const sofia = await student('Sofía Martínez', 'female');
    const alvaro = await student('Álvaro de la Cruz', 'male');
    const zoe = await student('Zoe');
    const prueba = await student('Cuenta Prueba');
    const baja = await student('Raúl Baja');
    const bruno = await student('Bruno Díaz', 'male');
    const eva = await student('Eva Ríos', 'female');
    const nadie = await student('Ñandú Solo');
    for (const who of [sofia, alvaro, zoe, prueba, baja]) await place(who, enero.id);
    for (const who of [bruno, eva]) await place(who, agosto.id);
    await profile(prueba, true);
    await q('update students set deactivated_at = now() where id = $1', [baja]);
    // el mejor rango es de quien va al final del alfabeto: así se nota si ordenara por él
    await reward(zoe, 3499);
    await reward(sofia, 1044);

    check('solo su grupo, en orden alfabético y sin la cuenta oculta ni la baja', await names(sofia) === 'Álvaro C.,Sofía M.,Zoe', await names(sofia));
    check('el otro grupo, aislado', await names(bruno) === 'Bruno D.,Eva R.', await names(bruno));
    check('la cuenta oculta sí ve al grupo, y se ve a ella', await names(prueba) === 'Álvaro C.,Cuenta P.,Sofía M.,Zoe', await names(prueba));
    const own = (await classmates(sofia)).members;
    check('solo uno es «tú»', own.filter((m) => m.is_self).map((m) => m.display_name).join() === 'Sofía M.');
    check('sin grupo: nada', JSON.stringify(await classmates(nadie)) === JSON.stringify({ group: null, members: [] }), JSON.stringify(await classmates(nadie)));
    check('dado de baja: ni respuesta', (await as_(baja)('select get_classmates() as r'))[0].r === null);
    check('el profesor no es alumno: tampoco', (await P('select get_classmates() as r'))[0].r === null);
    await denied('sin sesión', anon('select get_classmates()'), '42501');
    const { group } = await classmates(sofia);
    check('el grupo, con lo justo', Object.keys(group).sort().join() === 'code,is_archived,name' && group.code === 'GRUPO090127'
        && group.name === 'Sábados Enero 2027' && group.is_archived === false, JSON.stringify(group));
    const listed = await q('select display_name, username from students where deactivated_at is null');
    const inSql = (await q('select display_name from students where deactivated_at is null order by display_name collate "es-x-icu", username')).map((r) => r.display_name).join();
    check('el panel ordena igual', listed.sort(byName).map((r) => r.display_name).join() === inSql, inSql);

    /* ---------- Lo que sale de cada compañero, y nada más ---------- */

    await q("insert into student_bestiary_state (student_id) values ($1)", [zoe]);
    await P('select admin_grant_pets(p_student_id => $1, p_stage => 2::smallint)', [zoe]);
    await q("update student_bestiary_state set equipped_species_key = 'zorro_grafito', essence_balance = 77 where student_id = $1", [zoe]);
    await reward(zoe, 7, 'stars');
    await reward(zoe, 5, 'perfects');
    const book = await classmates(sofia);
    const MEMBER = 'avatar_path,display_name,equipped_pet,is_self,level,rank_name,theme_key';
    check('campos de cada uno, exactos', book.members.every((m) => Object.keys(m).sort().join() === MEMBER), Object.keys(book.members[0]).join());
    const pet = book.members.at(-1).equipped_pet;
    check('campos del familiar, exactos', Object.keys(pet).sort().join() === 'description,rarity,species_key,species_name,stage,stage_name', JSON.stringify(pet));
    const fox = await one("select s.name, s.rarity, s.description, g.name as stage_name from pet_species s join pet_species_stages g on g.species_key = s.key and g.stage = 2 where s.key = 'zorro_grafito'");
    check('y son los de verdad', pet.species_name === fox.name && pet.stage === 2 && pet.stage_name === fox.stage_name && pet.rarity === fox.rarity && pet.description === fox.description);
    check('sin familiar, null', book.members[0].equipped_pet === null);
    const text = JSON.stringify(book);
    check('ningún id, sin fotos de por medio', !/[0-9a-f]{8}-[0-9a-f]{4}/.test(text));
    check('ningún dato de más', !/point|star|perfect|streak|racha|email|correo|username|al\d|essence|stardust|chest|"xp"/i.test(text.replaceAll(pet.description, '')), text);
    check('ni un apellido completo', !/Martínez|Cruz|Prueba|Baja/.test(text));
    const zoeOwn = book.members.at(-1);
    check('rango y nivel', zoeOwn.rank_name === 'Sabio Astral' && zoeOwn.theme_key === 'astral' && zoeOwn.level === 99, JSON.stringify(zoeOwn));
    check('el rango en su género', book.members[1].rank_name === 'Guardiana de la Ecuación' && book.members[1].level === levelFor(1044, 3500).level, JSON.stringify(book.members[1]));

    /* ---------- Fotos: la vigente de quien sale en la lista, y ninguna otra ---------- */

    const upload = async (who) => {
        const path = `${who}/${u()}.webp`;
        await as_(who)("insert into storage.objects (bucket_id, name) values ('avatars', $1)", [path]);
        return path;
    };
    const wear = async (who) => {
        const path = await upload(who);
        await as_(who)('select update_my_profile((select display_name from students), $1)', [path]);
        return path;
    };
    const readable = async (who) => (await as_(who)("select name from storage.objects where bucket_id = 'avatars'")).map((r) => r.name).sort().join();
    const list = (...paths) => paths.sort().join();
    const oldZoe = await upload(zoe);
    const [fSofia, fZoe, fPrueba, fBruno, fNadie] = [await wear(sofia), await wear(zoe), await wear(prueba), await wear(bruno), await wear(nadie)];
    // subió su foto antes de que lo dieran de baja
    const fBaja = `${baja}/${u()}.webp`;
    await q("insert into storage.objects (bucket_id, name) values ('avatars', $1)", [fBaja]);
    await q('update students set avatar_path = $1 where id = $2', [fBaja, baja]);

    const pathsOf = async (who) => (await classmates(who)).members.map((m) => m.avatar_path);
    check('cada quien con su foto; sin ella, null', JSON.stringify(await pathsOf(sofia)) === JSON.stringify([null, fSofia, fZoe]), JSON.stringify(await pathsOf(sofia)));
    check('con fotos, los mismos campos', (await classmates(sofia)).members.every((m) => Object.keys(m).sort().join() === MEMBER));
    const withPhotos = JSON.stringify(await classmates(sofia));
    check('la foto es el único lugar con un id, y solo de quien sale en la lista', withPhotos.match(/[0-9a-f]{8}-[0-9a-f-]{27}/g).length === 4
        && [prueba, baja, bruno, nadie].every((id) => !withPhotos.includes(id)));
    check('lee la suya y las vigentes de su grupo: ni la oculta, ni la de la baja, ni la de otro grupo, ni un archivo suelto', await readable(sofia) === list(fSofia, fZoe), await readable(sofia));
    check('quien no tiene foto también ve las demás', await readable(alvaro) === list(fSofia, fZoe));
    check('en su carpeta sigue viendo todo lo suyo', await readable(zoe) === list(fSofia, fZoe, oldZoe));
    check('la cuenta oculta ve a su grupo y a sí misma', await readable(prueba) === list(fSofia, fZoe, fPrueba) && (await pathsOf(prueba))[1] === fPrueba);
    check('el otro grupo, solo la suya', await readable(bruno) === fBruno);
    check('sin grupo, solo la suya: dos personas sin grupo no son compañeras', await readable(nadie) === fNadie);
    check('de baja: ninguna, ni la propia', await readable(baja) === '');
    check('el profesor, todas', (await P("select 1 from storage.objects")).length === 7);
    check('sin sesión: ninguna', (await anon('select 1 from storage.objects')).length === 0);
    check('ver la foto no deja borrarla', (await as_(sofia)('delete from storage.objects where name = $1 returning name', [fZoe])).length === 0);
    check('ni cambiarla', (await as_(sofia)("update storage.objects set name = $1 where name = $2 returning name", [`${sofia}/${u()}.webp`, fZoe]).catch(() => [])).length === 0);
    await denied('ni usarla como propia', as_(sofia)("select update_my_profile('Sofía Martínez', $1)", [fZoe]), '22023');
    await denied('la regla de quién ve a quién no se llama desde fuera', as_(sofia)('select private.visible_classmates()'), '42501');
    await denied('sin sesión, tampoco la de las fotos', anon('select private.classmate_avatars()'), '42501');
    check('el bucket sigue privado', (await one("select public from storage.buckets where id = 'avatars'")).public === false);

    await profile(zoe, true);
    check('al ocultarse, su foto deja de verse en el momento', await readable(sofia) === fSofia && await readable(zoe) === list(fSofia, fZoe, oldZoe));
    await profile(zoe, false);
    await place(zoe, agosto.id);
    check('al cambiar de grupo, la ven los nuevos y ya no los de antes', await readable(sofia) === fSofia && await readable(bruno) === list(fBruno, fZoe));
    await place(zoe, enero.id);
    const newZoe = await wear(zoe);
    check('al cambiar de foto, los demás solo leen la nueva', await readable(sofia) === list(fSofia, newZoe));
    await archive(enero.id);
    check('archivado, se siguen viendo entre ellos', await readable(sofia) === list(fSofia, newZoe));
    await archive(enero.id, false);
    await P('update students set avatar_path = null where id = $1', [zoe]);
    check('si el profesor quita una foto, deja de verse', await readable(sofia) === fSofia && (await pathsOf(sofia)).at(-1) === null);

    // «Quitar foto» del panel: su carpeta entera y la referencia, con los permisos que el profesor ya tenía
    const worn = await wear(zoe);
    const gone = await P("delete from storage.objects where bucket_id = 'avatars' and split_part(name, '/', 1) = $1 returning name", [zoe]);
    check('el profesor borra todo lo de su carpeta, también lo viejo', gone.length === 4 && gone.some((r) => r.name === oldZoe), `${gone.length}`);
    await P('update students set avatar_path = null where id = $1', [zoe]);
    check('ni ella ni su grupo la siguen viendo', await readable(zoe) === fSofia && (await pathsOf(zoe)).at(-1) === null && await readable(sofia) === fSofia);
    await denied('su página, si la tenía abierta, no puede volver a guardar la que ya no está', as_(zoe)("select update_my_profile('Zoe', $1)", [worn]), '22023');
    await as_(zoe)("select update_my_profile((select display_name from students), null)");
    check('y sí guarda sin foto', (await one('select avatar_path from students where id = $1', [zoe])).avatar_path === null);

    /* ---------- Entre alumnos, RLS sigue cerrada ---------- */

    const S = as_(sofia);
    for (const table of ['students', 'student_totals', 'student_ranks', 'student_pets', 'student_bestiary_state', 'student_chests', 'essence_ledger', 'stardust_ledger', 'study_sessions', 'card_progress', 'student_achievements']) {
        const column = table === 'students' ? 'id' : 'student_id';
        check(`no lee ${table} de otros`, (await S(`select ${column} as who from ${table}`)).every((row) => row.who === sofia));
    }
    for (const table of ['groups', 'group_decks', 'group_lesson_topics']) {
        check(`${table}: el alumno no lee nada`, (await S(`select * from ${table}`)).length === 0);
        await denied(`${table}: sin sesión`, anon(`select * from ${table}`), '42501');
        await denied(`${table}: ni el profesor escribe directo`, P(`delete from ${table}`), '42501');
        await denied(`${table}: el alumno, menos`, S(`delete from ${table}`), '42501');
    }
    await denied('cambiarse de grupo a mano', S('update students set group_id = $1', [agosto.id]), '42501');
    await denied('esconderse a mano', S('update students set hide_from_classmates = true'), '42501');
    await denied('ponerse un nombre corto', S("update students set display_name_short = 'Jefa'"), '42501');
    for (const [who, run, name] of [[sofia, S, 'alumno'], [null, anon, 'sin sesión']]) {
        for (const [what, call] of [
            ['crear grupo', () => saveGroup('GRUPOX', 'x', null, null, u(), run)], ['archivar', () => archive(enero.id, true, run)],
            ['mover alumno', () => place(sofia, agosto.id, run)], ['ocultar', () => profile(sofia, true, null, run)],
            ['mazo al grupo', () => giveDeck(enero.id, u(), true, run)], ['tema al grupo', () => giveTopic(enero.id, u(), true, true, run)],
        ]) await denied(`${name}: ${what}`, call(), '42501');
    }
    for (const helper of [`private.short_name('x')`, 'private.level_for(1, 2)', 'private.require_admin()', `private.effective_cards('${alvaro}')`]) {
        await denied(`${helper} no se llama desde fuera`, S(`select ${helper}`), '42501');
    }

    /* ---------- Nombre corto ---------- */

    for (const name of ['Sofía Martínez', 'Zoe', 'Ana María López', 'María de la Cruz', 'íñigo ávila', 'Leo 7', 'Leo 🦊', '  Ana   Ruiz ', 'Ñandú ñ', 'A B', '🦊 zorro']) {
        const { r } = await one('select private.short_name($1) as r', [name]);
        check(`nombre corto de «${name}»`, r === shortName(name), `${r} en SQL, ${shortName(name)} en el panel`);
    }
    check('el profesor puede poner otro', await profile(alvaro, false, '  Alvarito  C. ') === 'Alvarito C.' && (await names(sofia)).startsWith('Alvarito C.'));
    check('vacío vuelve al automático', await profile(alvaro, false, '  ') === 'Álvaro C.');
    await denied('nombre corto larguísimo', profile(alvaro, false, 'x'.repeat(25)), '22023');
    await denied('de un alumno que no existe', profile(u(), true), '22023');
    await S("select update_my_profile('Sofi Reyes', null)");
    check('si cambia su nombre, cambia el corto', (await names(alvaro)).includes('Sofi R.'));

    /* ---------- El nivel, igual que en levels.js ---------- */

    const top = Number((await one('select max(min_points) as m from ranks')).m);
    for (const points of [0, 4, 33, 108, 1044, 3449, 3499, 3500, 5000]) {
        const { n } = await one('select private.level_for($1, $2) as n', [points, top]);
        check(`nivel con ${points}`, n === levelFor(points, top).level, `${n} en SQL, ${levelFor(points, top).level} en levels.js`);
    }
    for (const max of [1, 99, 100, 101, 150, 333, 2300, 3500, 12345, 100000]) {
        const step = Math.max(1, Math.floor(max / 1500));
        const rows = await q('select p::int as p, private.level_for(p, $1) as n from generate_series(-3, $2::bigint, $3::bigint) p', [max, max + 5, step]);
        const wrong = rows.filter((row) => row.n !== levelFor(row.p, max).level);
        check(`todos los niveles hasta ${max}`, rows.length > 5 && !wrong.length, JSON.stringify(wrong.slice(0, 3)));
        // y en los umbrales exactos, que es donde podría separarse un redondeo
        const edges = [];
        for (let n = 2; n <= 100; n++) edges.push(...[-1, 0].map((d) => Math.max(n - 1, Math.round(Math.max(99, max) * ((n - 1) / 99) ** 1.45)) + d));
        const at = await q('select p, private.level_for(p, $1) as n from unnest($2::bigint[]) p', [max, edges]);
        check(`justo en cada umbral de ${max}`, at.every((row) => row.n === levelFor(Number(row.p), max).level));
    }
    check('sin rangos con qué medir, null', (await one('select private.level_for(10, null) as a, private.level_for(10, 0) as b')).a === null && levelFor(10, 0) === null);

    /* ---------- Clases por grupo ---------- */

    const topic = async (title, audience, enabled = true) => (await P(
        'insert into lesson_topics (title, audience, is_enabled) values ($1, coalesce($2, \'groups\'), $3) returning id', [title, audience, enabled]))[0].id;
    const video = (id, title, enabled = true) => P("insert into lesson_videos (topic_id, title, youtube_video_id, is_enabled) values ($1, $2, 'dQw4w9WgXcQ', $3)", [id, title, enabled]);
    check('un tema nuevo nace para grupos', (await P("insert into lesson_topics (title) values ('Nuevo') returning audience"))[0].audience === 'groups');
    await denied('otro público no existe', P("insert into lesson_topics (title, audience) values ('x', 'nadie')"), '23514');
    const [todos, fracciones, listo, apagado] = [await topic('Para todos', 'all'), await topic('Fracciones', 'groups'), await topic('Listo, sin abrir', 'groups'), await topic('Apagado', 'groups', false)];
    await video(todos, 'V todos');
    await video(todos, 'V todos apagado', false);
    await video(fracciones, 'V fracciones');
    await video(fracciones, 'V fracciones apagado', false);
    await video(listo, 'V listo');
    await video(apagado, 'V apagado');
    await giveTopic(enero.id, fracciones);
    await giveTopic(enero.id, listo, true, false);
    await giveTopic(enero.id, apagado);
    const seen = async (who) => `${(await as_(who)('select title from lesson_topics order by title')).map((r) => r.title).join()} | ${(await as_(who)('select title from lesson_videos order by title')).map((r) => r.title).join()}`;
    check('el grupo ve lo de todos y lo suyo', await seen(sofia) === 'Fracciones,Para todos | V fracciones,V todos', await seen(sofia));
    check('el otro grupo, solo lo de todos', await seen(bruno) === 'Para todos | V todos', await seen(bruno));
    check('sin grupo, igual', await seen(nadie) === 'Para todos | V todos', await seen(nadie));
    check('de baja, nada', await seen(baja) === ' | ');
    check('ni pidiéndolo por su id', (await as_(bruno)('select 1 from lesson_videos where topic_id = $1', [fracciones])).length === 0);
    await giveTopic(agosto.id, fracciones);
    await giveTopic(enero.id, fracciones, true, false);
    check('visible en un grupo y oculto en otro', await seen(bruno) === 'Fracciones,Para todos | V fracciones,V todos' && await seen(sofia) === 'Para todos | V todos');
    await giveTopic(enero.id, fracciones, true, true);
    await P("update lesson_topics set audience = 'all' where id = $1", [listo]);
    check('pasarlo a todos lo abre, aunque un grupo lo tuviera oculto', (await seen(sofia)).includes('Listo') && (await seen(nadie)).includes('Listo'));
    await P("update lesson_topics set audience = 'groups' where id = $1", [listo]);
    check('y al volver se conserva lo de cada grupo', !(await seen(sofia)).includes('Listo') && !(await seen(nadie)).includes('Listo'));
    await giveTopic(agosto.id, fracciones, false);
    check('quitarlo del grupo lo quita', await seen(bruno) === 'Para todos | V todos');
    await denied('tema que no existe', giveTopic(enero.id, u()), '22023');

    /* ---------- Mazos por grupo ---------- */

    const deck = async (name, parent = null) => (await q('insert into decks (name, parent_id) values ($1, $2) returning id', [name, parent]))[0].id;
    const card = async (id) => (await q("insert into cards (deck_id, card_type, front, back_mode) values ($1, 'dynamic', '1+1', 'auto') returning id", [id]))[0].id;
    const [base, refuerzo, otro] = [await deck('Fracciones'), await deck('Refuerzo'), await deck('Otro')];
    const hijo = await deck('Mixtas', base);
    const [c1, c2, c3, c4] = [await card(base), await card(hijo), await card(refuerzo), await card(otro)];
    const LABEL = { [c1]: 'base', [c2]: 'hijo', [c3]: 'refuerzo', [c4]: 'otro' };
    const cards = async (who) => (await as_(who)('select id from cards')).map((r) => LABEL[r.id]).sort().join();
    const queue = async (who) => (await as_(who)('select card_id from get_study_queue()')).map((r) => LABEL[r.card_id]).sort().join();
    const both = async (who) => { const [a, b] = [await cards(who), await queue(who)]; return a === b ? a : `${a} ≠ ${b}`; };
    await giveDeck(enero.id, base);
    await giveDeck(enero.id, base);
    await giveDeck(agosto.id, otro);
    check('el mazo del grupo llega con sus sub-mazos', await both(sofia) === 'base,hijo' && await both(alvaro) === 'base,hijo', await both(sofia));
    check('y solo a ese grupo', await both(bruno) === 'otro' && await both(nadie) === '');
    check('una tarjeta agregada después también', await (async () => { const id = await card(hijo); LABEL[id] = 'nueva'; const ok = await both(sofia) === 'base,hijo,nueva'; await q('delete from cards where id = $1', [id]); return ok; })());
    await q('insert into deck_assignments (student_id, deck_id) values ($1, $2)', [sofia, refuerzo]);
    check('unión con lo suyo', await both(sofia) === 'base,hijo,refuerzo' && await both(alvaro) === 'base,hijo');
    await q('insert into deck_assignments (student_id, deck_id) values ($1, $2)', [alvaro, base]);
    check('por los dos lados no se repite', await both(alvaro) === 'base,hijo');
    await q("insert into card_assignments (student_id, card_id, access) values ($1, $2, 'excluded')", [zoe, c1]);
    check('excluirle una tarjeta le gana al grupo', await both(zoe) === 'hijo', await both(zoe));
    await q("insert into deck_assignments (student_id, deck_id, access) values ($1, $2, 'excluded')", [prueba, base]);
    check('excluirle el mazo, también con sus sub-mazos', await both(prueba) === '', await both(prueba));
    await q("insert into card_assignments (student_id, card_id) values ($1, $2)", [prueba, c2]);
    check('y darle una sola tarjeta de ahí', await both(prueba) === 'hijo');
    check('el mazo se nombra con su ruta', (await S('select path from deck_paths order by path')).map((r) => r.path).join() === 'Fracciones,Fracciones::Mixtas,Refuerzo');
    await denied('mazo que no existe', giveDeck(enero.id, u()), '22023');
    await denied('grupo que no existe', giveDeck(u(), base), '22023');

    /* ---------- Nada se borra ---------- */

    const answer = (who, id) => as_(who)("select * from submit_answer(p_answer_id => $1, p_card_id => $2, p_outcome => 'correct', p_answer_mode => 'input', p_instance_signature => 'n', p_response => '2')", [u(), id]);
    check('estudia lo del grupo y lo suyo', (await answer(sofia, c1))[0].points === 3 && (await answer(sofia, c2))[0].points === 3 && (await answer(sofia, c3))[0].accepted);
    await reward(sofia, 12, 'stars');
    await P('select admin_grant_pets(p_student_id => $1, p_stage => 1::smallint, p_grant_chests => true, p_essence_bonus => 40)', [sofia]);
    await P('select admin_grant_stardust($1, 250)', [sofia]);
    const TABLES = ['card_progress', 'study_sessions', 'study_days', 'weekly_star_awards', 'perfect_awards', 'manual_rewards', 'student_achievements', 'student_pets',
        'student_bestiary_state', 'student_chests', 'essence_ledger', 'stardust_ledger', 'star_redemptions', 'deck_assignments', 'card_assignments', 'student_totals', 'student_ranks', 'star_cards'];
    const everything = async (who) => {
        const all = {};
        for (const table of TABLES) all[table] = await q(`select to_jsonb(t) as r from ${table} t where student_id = $1 order by to_jsonb(t)::text`, [who]);
        all.answers = await q('select a.* from study_answers a join study_sessions s on s.id = a.session_id where s.student_id = $1 order by a.id', [who]);
        return JSON.stringify(all);
    };
    const before = await everything(sofia);
    const empty = ['card_progress', 'study_sessions', 'study_days', 'manual_rewards', 'student_pets', 'student_chests', 'essence_ledger', 'stardust_ledger', 'answers']
        .filter((key) => !JSON.parse(before)[key].length);
    check('había historial que cuidar', !empty.length, `vacías: ${empty}`);
    const same = async (name) => check(name, await everything(sofia) === before);

    await giveDeck(enero.id, base, false);
    check('quitar el mazo del grupo deja solo lo suyo', await cards(sofia) === 'refuerzo' && await cards(alvaro) === 'base,hijo');
    await same('y no borra su repaso');
    await giveDeck(enero.id, base);

    // con sus repasos vencidos se ve qué pausa el archivado
    await q("update card_progress set status = 'review', step = 0, interval_days = 3, due_at = null, due_on = current_date - 2 where student_id = $1", [sofia]);
    const overdue = await everything(sofia);
    check('con repasos vencidos, le tocan los tres', await queue(sofia) === 'base,hijo,refuerzo', await queue(sofia));
    const [closed] = await archive(enero.id);
    check('archivar pausa lo del grupo, no lo suyo', closed.is_archived && await both(sofia) === 'refuerzo', await both(sofia));
    check('quien no tenía nada propio se queda sin pendientes', await both(zoe) === '');
    const denies = await answer(sofia, c1);
    check('una página abierta ya no puede responder esa tarjeta', denies[0].accepted === false, JSON.stringify(denies[0]));
    check('archivar no borra nada', await everything(sofia) === overdue);
    const finished = await classmates(sofia);
    check('siguen viéndose, con el grupo marcado como terminado', finished.group.is_archived && finished.members.length === 3);
    check('las clases que ya tenían se quedan', (await seen(sofia)).startsWith('Fracciones,'));
    await denied('un grupo archivado no recibe alumnos', place(nadie, enero.id), '22023');
    await archive(enero.id, false);
    check('al reactivarlo todo sigue donde iba', await queue(sofia) === 'base,hijo,refuerzo' && await everything(sofia) === overdue);

    await place(sofia, agosto.id);
    check('cambiar de grupo cambia mazos, clases y compañeros', await both(sofia) === 'otro,refuerzo' && await names(sofia) === 'Bruno D.,Eva R.,Sofi R.' && !(await names(alvaro)).includes('Sofi')
        && !(await seen(sofia)).includes('Fracciones'));
    check('y no borra nada', await everything(sofia) === overdue);
    await place(sofia, null);
    check('sin grupo, solo lo suyo', await both(sofia) === 'refuerzo' && (await classmates(sofia)).members.length === 0 && await everything(sofia) === overdue);
    await place(sofia, enero.id);
    await denied('mover a quien no existe', place(u(), enero.id), '22023');
    await denied('a un grupo que no existe', place(sofia, u()), '22023');
    await denied('archivar uno que no existe', archive(u()), '22023');
    // el panel no lo ofrece, pero si se borrara a mano tampoco se pierde nadie
    await q('delete from groups where id = $1', [enero.id]);
    check('borrar un grupo desde la base deja a sus alumnos sin grupo', (await one('select group_id from students where id = $1', [sofia])).group_id === null && await everything(sofia) === overdue
        && (await q('select 1 from group_decks where group_id = $1', [enero.id])).length === 0);
    check('un solo miembro', await (async () => { const solo = await saveGroup('SOLO', 'x'); await place(nadie, solo.id); return await names(nadie) === 'Ñandú S.'; })());
    await c.end();

    /* ---------- La migración sobre una base en uso ---------- */

    const at = MIGRATIONS.findIndex((file) => file.includes('grupos_y_companeros'));
    await build('groups_upgrade', MIGRATIONS.slice(0, at));
    const old = await connect('postgres', 'groups_upgrade');
    const o = (sql, params) => old.query(sql, params).then((r) => r.rows);
    const ana = u();
    await o('insert into auth.users (id) values ($1)', [ana]);
    await o("insert into students (id, username, display_name) values ($1, 'ana', 'Ana')", [ana]);
    const [{ id: mazo }] = await o("insert into decks (name) values ('M') returning id");
    await o("insert into cards (deck_id, card_type, front, back_mode) values ($1, 'dynamic', '1+1', 'auto')", [mazo]);
    await o('insert into deck_assignments (student_id, deck_id) values ($1, $2)', [ana, mazo]);
    await o("insert into lesson_topics (title, is_enabled) values ('Visible', true), ('Oculto', false)");
    await o("insert into lesson_videos (topic_id, title, youtube_video_id, is_enabled) select id, 'V ' || title, 'dQw4w9WgXcQ', true from lesson_topics");
    const A = (sql) => as(old, 'authenticated', ana, (x) => x(sql));
    const state = async () => JSON.stringify([await A('select title from lesson_topics'), await A('select title from lesson_videos'), await A('select id from cards'),
        await A('select card_id from get_study_queue()'), await o('select id, title, updated_at from lesson_topics order by title')]);
    const had = await state();
    await migrate('groups_upgrade', MIGRATIONS.slice(at));
    check('al desplegar nadie pierde videos ni tarjetas', await state() === had && had.includes('V Visible') && !had.includes('V Oculto'), `${had} → ${await state()}`);
    check('los temas que había quedan para todos', (await o('select audience from lesson_topics')).every((r) => r.audience === 'all'));
    check('y los alumnos, sin grupo y visibles', (await o('select group_id, hide_from_classmates as h from students')).every((r) => r.group_id === null && r.h === false));
    await old.end();

    report('Grupos y Compañeros');
}
