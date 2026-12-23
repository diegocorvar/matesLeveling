/*
 * Usuario y correo interno de los alumnos (DESIGN.md, sección 5). Al dar de alta y al entrar hay
 * que normalizar exactamente igual: el inicio de sesión de la app deberá usar esta misma regla.
 */
export const INTERNAL_EMAIL_DOMAIN = 'alumnos.matesleveling.invalid';

// el mismo formato que exige la columna students.username
const USERNAME = /^[a-z0-9]([._-]?[a-z0-9])*$/;

/** Sin espacios alrededor, minúsculas, sin acentos y ñ → n. null si aun así no es válido. */
export function normalizeUsername(value: unknown): string | null {
    if (typeof value !== 'string') return null;
    const username = value.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
    return username.length >= 3 && username.length <= 20 && USERNAME.test(username) ? username : null;
}

export const internalEmail = (username: string): string => `${username}@${INTERNAL_EMAIL_DOMAIN}`;
