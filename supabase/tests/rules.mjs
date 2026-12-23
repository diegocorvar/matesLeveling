import { randomUUID as u } from 'node:crypto';
import * as mathjs from 'mathjs';
globalThis.math = mathjs;
import { clone, connect, as, check, denied, report } from './db.mjs';
const R = new URL('../../assets/js/', import.meta.url).href;
const { examples } = await import(R + 'templates.js');
const { generate, splitList } = await import(R + 'math-engine.js');
const c = await clone('rules');
const q = (s, p) => c.query(s, p).then((r) => r.rows);
// un solo paso de aprendizaje: aquí basta un acierto para resolver una tarjeta nueva
await q("update app_settings set learning_steps = '10m'");
const [prof, s1, s2, s3] = [u(), u(), u(), u()];
for (const id of [prof, s1, s2, s3]) await q('insert into auth.users(id) values ($1)', [id]);
await q("insert into admins(id,display_name) values ($1,'P')", [prof]);
let i = 0;
for (const id of [s1, s2, s3])
    await q("insert into students(id,username,display_name) values ($1,$2,'X')", [id, 'al' + ++i]);
const P = (f) => as(c, 'authenticated', prof, f);
const deck = async (name, parent = null) =>
    (await q('insert into decks(name,parent_id) values ($1,$2) returning id', [name, parent]))[0].id;
const card = async (d, extra = {}) =>
    (
        await P((x) =>
            x('select save_card($1) id', [{ deckId: d, type: 'dynamic', front: '1+1', backMode: 'auto', ...extra }]),
        )
    )[0].id;
const eff = async (s) =>
    (await q('select card_id from private.effective_cards($1)', [s]))
        .map((r) => r.card_id)
        .sort()
        .join();
const set = (t, col, s, id, access) =>
    q(
        `insert into ${t}(student_id,${col},access) values ($1,$2,$3) on conflict (student_id,${col}) do update set access=excluded.access`,
        [s, id, access],
    );
const list = (...x) => x.sort().join();
// asignación
const A = await deck('A'),
    AB = await deck('B', A),
    ABC = await deck('C', AB);
const [a, b, k] = [await card(A), await card(AB), await card(ABC)];
check('sin reglas no ve nada', (await eff(s1)) === '');
await set('deck_assignments', 'deck_id', s1, A, 'included');
check('mazo incluye sub-mazos', (await eff(s1)) === list(a, b, k));
check('otro alumno no', (await eff(s2)) === '');
await set('deck_assignments', 'deck_id', s1, AB, 'excluded');
check('sub-mazo excluido', (await eff(s1)) === a);
await set('deck_assignments', 'deck_id', s1, ABC, 'included');
check('gana el más cercano', (await eff(s1)) === list(a, k));
await set('card_assignments', 'card_id', s1, b, 'included');
check('tarjeta suelta gana', (await eff(s1)) === list(a, b, k));
await set('card_assignments', 'card_id', s1, a, 'excluded');
check('tarjeta excluida', (await eff(s1)) === list(b, k));
const nueva = await card(A);
check('(a) la nueva aparece sola', (await eff(s1)).includes(nueva));
await q('update decks set archived_at=now() where id=$1', [AB]);
check('archivar el mazo oculta el sub-árbol', (await eff(s1)) === nueva);
await q('update decks set archived_at=null');
check('y vuelve', (await eff(s1)) === list(b, k, nueva));
await q('update cards set archived_at=now() where id=$1', [nueva]);
check('tarjeta archivada', (await eff(s1)) === list(b, k));
// (b) desasignar y volver conserva el repaso
const at = (d, h = 12) => new Date(Date.UTC(2026, 9, d, h + 6)); // hora de México
const ans = (s, cd, when, o = 'correct', m = 'input') =>
    q('select * from private.record_answer($1,$2,$3,$4,$5,$6,null,$7)', [s, u(), cd, o, m, 'n', when]).then(
        (r) => r[0],
    );
