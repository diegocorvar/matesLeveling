/*
 * Grupos y Compañeros, sin DOM ni datos: cómo se escribe un código, cómo ve cada alumno a los demás y en qué
 * orden. La base manda (private.short_name() y admin_save_group()); aquí se repite para avisar antes de enviar y
 * para la vista previa del panel. supabase/tests/groups_classmates.test.mjs compara los dos lados.
 */

/** Como lo guarda la base: en mayúsculas y sin espacios. */
export const normalizeCode = (text) => text.replace(/\s+/g, '').toUpperCase();

/** ¿Es un código que la base acepta, ya normalizado? */
export const isGroupCode = (code) => /^[A-Z0-9_-]{3,32}$/.test(code);

/**
 * «Sofía Martínez» → «Sofía M.»: el primer nombre y la inicial de la última palabra. Nunca un apellido completo.
 * Si la última palabra no empieza con una letra, solo el primer nombre.
 */
export function shortName(displayName) {
    const words = displayName.trim().split(/\s+/);
    const [first] = [...words.at(-1)];
    const isLetter = first && first.toUpperCase() !== first.toLowerCase();
    return words.length > 1 && isLetter ? `${words[0]} ${first.toUpperCase()}.` : words[0];
}

/** Cómo lo ven sus compañeros: el nombre corto que puso el profesor o, sin él, el automático. */
export const classmateName = (student) => student.display_name_short ?? shortName(student.display_name);

/** Orden alfabético en español, sin distinguir acentos ni mayúsculas. A igual nombre, por usuario. */
export const byName = (a, b) => a.display_name.localeCompare(b.display_name, 'es')
    || (a.username ?? '').localeCompare(b.username ?? '');

/** Lo que dice la tarjeta «Compañeros» del inicio. book: lo que devolvió get_classmates(). */
export function groupLine({ group, members }) {
    if (!group) return 'Aún sin grupo';
    const others = members.filter((member) => !member.is_self).length;
    if (!others) return `${group.code} · solo tú por ahora`;
    // espacio duro: si no cabe en un renglón, se parte después del código
    return `${group.code} · ${others}\u00a0${others === 1 ? 'compañero' : 'compañeros'}`;
}
