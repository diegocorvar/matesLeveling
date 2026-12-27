/* Clases: el profesor las administra y el alumno solo ve lo habilitado. Qué ve cada grupo está en groups_classmates. */
import { randomUUID as u } from 'node:crypto';
import { as, check, clone, denied, report } from './db.mjs';

const c = await clone('lessons');
const q = (sql, params) => c.query(sql, params).then((r) => r.rows);
const [prof, ana, baja, nadie] = [u(), u(), u(), u()];
for (const id of [prof, ana, baja, nadie]) await q('insert into auth.users (id) values ($1)', [id]);
await q("insert into admins (id, display_name) values ($1, 'P')", [prof]);
for (const [id, name] of [[ana, 'ana'], [baja, 'baja']]) await q('insert into students (id, username, display_name) values ($1, $2, $2)', [id, name]);
await q('update students set deactivated_at = now() where id = $1', [baja]);
const [{ id: deck }] = await q("insert into decks (name) values ('Fracciones') returning id");

const P = (sql, params) => as(c, 'authenticated', prof, (x) => x(sql, params));
const A = (sql, params) => as(c, 'authenticated', ana, (x) => x(sql, params));
const YT = 'dQw4w9WgXcQ';
const topic = async (title, enabled, order = 0) => (await P(
    "insert into lesson_topics (title, deck_id, sort_order, is_enabled, audience) values ($1, $2, $3, $4, 'all') returning id", [title, deck, order, enabled]))[0].id;
const video = async (topicId, title, enabled, order = 0) => (await P(
    "insert into lesson_videos (topic_id, title, youtube_video_id, duration_label, sort_order, is_enabled) values ($1, $2, $3, '6:40', $4, $5) returning id",
    [topicId, title, YT, order, enabled]))[0].id;

/* ---------- Lo que ve cada quien ---------- */

const [visible, hidden] = [await topic('Fracciones', true), await topic('Ecuaciones', false, 1)];
const seen = await video(visible, 'Mixtas', true);
const draft = await video(visible, 'Borrador', false, 1);
const buried = await video(hidden, 'Habilitado en tema oculto', true);
const titles = (rows) => rows.map((row) => row.title).join();
check('por defecto nada se publica', (await P("insert into lesson_topics (title) values ('Nuevo') returning is_enabled, sort_order"))[0].is_enabled === false);
await P("delete from lesson_topics where title = 'Nuevo'");
check('el profesor ve todo', (await P('select id from lesson_topics')).length === 2 && (await P('select id from lesson_videos')).length === 3);
check('el alumno, solo temas habilitados', titles(await A('select * from lesson_topics')) === 'Fracciones');
check('y solo sus videos habilitados', titles(await A('select * from lesson_videos')) === 'Mixtas');
check('ni pidiéndolos por su id', (await A('select * from lesson_videos where id = any($1)', [[draft, buried]])).length === 0
    && (await A('select * from lesson_topics where id = $1', [hidden])).length === 0);
check('ni contándolos', (await A('select count(*) as n from lesson_videos'))[0].n === 1);
for (const [name, id] of [['dado de baja', baja], ['cuenta sin alumno', nadie]]) {
    check(`${name}: nada`, (await as(c, 'authenticated', id, (x) => x('select id from lesson_topics union all select id from lesson_videos'))).length === 0);
}
await denied('sin sesión', as(c, 'anon', null, (x) => x('select * from lesson_topics')), '42501');
await denied('sin sesión, videos', as(c, 'anon', null, (x) => x('select * from lesson_videos')), '42501');
await P('update lesson_topics set is_enabled = false where id = $1', [visible]);
check('ocultar el tema oculta sus videos', (await A('select * from lesson_videos')).length === 0);
await P('update lesson_topics set is_enabled = true where id = $1', [visible]);

/* ---------- El alumno no escribe ---------- */

