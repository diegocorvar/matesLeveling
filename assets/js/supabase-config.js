/*
 * Conexión con Supabase. Pega aquí los dos valores de tu proyecto (panel de Supabase →
 * Project Settings → API Keys, y Data API para la URL) y guarda: sirve igual para Live Server
 * y para Vercel, que publica este archivo tal cual porque no hay build.
 *
 * Los dos son públicos: lo que protege los datos es RLS, no esconderlos.
 * NUNCA pongas aquí una llave «secret» (sb_secret_…) ni «service_role».
 */
export const SUPABASE_URL = 'https://jipxodfcuohjwrffpgit.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_NsLdIbxyXUXWMTjaM856hw_3fOX6_0v';