await ans(s1, k, at(5));
await ans(s1, k, at(6));
await set('card_assignments', 'card_id', s1, k, 'excluded');
check('desasignada no cuenta', !(await ans(s1, k, at(20))).accepted);
await q('delete from card_assignments where student_id=$1 and card_id=$2', [s1, k]);
const back = (await q("select * from private.study_queue($1,'2026-10-20T18:00Z') where card_id=$2", [s1, k]))[0];
check(
    '(b) vuelve con su repaso',
    back?.repetitions === 2 && back.interval_days === 3 && back.status === 'review',
    JSON.stringify(back),
);
// ejemplos reales de la app: ida y vuelta
const mz = await deck('Ejemplos');
for (const t of examples()) {
    const id = await card(mz, {
        ...t,
        id: u(),
        deckId: mz,
        constraints: splitList(t.constraints),
        distractors: splitList(t.distractors),
    });
    const [r] = await q('select * from cards where id=$1', [id]);
    const v = await q('select * from card_variables where card_id=$1 order by position', [id]);
    const con = await q('select expression from card_constraints where card_id=$1 order by position', [id]);
    const back2 = {
        type: r.card_type,
        front: r.front,
        backMode: r.back_mode,
        back: r.back ?? '',
        showDecimalHint: r.show_decimal_hint,
        requireIntegerResult: r.require_integer_result,
        answerMode: r.answer_mode,
        answerValue: r.answer_value ?? '',
        requireSimplified: r.require_simplified,
        distractors: '',
        constraints: con.map((x) => x.expression).join(', '),
        variables: v.map((x) => ({
            name: x.name,
            type: x.var_type,
            min: Number(x.min_value),
            max: Number(x.max_value),
            step: x.step,
            expr: x.expression,
            excludeZero: x.exclude_zero,
        })),
    };
    let same = true;
    for (let s = 1; s <= 40; s++)
        same &&=
            JSON.stringify(generate(t, { seed: s }), (_, y) => (typeof y === 'bigint' ? String(y) : y)) ===
            JSON.stringify(generate(back2, { seed: s }), (_, y) => (typeof y === 'bigint' ? String(y) : y));
    check(`ejemplo idéntico: ${t.id}`, same);
}
// integridad
const C = '23514',
    D = '23505';
const V = (v) => card(mz, { variables: [{ name: 'a', ...v }] });
await V({ type: 'decimal', min: 0.5, max: 2.5, decimals: 1 });
await V({ type: 'fraction', numMin: 1, numMax: 5, denMin: 2, denMax: 9 });
await V({ type: 'int', min: 1, max: 5, step: '' });
await denied('min > max', V({ type: 'int', min: 9, max: 1, step: 1 }), C);
await denied('entero con decimales', V({ type: 'int', min: 1.5, max: 3, step: 1 }), C);
await denied('columnas de otro tipo', V({ type: 'int', min: 1, max: 3, step: 1, expr: 'a' }), C);
await denied('falta un dato', V({ type: 'decimal', min: 1, max: 3 }), C);
await denied('denominador siempre 0', V({ type: 'fraction', numMin: 1, numMax: 2, denMin: 0, denMax: 0 }), C);
await denied('nombre reservado', card(mz, { variables: [{ name: 'sqrt', type: 'expr', expr: '1' }] }), C);
await denied(
    'dos variables iguales',
    card(mz, {
        variables: [
            { name: 'a', type: 'expr', expr: '1' },
            { name: 'a', type: 'expr', expr: '2' },
        ],
    }),
    D,
);
await denied(
    'estática con variables',
    card(mz, { type: 'static', backMode: 'manual', back: 'x', variables: [{ name: 'a', type: 'expr', expr: '1' }] }),
    C,
);
await denied('manual sin reverso', card(mz, { backMode: 'manual' }), C);
const conv = await V({ type: 'int', min: 1, max: 2 });
await card(mz, { id: conv, type: 'static', backMode: 'manual', back: 'x' });
check('dinámica → estática', (await q('select card_type from cards where id=$1', [conv]))[0].card_type === 'static');
await denied('ciclo de mazos', q('update decks set parent_id=$1 where id=$2', [ABC, A]), C);
await denied('mazo hermano repetido', deck('a'), D);
await denied('mazo con ::', deck('X::Y'), C);
await denied('borrar tarjeta con historial', q('delete from cards where id=$1', [k]), '23503');
for (const bad of ['Ana', 'josé', 'a b', 'ab', '.ana', 'ana..b'])
    await denied(`usuario «${bad}»`, q('update students set username=$1 where id=$2', [bad, s2]), C);