await denied('alumno crea tema', A("insert into lesson_topics (title, is_enabled) values ('x', true)"), '42501');
await denied('alumno crea video', A("insert into lesson_videos (topic_id, title, youtube_video_id) values ($1, 'x', $2)", [visible, YT]), '42501');
check('alumno no edita', (await A("update lesson_topics set title = 'x' returning id")).length === 0
    && (await A('update lesson_videos set is_enabled = false returning id')).length === 0);
check('alumno no borra', (await A('delete from lesson_topics returning id')).length === 0 && (await A('delete from lesson_videos returning id')).length === 0);
await A('select reorder_lesson_topics($1)', [[hidden, visible]]);
await A('select reorder_lesson_videos($1, $2)', [visible, [draft, seen]]);
const order = async (table) => (await q(`select title from ${table} order by sort_order, title`)).map((r) => r.title).join();
check('alumno no reordena', await order('lesson_topics') === 'Fracciones,Ecuaciones' && (await q('select sort_order from lesson_videos where id = $1', [seen]))[0].sort_order === 0);
await denied('sin sesión no se reordena', as(c, 'anon', null, (x) => x('select reorder_lesson_topics($1)', [[visible]])), '42501');

/* ---------- El profesor administra ---------- */

await P('select reorder_lesson_topics($1)', [[hidden, visible]]);
check('reordena temas', await order('lesson_topics') === 'Ecuaciones,Fracciones');
await P('select reorder_lesson_videos($1, $2)', [visible, [draft, seen, buried]]);
check('reordena videos, solo los de ese tema', (await q('select sort_order from lesson_videos where id = any($1) order by title', [[seen, draft, buried]])).map((r) => r.sort_order).join() === '0,0,1');
const before = (await q('select updated_at from lesson_videos where id = $1', [seen]))[0].updated_at;
const [edited] = await P("update lesson_videos set title = 'Mixtas a impropias', description = 'Con ejemplos' where id = $1 returning *", [seen]);
check('edita y queda la fecha', edited.title === 'Mixtas a impropias' && edited.updated_at > before && edited.created_at < edited.updated_at);

/* ---------- Lo que no se puede guardar ---------- */

const bad = (id) => P("insert into lesson_videos (topic_id, title, youtube_video_id) values ($1, 'x', $2)", [visible, id]);
for (const id of ['', 'corto', `${YT}Q`, 'dQw4w9WgXc!', `https://youtu.be/${YT}`, '<iframe></i', `${YT}\n`]) await denied(`identificador «${id.trim()}»`, bad(id), '23514');
for (const id of ['-_a1B2c3D4e', YT]) check(`${id} sí`, Boolean(await bad(id)));
const change = (sql) => P(`update lesson_videos set ${sql} where id = $1`, [seen]);
for (const [name, sql] of [['título vacío', "title = '  '"], ['descripción vacía', "description = ''"], ['duración rara', "duration_label = 'seis'"], ['minutos de 75 segundos', "duration_label = '6:75'"], ['orden negativo', 'sort_order = -1']]) {
    await denied(name, change(sql), '23514');
}
for (const label of ['0:45', '6:40', '1:02:30']) check(`duración ${label}`, Boolean(await change(`duration_label = '${label}'`)));
await denied('video sin tema', P("insert into lesson_videos (topic_id, title, youtube_video_id) values ($1, 'x', $2)", [u(), YT]), '23503');
await denied('tema con mazo que no existe', P("insert into lesson_topics (title, deck_id) values ('x', $1)", [u()]), '23503');

/* ---------- Borrar ---------- */

await P('delete from decks where id = $1', [deck]);
check('borrar el mazo conserva el tema', (await q('select deck_id from lesson_topics')).every((row) => row.deck_id === null));
await P('delete from lesson_topics where id = $1', [visible]);
check('borrar el tema borra sus videos, y no los de otro', titles(await q('select title from lesson_videos')) === 'Habilitado en tema oculto');
for (const table of ['study_answers', 'manual_rewards', 'student_chests', 'student_achievements']) {
    check(`las clases no dejan nada en ${table}`, (await q(`select count(*) as n from ${table}`))[0].n === 0);
}

report('Clases');
await c.end();
