/**
 * Dynamic XML Sitemap Merger (`/sitemap.xml` -> `/api/sitemap`).
 *
 * Combines the build-time static `sitemap-static.xml` with any newly published
 * events added via `/admin` in Supabase `past_events` after the last build,
 * cached at the Vercel Edge CDN for 1 hour (`max-age=3600, stale-while-revalidate=86400`).
 */

const PRODUCTION_SITE_ORIGIN = 'https://galatarumokulu.org';

function escapeXml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
}

async function fetchLiveEventSlugs() {
    const supabaseUrl = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').replace(/\/+$/, '');
    const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '';
    if (!supabaseUrl || !supabaseKey) return [];

    const endpoint = `${supabaseUrl}/rest/v1/past_events?select=id,slug,event_date&status=eq.published&order=event_date.desc`;
    const res = await fetch(endpoint, {
        headers: {
            apikey: supabaseKey,
            Authorization: `Bearer ${supabaseKey}`,
            Accept: 'application/json',
        },
    });
    if (!res.ok) {
        throw new Error(`Supabase sitemap query HTTP ${res.status}`);
    }
    const rows = await res.json();
    return Array.isArray(rows) ? rows : [];
}

function buildMissingEventUrlBlocks(missingRows) {
    const todayIso = new Date().toISOString().slice(0, 10);
    const lines = [];

    for (const row of missingRows) {
        const slug = (row.slug && String(row.slug).trim()) || String(row.id);
        if (!slug) continue;
        const lastmod =
            row.event_date && /^\d{4}-\d{2}-\d{2}/.test(String(row.event_date))
                ? String(row.event_date).slice(0, 10)
                : todayIso;

        const trUrl = `${PRODUCTION_SITE_ORIGIN}/gecmis-etkinlikler/${slug}`;
        const enUrl = `${PRODUCTION_SITE_ORIGIN}/en/gecmis-etkinlikler/${slug}`;
        const elUrl = `${PRODUCTION_SITE_ORIGIN}/el/gecmis-etkinlikler/${slug}`;

        for (const loc of [trUrl, enUrl, elUrl]) {
            lines.push('  <url>');
            lines.push(`    <loc>${escapeXml(loc)}</loc>`);
            lines.push(`    <lastmod>${escapeXml(lastmod > todayIso ? todayIso : todayIso)}</lastmod>`);
            lines.push('    <changefreq>monthly</changefreq>');
            lines.push('    <priority>0.6</priority>');
            lines.push(`    <xhtml:link rel="alternate" hreflang="tr" href="${escapeXml(trUrl)}" />`);
            lines.push(`    <xhtml:link rel="alternate" hreflang="en" href="${escapeXml(enUrl)}" />`);
            lines.push(`    <xhtml:link rel="alternate" hreflang="el" href="${escapeXml(elUrl)}" />`);
            lines.push(`    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(trUrl)}" />`);
            lines.push('  </url>');
        }
    }

    return lines.join('\n');
}

async function handleRequest(request, headOnly = false) {
    const url = new URL(request.url);
    try {
        const staticRes = await fetch(`${url.origin}/sitemap-static.xml`);
        if (!staticRes.ok) {
            throw new Error(`Failed to fetch sitemap-static.xml: HTTP ${staticRes.status}`);
        }
        let xml = await staticRes.text();

        try {
            const liveRows = await fetchLiveEventSlugs();
            const missing = liveRows.filter((row) => {
                const slug = (row.slug && String(row.slug).trim()) || String(row.id);
                return slug && !xml.includes(`/gecmis-etkinlikler/${escapeXml(slug)}</loc>`);
            });
            if (missing.length > 0) {
                const extraXml = buildMissingEventUrlBlocks(missing);
                xml = xml.replace('</urlset>', `${extraXml}\n</urlset>`);
            }
        } catch (dbErr) {
            console.error('Dynamic sitemap Supabase merge skipped, serving static base:', dbErr);
        }

        return new Response(headOnly ? null : xml, {
            status: 200,
            headers: {
                'Content-Type': 'application/xml; charset=utf-8',
                'Cache-Control': 'public, max-age=0, must-revalidate',
                'CDN-Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
                'Vercel-CDN-Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
            },
        });
    } catch (err) {
        console.error('Dynamic sitemap handler error:', err);
        return new Response(headOnly ? null : '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>', {
            status: 503,
            headers: {
                'Content-Type': 'application/xml; charset=utf-8',
                'Cache-Control': 'no-store',
            },
        });
    }
}

export async function GET(request) {
    return handleRequest(request, false);
}

export async function HEAD(request) {
    return handleRequest(request, true);
}