await denied('usuario repetido', q("update students set username='al1' where id=$1", [s2]), D);
await denied(
    'foto en carpeta ajena',
    q('update students set avatar_path=$1 where id=$2', [`${s1}/${u()}.webp`, s2]),
    C,
);
// premios manuales
const G = (kind, n, origin = 'class', id = u(), date = null) =>
    P((x) => x('select grant_reward($1,$2,$3,$4,$5,null,$6) t', [id, s2, kind, n, origin, date])).then((r) =>
        Number(r[0].t),
    );
const same = u();
check('otorga', (await G('stars', 3, 'class', same)) === 3);
check('doble clic no repite', (await G('stars', 3, 'class', same)) === 3);
check('corrige', (await G('stars', -1, 'adjustment')) === 2);
await denied('no deja negativo', G('stars', -5, 'adjustment'), C);
await denied('clase no resta', G('stars', -1), C);
await denied('fecha futura', G('points', 5, 'class', u(), '2099-01-01'), '22023');
check('suma puntos y perfects', (await G('points', 120)) === 120 && (await G('perfects', 2)) === 2);
// semana: Perfects de clase no abren el atajo; reparto en el momento
await q('delete from deck_assignments');
await q('delete from card_assignments');
const lote = [];
for (let n = 0; n < 9; n++) lote.push(await card(mz));
for (const s of [s2, s3]) for (const x of lote) await set('card_assignments', 'card_id', s, x, 'included');
const dia = async (s, d, cards, fail = false) => {
    let st = 0;
    for (const x of cards) {
        if (fail) await ans(s, x, at(d), 'incorrect');
        st += (await ans(s, x, at(d))).stars;
    }
    return st;
};
// lunes 5 a viernes 9 de octubre: 5 evaluables acertadas bastan
const prog = [];
for (let d = 5; d <= 9; d++) {
    await q('delete from card_progress where student_id=$1', [s2]);
    prog.push(await dia(s2, d, lote.slice(0, 5), true));
}
check('estrellas al 3.º y al 5.º día', prog.join() === '0,0,1,0,1', prog.join());
await q('delete from card_progress where student_id=$1', [s2]);
check('sábado no da estrella', (await dia(s2, 10, lote.slice(0, 5))) === 0);
await denied(
    'tercera estrella imposible',
    q("insert into weekly_star_awards(student_id,milestone,awarded_at) values ($1,'habit',$2)", [s2, at(8)]),
    D,
);
await denied(
    'estrella en domingo',
    q("insert into weekly_star_awards(student_id,milestone,awarded_at) values ($1,'habit',$2)", [s2, at(18)]),
    C,
);
// atajo de 4 días con 2 Perfects de la app
const w = [];
for (let d = 5; d <= 8; d++) {
    await q('delete from card_progress where student_id=$1', [s3]);
    let st = 0;
    if (d <= 6) {
        st += await dia(s3, d, lote);
        st += 0 * (await q('select * from private.finish_session($1,$2)', [s3, at(d)])).length;
    } else st += await dia(s3, d, lote.slice(0, 5), true);
    w.push(st);
}
check('4 días con 2 Perfects', w.join() === '0,0,1,1', w.join());
await denied(
    'segundo Perfect del día',
    q('insert into study_sessions(student_id,started_at,completed_at) values ($1,$2,$2)', [s3, at(5, 20)]).then(() =>
        q(
            'insert into perfect_awards select student_id, study_date, id from study_sessions where student_id=$1 and started_at=$2',
            [s3, at(5, 20)],
        ),
    ),
    D,
);
await denied(
    'Perfect con fecha falsa',
    q(
        "insert into perfect_awards select student_id, '2026-10-20', id from study_sessions where student_id=$1 and started_at=$2",
        [s3, at(5, 20)],
    ),
    '23503',
);
// corte del día: 23:59 y 00:01 en México son días distintos; 18:00 (00:00 UTC) no
const cut = (
    await q(
        "select private.local_date('2026-10-06T05:59Z')::text a, private.local_date('2026-10-06T06:01Z')::text b, private.local_date('2026-10-06T00:30Z')::text c",
    )
)[0];
check('corte exacto', cut.a === '2026-10-05' && cut.b === '2026-10-06' && cut.c === '2026-10-05', JSON.stringify(cut));
await denied(
    'modo tramposo',
    (async () =>
        ans(
            s3,
            await (async () => {
                const e = await card(mz, { type: 'static', backMode: 'manual', back: 'x' });
                await set('card_assignments', 'card_id', s3, e, 'included');
                return e;
            })(),
            at(20),
        ))(),
    '22023',
);
// purga de un alumno
await q('delete from students where id=$1', [s3]);
check(
    'purga completa',
    Number(
        (
            await q(
                'select (select count(*) from study_sessions where student_id=$1)+(select count(*) from card_progress where student_id=$1)+(select count(*) from weekly_star_awards where student_id=$1) n',
                [s3],
            )
        )[0].n,
    ) === 0,
);
// concurrencia real: 12 conexiones a la vez
const s = u();
await q('insert into auth.users(id) values ($1)', [s]);
await q("insert into students(id,username,display_name) values ($1,'veloz','V')", [s]);
for (const x of lote) await set('card_assignments', 'card_id', s, x, 'included');
const pool = await Promise.all(Array.from({ length: 12 }, () => connect('postgres', 'rules')));
const all = (sql, p) =>
    Promise.all(
        pool.map((x, n) =>
            x.query(sql, p(n)).then(
                (r) => r.rows[0],
                (e) => ({ error: e.message }),
            ),
        ),
    );
