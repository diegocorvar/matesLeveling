/*
 * Prueba cruzada: los mismos alumnos simulados pasan por las reglas en JavaScript (srs.js y
 * gamification.js) y por el SQL, y cada respuesta debe dar lo mismo: orden de la cola, pasos,
 * intervalos, facilidad, puntos y premios. También compara los puntajes y rangos de gamification.js
 * con los de seed.sql. El modelo en JavaScript no tiene tope diario, así que aquí se pone uno que
 * nadie alcanza; el tope se prueba en limits.mjs. Cada vuelta usa otros ajustes de repetición.
 */
import { randomUUID } from 'node:crypto';
import * as mathjs from 'mathjs';
globalThis.math = mathjs;
const R = new URL('../../assets/js/', import.meta.url).href;
const { RATINGS, SRS_DEFAULTS, autoRating, buildQueue, mexicoDay, newSrs, pickNext, schedule } = await import(R + 'srs.js');
const G = await import(R + 'gamification.js');
const { createTemplate } = await import(R + 'templates.js');
const { srsConfig } = await import(R + 'student-api.js');
const { clone, check, report } = await import('./db.mjs');
const c = await clone('par' + process.argv[2]);
const q = (s, p) => c.query(s, p).then((r) => r.rows);
const ACHIEVEMENTS = { first_try: 'firstTry', after_almost: 'afterAlmost', corrected: 'corrected', self_graded: 'self' };
const rnd = (n) => Math.floor(Math.random() * n);
const ALUMNOS = 25,
    DIAS = 45;
let respuestas = 0,
    sesiones = 0,
    estrellas = 0,
    perfects = 0,
    tarde = 0;
const usadas = { again: 0, hard: 0, good: 0, easy: 0 };
const eq = (name, a, b) => {
    const ok = JSON.stringify(a) === JSON.stringify(b);
    check(name, ok, `${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`);
};

eq(
    'puntajes',
    Object.fromEntries((await q('select * from point_rules order by achievement')).map((r) => [ACHIEVEMENTS[r.achievement], r.points])),
    G.POINTS,
);
eq(
    'rangos',
    await q(`select r.theme_key, r.min_points, m.name as male, f.name as female from ranks r
        join rank_names m on m.rank_id = r.id and m.gender = 'male'
        join rank_names f on f.rank_id = r.id and f.gender = 'female' order by r.min_points`),
    G.RANKS.map((r) => ({ theme_key: r.themeKey, min_points: r.min, male: r.name, female: r.female })),
);

// los de Anki, y dos variantes con pasos largos, de días y de uno solo
const [settings] = await q('select * from app_settings');
eq('ajustes por defecto', srsConfig(settings), SRS_DEFAULTS);
const variant = {
    2: `learning_steps = '30s 5m 2h', relearning_steps = '10m 1d', graduating_interval_days = 2, easy_interval_days = 5,
        starting_ease = 2.35, min_ease = 1.9, interval_modifier = 0.85, learn_ahead_minutes = 5`,
    3: `learning_steps = '3d', relearning_steps = '1m 5m 15m', starting_ease = 3.1, interval_modifier = 1.3, learn_ahead_minutes = 60`,
}[process.argv[2]];
const config = variant ? srsConfig((await q(`update app_settings set ${variant} returning *`))[0]) : SRS_DEFAULTS;

