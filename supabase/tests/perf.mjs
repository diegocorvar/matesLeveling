import { clone, as } from './db.mjs';
const c = await clone('perf');
const q = (s, p) => c.query(s, p).then((r) => r.rows);
await q(`insert into auth.users(id) select md5('s'||n)::uuid from generate_series(1,40) n;
insert into students(id,username,display_name) select md5('s'||n)::uuid,'al'||n,'X' from generate_series(1,40) n;
insert into admins values (md5('s1')::uuid,'P');
insert into decks(id,name,parent_id) select md5('d'||n)::uuid,'M'||n, case when n>10 then md5('d'||(n%10+1))::uuid end from generate_series(1,50) n;
insert into cards(id,deck_id,card_type,front,back_mode) select md5('c'||n)::uuid, md5('d'||(n%50+1))::uuid,'dynamic','1+1','auto' from generate_series(1,600) n;
insert into deck_assignments select md5('s'||s)::uuid, md5('d'||d)::uuid from generate_series(1,40) s, generate_series(1,10) d;
insert into study_sessions(id,student_id,started_at,completed_at) select md5(s||'-'||d)::uuid, md5('s'||s)::uuid, timestamptz '2026-01-05 18:00Z'+d*interval '1 day', timestamptz '2026-01-05 19:00Z'+d*interval '1 day' from generate_series(1,40) s, generate_series(1,250) d;
insert into study_answers(id,session_id,card_id,answer_mode,outcome,instance_signature,points_awarded) select gen_random_uuid(), md5(s||'-'||d)::uuid, md5('c'||((d*20+k)%600+1))::uuid,'input','correct','a=1',10 from generate_series(1,40) s, generate_series(1,250) d, generate_series(1,20) k;`);
await q(`insert into groups(id,code,name) values (md5('g')::uuid,'GRUPO1','G'); update students set group_id = md5('g')::uuid;
insert into group_decks(group_id,deck_id) select md5('g')::uuid, md5('d'||n)::uuid from generate_series(1,10) n;`);
await c.query('analyze');
console.log((await q('select count(*) n from study_answers'))[0]);
const t = async (name, who, sql) => {
    const ms = [];
    for (let i = 0; i < 5; i++) {
        const a = performance.now();
        await as(c, 'authenticated', who, (x) => x(sql));
        ms.push(performance.now() - a);
    }
    console.log(name.padEnd(38), ms.sort((a, b) => a - b)[2].toFixed(0) + ' ms');
};
const id = async (n) => (await q("select md5('s'||$1::text)::uuid id", [n]))[0].id;
const al = await id(2),
    pr = await id(1);
await t('alumno: su rango y totales', al, 'select * from student_ranks');
await t('alumno: cola (600 nuevas)', al, 'select * from get_study_queue()');
await t('alumno: sus tarjetas', al, 'select * from cards');
await t('alumno: celebraciones pendientes', al, 'select * from get_pending_celebrations()');
await t('alumno: su bestiario', al, 'select get_bestiary()');
await t('alumno: 40 compañeros', al, 'select get_classmates()');
await t('profesor: rango de los 40', pr, 'select * from student_ranks');
await c.query('begin');
const z = performance.now();
await q('select * from private.finish_session($1, now())', [al]);
console.log('cerrar sesión', (performance.now() - z).toFixed(0) + ' ms');
await c.query('rollback');
await c.query('begin');
const y = performance.now();
await q('select * from private.evaluate_achievements($1)', [al]);
console.log('evaluar logros', (performance.now() - y).toFixed(0) + ' ms');
await c.query('rollback');
await t('profesor: historial de un alumno', pr, "select * from reward_history where student_id = md5('s2')::uuid");
await c.end();