const rec = 'select * from private.record_answer($1,$2,$3,$4,$5,$6,null,$7)';
const una = u();
let r = await all(rec, () => [s, una, lote[0], 'correct', 'input', 'n', at(7)]);
check(
    'mismo id ×12: una fila',
    r.every((x) => x.points === 3) &&
        Number((await q('select count(*) n from study_answers where id=$1', [una]))[0].n) === 1,
    JSON.stringify(r.find((x) => x.error)),
);
r = await all(rec, () => [s, u(), lote[1], 'correct', 'input', 'n', at(7)]);
check('12 pestañas: solo una puntúa', r.filter((x) => x.accepted).length === 1, JSON.stringify(r));
check(
    'una sola sesión abierta',
    Number((await q('select count(*) n from study_sessions where student_id=$1', [s]))[0].n) === 1,
);
for (const x of lote.slice(2)) await ans(s, x, at(7));
r = await all('select * from private.finish_session($1,$2)', () => [s, at(7, 13)]);
check(
    'cerrar ×12: un Perfect',
    r.filter((x) => x.perfect).length === 1 && r.filter((x) => x.completed).length === 1,
    JSON.stringify(r),
);
await q("insert into study_days select $1, d from unnest(array['2026-10-05','2026-10-06']::date[]) d", [s]);
r = await all('select private.settle_week($1,$2) n', () => [s, at(7)]);
check('liquidar ×12: una estrella', r.reduce((t, x) => t + (x.n ?? 0), 0) === 1, JSON.stringify(r));
const gid = u();
r = await Promise.all(
    pool.map((x) =>
        as(x, 'authenticated', prof, (z) => z("select grant_reward($1,$2,'stars',5,'class') t", [gid, s])).then(
            (y) => y[0],
            (e) => ({ error: e.message }),
        ),
    ),
);
check(
    'otorgar ×12: una vez',
    r.every((x) => Number(x.t) === 6),
    JSON.stringify(r),
);
await Promise.all(pool.map((x) => x.end()));
report('Asignación, integridad y concurrencia');
await c.end();