const deck = (await q("insert into decks(name) values ('Mazo') returning id"))[0].id;
for (let s = 0; s < ALUMNOS; s++) {
    const id = randomUUID();
    await q('insert into auth.users(id) values ($1)', [id]);
    await q("insert into students(id, username, display_name, daily_card_limit) values ($1,$2,'A',100)", [id, 'alumno' + s]);
    const n = 1 + rnd(14);
    const cards = [];
    const skill = 0.55 + Math.random() * 0.45;
    const profile = G.newProfile();
    for (let i = 0; i < n; i++) {
        const self = Math.random() < 0.2;
        const cid = randomUUID();
        const at = new Date(2026, 0, 1, 0, 0, i);
        await q(
            `insert into cards(id,deck_id,card_type,front,back_mode,back,created_at) values ($1,$2,$3,'1+1',$4,$5,$6)`,
            [cid, deck, self ? 'static' : 'dynamic', self ? 'manual' : 'auto', self ? 'r' : null, at],
        );
        await q('insert into card_assignments(student_id,card_id) values ($1,$2)', [id, cid]);
        cards.push({
            ...createTemplate({ id: cid, type: self ? 'static' : 'dynamic' }),
            position: i,
            srs: newSrs(),
            self,
        });
    }
    for (let d = 0; d < DIAS; d++) {
        if (Math.random() < 0.15) continue;
        // muchas sesiones después de las 18:00: en UTC ya es el día siguiente
        let now = new Date(2026, 9, 5 + d, Math.random() < 0.5 ? 18 + rnd(5) : rnd(18), rnd(50));
        if (now.getHours() >= 18) tarde++;
        const today = mexicoDay(now);
        const queue = () => buildQueue(cards, now, config);
        const quits = Math.random() < 0.2;
        let steps = 0;
        let last = null;
        while (queue().length && !(quits && steps > 4)) {
            steps++;
            eq(
                'cola',
                (await q('select card_id from private.study_queue($1, $2) order by queue_position', [id, now])).map((r) => r.card_id),
                queue().map((t) => t.id),
            );
            const t = pickNext(cards, last, now, config);
            last = t.id;
            now = new Date(+now + 3000 + rnd(40000));
            if (mexicoDay(now) !== today) break;
            const send = async (outcome, rating = null) =>
                (
                    await q('select * from private.record_answer($1,$2,$3,$4,$5,$6,null,$7,$8)', [
                        id,
                        randomUUID(),
                        t.id,
                        outcome,
                        t.self ? 'self_grade' : 'input',
                        'a=' + steps,
                        now,
                        t.self ? rating : null,
                    ])
                )[0];
            if (!t.self && Math.random() < 0.15) {
                G.recordAlmost(profile, t.id, today);
                await send('almost');
                now = new Date(+now + 1000);
            }
            const failed = Math.random() > skill;
            const rating = t.self ? RATINGS[failed ? 0 : 1 + rnd(3)] : autoRating(!failed, G.markOf(profile, t.id, today));
            t.srs = schedule(t.srs, rating, config, now);
            usadas[rating]++;
            const before = profile.stars;
            let earned = 0;
            if (failed) G.recordFail(profile, t.id, { selfGraded: t.self, today });
            else earned = G.recordGood(profile, t.id, { selfGraded: t.self, today, loaded: cards.length });
            const got = await send(failed ? 'incorrect' : 'correct', rating);
            eq(
                'respuesta',
                [got.accepted, got.points, got.stars, got.still_today, got.status, got.step, got.interval_days],
                [true, earned, profile.stars - before, t.srs.dueOn <= today, t.srs.status, t.srs.step, t.srs.intervalDays],
            );
            respuestas++;
        }
        const open = queue().length === 0;
        const sum = open ? G.completeSession(profile, today) : null;
        const f = (await q('select * from private.finish_session($1,$2)', [id, now]))[0];
        eq('completa', f.completed, Boolean(sum));
        if (sum) {
            sesiones++;
            perfects += sum.perfect;
            // el modelo la da por celebrada al cerrar; la app, cuando el alumno la ve
            if (f.rank_up_id) await q('update students set celebrated_rank_id = $2 where id = $1', [id, f.rank_up_id]);
            eq(
                'resumen',
                [
                    f.graded,
                    f.evaluable,
                    f.first_try,
                    f.corrected,
                    f.points,
                    f.stars,
                    f.flawless,
                    f.perfect,
                    f.rank_up_id ? f.rank_up_id - 1 : null,
                ],
                [
                    sum.graded,
                    sum.evaluable,
                    sum.firstTry,
                    sum.corrected,
                    sum.points,
                    sum.stars,
                    sum.flawless,
                    sum.perfect,
                    sum.rankUp,
                ],
            );
        } else eq('pendientes', f.pending_cards, queue().length);
        const active =
            (await q('select 1 from study_days where student_id=$1 and study_date=$2', [id, today])).length > 0;
        if (now.getDay() % 6)
            eq('dia activo', active, G.weekStatus(profile, today).days.find((x) => x.key === today).active);
    }
    const p = await q(
        'select card_id, status, step, repetitions, interval_days, ease_factor::float ease, lapses, due_on, due_at from card_progress where student_id=$1',
        [id],
    );
    for (const row of p) {
        const { srs } = cards.find((x) => x.id === row.card_id);
        eq(
            'srs',
            [row.status, row.step, row.repetitions, row.interval_days, row.ease, row.lapses, row.due_on, row.due_at && +row.due_at],
            [srs.status, srs.step, srs.repetitions, srs.intervalDays, srs.easeFactor, srs.lapses, srs.dueOn, srs.dueAt],
        );
    }
    const t = (await q('select points, stars, perfects from student_totals where student_id=$1', [id]))[0];
    eq('totales', [+t.points, +t.stars, +t.perfects], [profile.points, profile.stars, profile.perfects]);
    const k = (await q('select rank_id, rank_name from student_ranks where student_id=$1', [id]))[0];
    eq(
        'rango',
        [k.rank_id - 1, k.rank_name],
        [G.rankFor(profile.points).index, G.rankFor(profile.points).current.name],
    );
    estrellas += profile.stars;
}
report(`Misma lógica que la app, puntos ${Object.values(G.POINTS).join('/')}`);
console.log({ respuestas, ...usadas, sesiones, estrellas, perfects, sesionesDeNoche: tarde });
console.log(
    'máx estrellas/semana',
    (await q('select max(n) from (select count(*) n from weekly_star_awards group by student_id, week_start) x'))[0],
);
await c.end();
