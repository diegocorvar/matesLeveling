import { randomUUID as u } from 'node:crypto';
import { clone, as, check, denied, report } from './db.mjs';
const c = await clone('rls');
const q = (s, p) => c.query(s, p).then((r) => r.rows);
const [prof, ana, beto, baja, nadie] = [u(), u(), u(), u(), u()];
for (const id of [prof, ana, beto, baja, nadie]) await q('insert into auth.users(id) values ($1)', [id]);
await q("insert into admins(id,display_name) values ($1,'Profe')", [prof]);
for (const [id, n] of [
    [ana, 'ana'],
    [beto, 'beto'],
    [baja, 'baja'],
])
    await as(c, 'service_role', null, (x) =>
        x("insert into students(id,username,display_name,gender) values ($1,$2,'X','female')", [id, n]),
    );
const P = (f) => as(c, 'authenticated', prof, f),
    A = (f) => as(c, 'authenticated', ana, f),
    B = (f) => as(c, 'authenticated', beto, f);
// el profesor crea contenido
const [d1] = await P((x) => x("insert into decks(name) values ('Fracciones') returning id"));
const [d2] = await P((x) => x("insert into decks(name,parent_id) values ('Suma',$1) returning id", [d1.id]));
const [d3] = await P((x) => x("insert into decks(name) values ('Secreto') returning id"));
const card = (deckId, extra = {}) => ({
    deckId,
    type: 'dynamic',
    front: '${{a}}+1$',
    backMode: 'auto',
    variables: [{ name: 'a', type: 'int', min: 1, max: 9, step: 1 }],
    constraints: ['a != 3'],
    distractors: ['7'],
    tags: ['suma'],
    ...extra,
});
const save = async (k) => (await P((x) => x('select save_card($1) id', [k])))[0].id;
const visible = await save(card(d2.id));
const secreta = await save(card(d3.id));
await P((x) => x('insert into deck_assignments(student_id,deck_id) values ($1,$2),($3,$4)', [ana, d1.id, beto, d3.id]));
const n = async (F, t) => Number((await F((x) => x(`select count(*) n from ${t}`)))[0].n);
// lectura
check('ana ve solo su tarjeta', (await A((x) => x('select id from cards'))).map((r) => r.id).join() === visible);
check(
    'variables, restricciones y distractores ajenos ocultos',
    (await n(A, 'card_variables')) + (await n(A, 'card_constraints')) + (await n(A, 'card_distractors')) === 3,
);
check(
    'ruta del mazo completa',
    (await A((x) => x('select path from deck_paths order by 1'))).map((r) => r.path).join() ===
        'Fracciones,Fracciones::Suma',
);
check('ana solo se ve a sí misma', (await A((x) => x('select id from students'))).map((r) => r.id).join() === ana);
for (const t of ['admins', 'deck_assignments', 'card_assignments', 'tags', 'card_tags', 'manual_reward_notes'])
    check(`ana no lee ${t}`, (await n(A, t)) === 0);
check('ve rangos', (await n(A, 'ranks')) === 8 && (await n(A, 'rank_names')) === 16);
// estudiar
const ans = (F, id, cd, o = 'correct', m = 'input') =>
    F((x) => x('select * from submit_answer($1,$2,$3,$4,$5,$6)', [id, cd, o, m, 'a=1', '2'])).then((r) => r[0]);
check('tarjeta no asignada no cuenta', (await ans(A, u(), secreta)).accepted === false);
const a1 = u();
const r1 = await ans(A, a1, visible);
check('acierto a la primera: 3', r1.points === 3 && r1.accepted, JSON.stringify(r1));
check('reenvío no duplica', (await ans(A, a1, visible)).points === 3 && (await n(A, 'study_answers')) === 1);
check('repetir con otro id no puntúa', (await ans(A, u(), visible)).accepted === false);
await denied('beto no reutiliza el id de ana', ans(B, a1, secreta), '22023');
const fin = (await A((x) => x('select * from complete_session()')))[0];
check('cierre perfect', fin.completed && fin.perfect && fin.points === 3, JSON.stringify(fin));
await P((x) => x("select grant_reward($1,$2,'stars',3,'class','nota privada')", [u(), ana]));
// aislamiento entre alumnos
for (const t of [
    'card_progress',
    'study_sessions',
    'study_answers',
    'study_days',
    'perfect_awards',
    'manual_rewards',
    'session_results',
    'reward_history',
]) {
    check(`ana lee sus ${t}`, (await n(A, t)) > 0);
    check(`beto no lee ${t} de ana`, (await n(B, t)) === 0);
}
check(
    'beto solo ve sus totales',
    (await B((x) => x('select student_id from student_totals'))).map((r) => r.student_id).join() === beto,
);
check('ana no ve la nota', (await n(A, 'manual_reward_notes')) === 0 && (await n(P, 'manual_reward_notes')) === 1);
check('rango femenino', (await A((x) => x('select rank_name from student_ranks')))[0].rank_name === 'Novicia del Cero');
// escrituras desde DevTools
const W = '42501';
for (const [name, sql] of Object.entries({
    puntos: `insert into study_answers(id,session_id,card_id,answer_mode,outcome,instance_signature,points_awarded) values (gen_random_uuid(),'${fin.session_id}','${visible}','input','correct','',100)`,
    'editar puntos': 'update study_answers set points_awarded=100',
    estrellas: `insert into weekly_star_awards(student_id,milestone) values ('${ana}','habit')`,
    perfect: `insert into perfect_awards values ('${ana}','2026-01-01','${fin.session_id}')`,
    dia: `insert into study_days values ('${ana}','2026-01-01')`,
    premio: `insert into manual_rewards(id,student_id,kind,amount,origin,awarded_on) values (gen_random_uuid(),'${ana}','stars',9,'class','2026-01-01')`,
    'borrar premio': 'delete from manual_rewards',
    rol: `insert into admins values ('${ana}','yo')`,
    srs: "update card_progress set due_on='2020-01-01'",
    usuario: "update students set username='otra'",
    reactivarse: 'update students set deactivated_at=null',
    tarjeta: `insert into cards(deck_id,card_type,front,back_mode) values ('${d1.id}','dynamic','1','auto')`,
    asignarse: `insert into card_assignments(student_id,card_id) values ('${ana}','${secreta}')`,
    umbral: "insert into ranks(min_points,theme_key) values (1,'zero')",
    'borrar alumno': 'delete from students',
    'usuarios de auth': 'select id from auth.users',
}))
    await denied(
        `ana: ${name}`,
        A((x) => x(sql)),
        W,
    );
