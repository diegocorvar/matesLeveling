/* Base que imita a Supabase, conexiones y comprobaciones compartidas por las pruebas. */
import { readFileSync, readdirSync } from 'node:fs';
import pg from 'pg';

pg.types.setTypeParser(1082, (value) => value); // date como texto
pg.types.setTypeParser(1182, (value) => value.slice(1, -1).split(',').filter(Boolean)); // date[] igual
pg.types.setTypeParser(20, Number);

export const PORT = Number(process.env.PGTESTPORT ?? 5544);
const SUPABASE = new URL('../', import.meta.url);
const TEMPLATE = 'mates';

export async function connect(user = 'postgres', database = TEMPLATE) {
    const client = new pg.Client({ host: '127.0.0.1', port: PORT, user, database });
    await client.connect();
    return client;
}

// Lo justo de auth y storage. El dueño de la migración no es superusuario, como en Supabase, y
// los permisos por defecto son los de un proyecto antiguo, que concede de más.
const ROLES = `
    create role anon nologin;
    create role authenticated nologin;
    create role service_role nologin bypassrls;
    create role migrator login createrole bypassrls;`;
const STUBS = `
    alter schema public owner to migrator;
    create schema auth;
    create schema storage;
    create table auth.users (id uuid primary key default gen_random_uuid(), email text unique);
    create function auth.uid() returns uuid language sql stable as
        $$ select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$;
    create table storage.buckets (
        id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (
        id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets, name text,
        unique (bucket_id, name));
    create function storage.foldername(name text) returns text[] language sql immutable as
        $$ select trim_array(string_to_array(name, '/'), 1) $$;
    alter table storage.objects owner to migrator;
    alter table storage.objects enable row level security;
    grant usage on schema auth, storage to anon, authenticated, service_role, migrator;
    grant select, references on auth.users to migrator;
    grant all on storage.buckets to migrator;
    grant select, insert, update, delete on storage.objects to anon, authenticated, service_role;
    alter default privileges for role migrator in schema public
        grant all on tables to anon, authenticated, service_role;
    alter default privileges for role migrator in schema public
        grant all on functions to anon, authenticated, service_role;`;

async function apply(client, file) {
    const sql = readFileSync(new URL(file, SUPABASE), 'utf8');
    try {
        await client.query(`begin;\n${sql}\ncommit;`);
    } catch (error) {
        const line = error.position ? sql.slice(0, error.position - 7).split('\n').length : '?';
        throw new Error(`${file}:${line} ${error.message} ${error.where ?? ''}`);
    }
}

export const MIGRATIONS = readdirSync(new URL('migrations/', SUPABASE)).sort();

/** Base nueva con esas migraciones y la semilla. */
export async function build(name, files) {
    const root = await connect('postgres', 'postgres');
    await root.query(`create database ${name} owner migrator`);
    await root.end();
    const admin = await connect('postgres', name);
    await admin.query(STUBS);
    await admin.end();
    await migrate(name, files);
    const migrator = await connect('migrator', name);
    await apply(migrator, 'seed.sql');
    await apply(migrator, 'seed.sql'); // repetirla no debe duplicar
    await migrator.end();
}

export async function migrate(name, files) {
    const migrator = await connect('migrator', name);
    for (const file of files) await apply(migrator, `migrations/${file}`);
    await migrator.end();
}

export async function buildTemplate() {
    const root = await connect('postgres', 'postgres');
    await root.query(ROLES);
    await root.end();
    await build(TEMPLATE, MIGRATIONS);
}

/** Copia de la base ya montada: cada prueba usa la suya. */
export async function clone(name) {
    const root = await connect('postgres', 'postgres');
    await root.query('select pg_advisory_lock(1)');
    await root.query(`create database ${name} template ${TEMPLATE}`);
    await root.end();
    return connect('postgres', name);
}

/** Consulta como lo hace la API: con un rol y el id del token. */
export async function as(client, role, sub, action) {
    await client.query('begin');
    try {
        await client.query(`set local role ${role}`);
        await client.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(sub ? { sub } : {})]);
        const result = await action((sql, params) => client.query(sql, params).then((r) => r.rows));
        await client.query('commit');
        return result;
    } catch (error) {
        await client.query('rollback');
        throw error;
    }
}

let good = 0;
const failures = [];

export function check(name, ok, detail = '') {
    if (ok) good++;
    else failures.push(`${name} ${detail}`);
}

/** La base debe rechazarlo, y con ese código de error. */
export async function denied(name, promise, code) {
    try {
        check(name, false, `se permitió: ${JSON.stringify(await promise)}`);
    } catch (error) {
        check(name, error.code === code, `${error.code} ${error.message}`);
    }
}

export function report(title) {
    console.log(`${title}: ${good} correctas, ${failures.length} fallidas`);
    failures.slice(0, 12).forEach((failure) => console.log(`  FALLA ${failure}`));
    process.exitCode = failures.length ? 1 : 0;
}
