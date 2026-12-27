/**
 * Direct, auth-lock-free PostgREST reader for public tables (e.g. `past_events`).
 *
 * Bypasses `supabase.auth` session inspection and `navigator.locks` Web Lock contention
 * so public pages load instantaneously even when the same browser holds an active,
 * expired, or refreshing `/admin` CMS session in `localStorage`.
 */
const SUPABASE_URL = String(import.meta.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
const SUPABASE_ANON_KEY = String(import.meta.env.VITE_SUPABASE_ANON_KEY || '');

export async function fetchPublicSupabaseRows<T = Record<string, any>>(
    table: string,
    params: URLSearchParams,
    signal?: AbortSignal
): Promise<T[] | null> {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
        return null;
    }

    const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${params.toString()}`, {
        headers: {
            apikey: SUPABASE_ANON_KEY,
            Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
            Accept: 'application/json',
        },
        signal,
    });

    if (!res.ok) {
        throw new Error(`Public PostgREST ${table} query failed: HTTP ${res.status}`);
    }

    const data = await res.json();
    return Array.isArray(data) ? (data as T[]) : null;
}