// RLS deja pasar el UPDATE pero sin tocar filas
check(
    'ana no edita su perfil directo',
    (await A((x) => x("update students set display_name='Z' returning id"))).length === 0,
);
check('ana no edita tarjetas', (await A((x) => x("update cards set front='Z' returning id"))).length === 0);
check('ana no baja umbrales', (await A((x) => x('update ranks set min_points=min_points returning id'))).length === 0);
await denied(
    'ana no otorga premios',
    A((x) => x("select grant_reward($1,$2,'stars',3,'class')", [u(), ana])),
    W,
);
await denied(
    'ana no guarda tarjetas',
    A((x) => x('select save_card($1)', [{ ...card(d2.id), id: visible }])),
    W,
);
check(
    'la tarjeta sigue intacta',
    Number((await q('select count(*) n from card_variables where card_id=$1', [visible]))[0].n) === 1,
);
for (const f of [
    `private.record_answer('${beto}','${u()}','${secreta}','correct','input','','',now())`,
    `private.finish_session('${beto}',now())`,
    `private.study_queue('${beto}',current_date)`,
    `private.effective_cards('${beto}')`,
    `private.settle_week('${beto}',now())`,
    `private.lock_active_student('${beto}')`,
])
    await denied(
        `interna cerrada: ${f.slice(8, 24)}`,
        A((x) => x(`select * from ${f}`)),
        W,
    );
// anon, usuario sin ficha y alumno de baja
for (const t of ['students', 'cards', 'ranks', 'student_totals', 'deck_paths'])
    await denied(
        `anon no lee ${t}`,
        as(c, 'anon', null, (x) => x(`select * from ${t}`)),
        W,
    );
for (const f of ['get_study_queue()', 'complete_session()', "save_card('{}')", "update_my_profile('x')"])
    await denied(
        `anon no llama ${f}`,
        as(c, 'anon', null, (x) => x(`select * from ${f}`)),
        W,
    );
const N = (f) => as(c, 'authenticated', nadie, f);
check('sin ficha no ve nada', (await n(N, 'students')) + (await n(N, 'cards')) === 0);
await denied('sin ficha no estudia', ans(N, u(), visible), W);
await P((x) => x('insert into deck_assignments(student_id,deck_id) values ($1,$2)', [baja, d1.id]));
const Z = (f) => as(c, 'authenticated', baja, f);
check('antes de la baja ve', (await n(Z, 'cards')) === 1);
await denied(
    'el profesor tampoco da de baja sin el servidor',
    P((x) => x('update students set deactivated_at=now() where id=$1', [baja])),
    W,
);
await as(c, 'service_role', null, (x) => x('update students set deactivated_at=now() where id=$1', [baja]));
check('de baja: corte inmediato', (await n(Z, 'cards')) + (await n(Z, 'students')) === 0);
await denied('de baja no estudia', ans(Z, u(), visible), W);
check(
    'de baja: el profesor lo sigue viendo',
    Number((await P((x) => x('select count(*) n from students')))[0].n) === 3,
);
// fotos
const foto = (id) => `${id}/${u()}.webp`;
const put = (F, name, b = 'avatars') =>
    F((x) => x('insert into storage.objects(bucket_id,name) values ($1,$2)', [b, name]));
const mia = foto(ana);
await put(A, mia);
const ajena = foto(beto);
await denied('no sube a carpeta ajena', put(A, ajena), W);
await denied('nombre libre no', put(A, `${ana}/x.html`), W);
await denied('de baja no sube', put(Z, foto(baja)), W);
await put(B, ajena);
check('no ve fotos ajenas', (await A((x) => x('select name from storage.objects'))).map((r) => r.name).join() === mia);
check(
    'no borra fotos ajenas',
    (await A((x) => x('delete from storage.objects where name=$1 returning id', [ajena]))).length === 0,
);
check('el profesor ve todas', (await n(P, 'storage.objects')) === 2);
check('bucket privado', (await q('select public from storage.buckets'))[0].public === false);
await A((x) => x("select update_my_profile('  Ana   Sofía ', $1)", [mia]));
check(
    'perfil guardado',
    (await A((x) => x('select display_name, avatar_path from students')))[0].display_name === 'Ana Sofía',
);
await denied(
    'no usa la foto de otro',
    A((x) => x("select update_my_profile('Ana', $1)", [ajena])),
    '22023',
);
await denied(
    'nombre vacío',
    A((x) => x("select update_my_profile('  ')")),
    '23514',
);
report('RLS, permisos y Storage');
await c.end();
