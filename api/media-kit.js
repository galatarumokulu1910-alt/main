/**
 * Tracked Media Kit Redirect Endpoint
 *
 * Public URL (rewritten via vercel.json):
 *   GET https://galatarumokulu.org/medya-kiti?lang=tr
 *
 * Flow:
 *   1. Resolves the target Google Drive folder URL from:
 *      - process.env.MEDIA_KIT_DRIVE_URL (optional env override), OR
 *      - Supabase `page_content` row (`page_key = 'venue'`, `section_key = 'media_kit_drive_url'`)
 *   2. For human GET requests (skipping HEAD and obvious crawlers/bots),
 *      calls Supabase RPC `log_media_kit_download` to increment the download counter.
 *      Zero passive DB load — only executes when a real visitor clicks the link.
 *   3. Returns a 302 redirect directly to the Google Drive folder.
 */

const PRODUCTION_SITE_ORIGIN = 'https://galatarumokulu.org';
const DEFAULT_MEDIA_KIT_DRIVE_URL = 'https://drive.google.com/drive/folders/13gb-_jnHvOdKRH6x8WN-U3kyNzrg8rGX?usp=sharing';
const BOT_UA_PATTERN = /bot|crawler|spider|slurp|bingpreview|facebookexternalhit|whatsapp|telegrambot|twitterbot|linkedinbot|headless|lighthouse|pingdom|uptimerobot/i;

function isSafeExternalUrl(raw) {
    if (!raw || typeof raw !== 'string') return false;
    try {
        const parsed = new URL(raw.trim());
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
        return false;
    }
}

async function resolveDriveUrl(supabaseUrl, supabaseKey) {
    const envUrl = (process.env.MEDIA_KIT_DRIVE_URL || '').trim();
    if (isSafeExternalUrl(envUrl)) return envUrl;

    if (!supabaseUrl || !supabaseKey) return null;

    try {
        const endpoint = `${supabaseUrl}/rest/v1/page_content?select=content_tr,content_en,content_el&page_key=eq.venue&section_key=eq.media_kit_drive_url&limit=1`;
        const res = await fetch(endpoint, {
            headers: {
                apikey: supabaseKey,
                Authorization: `Bearer ${supabaseKey}`,
                Accept: 'application/json',
            },
        });
        if (!res.ok) return null;
        const rows = await res.json();
        const row = Array.isArray(rows) ? rows[0] : null;
        const candidate = (row?.content_tr || row?.content_en || row?.content_el || '').trim();
        return isSafeExternalUrl(candidate) ? candidate : null;
    } catch {
        return null;
    }
}

async function logDownload(supabaseUrl, supabaseKey, { kitKey, lang, referrer, userAgent }) {
    if (!supabaseUrl || !supabaseKey) return;
    try {
        await fetch(`${supabaseUrl}/rest/v1/rpc/log_media_kit_download`, {
            method: 'POST',
            headers: {
                apikey: supabaseKey,
                Authorization: `Bearer ${supabaseKey}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                p_kit_key: kitKey,
                p_lang: lang,
                p_referrer: referrer || null,
                p_user_agent: userAgent || null,
            }),
        });
    } catch {
        // Never block the user's redirect if analytics logging fails
    }
}

export async function GET(request) {
    const url = new URL(request.url);
    const lang = (url.searchParams.get('lang') || 'tr').toLowerCase().slice(0, 8);
    const kitKey = (url.searchParams.get('kit') || 'venue_photos').toLowerCase().slice(0, 64);

    const supabaseUrl = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').replace(/\/+$/, '');
    const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '';

    const targetUrl = (await resolveDriveUrl(supabaseUrl, supabaseKey)) || DEFAULT_MEDIA_KIT_DRIVE_URL;

    if (!targetUrl) {
        const fallbackPath = lang === 'en' ? '/en/mekan-kiralama' : lang === 'el' ? '/el/mekan-kiralama' : '/mekan-kiralama';
        return new Response(null, {
            status: 302,
            headers: {
                Location: `${PRODUCTION_SITE_ORIGIN}${fallbackPath}`,
                'Cache-Control': 'no-store',
                'X-Robots-Tag': 'noindex, nofollow',
            },
        });
    }

    const userAgent = request.headers.get('user-agent') || '';
    const referrer = request.headers.get('referer') || '';

    if (!BOT_UA_PATTERN.test(userAgent)) {
        await logDownload(supabaseUrl, supabaseKey, {
            kitKey,
            lang,
            referrer,
            userAgent,
        });
    }

    return new Response(null, {
        status: 302,
        headers: {
            Location: targetUrl,
            'Cache-Control': 'no-store',
            'X-Robots-Tag': 'noindex, nofollow',
        },
    });
}

export async function HEAD() {
    return new Response(null, {
        status: 204,
        headers: {
            'Cache-Control': 'no-store',
            'X-Robots-Tag': 'noindex, nofollow',
        },
    });
}
