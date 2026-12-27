/**
 * Dynamic SEO Prerender Fallback for newly published `/admin` events.
 *
 * Routing order on Vercel:
 *   1. Already-prerendered events exist in `dist/[lang/]gecmis-etkinlikler/<slug>/index.html`
 *      and are served directly from Vercel's static Edge filesystem in 0 ms.
 *   2. Brand-new events added via `/admin` (before the next static build) fall through
 *      `vercel.json` rewrites to `/api/event-page?lang=tr|en|el&slug=<slug>`.
 *   3. If a published `past_events` record matches `slug` (or UUID `id`), this function
 *      injects localized `<title>`, `<meta description>`, `canonical`, 4 `hreflang` links,
 *      OpenGraph/Twitter tags, `Event` JSON-LD, and semantic `<main>` into the current
 *      deployment's `/app.html` Vite shell and returns HTTP 200 (CDN-cached).
 *   4. If no published event matches (draft or non-existent URL), it returns `/404.html`
 *      with real HTTP 404 and `X-Robots-Tag: noindex, nofollow` (zero Soft-404s).
 */

const PRODUCTION_SITE_ORIGIN = 'https://galatarumokulu.org';
const DEFAULT_OG_IMAGE = `${PRODUCTION_SITE_ORIGIN}/og-image.jpg`;
const SUPABASE_MEDIA_PREFIX =
    /^https?:\/\/tvloakrlqazcadokliaf\.supabase\.co\/storage\/v1\/object\/public\/media\//i;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const INSTITUTION_NAME = {
    tr: 'Galata Rum Okulu Vakfı - Kültür Merkezi',
    en: 'Galata Greek School Foundation - Cultural Center',
    el: 'Αστική Σχολή Γαλατά – Πολιτιστικό Κέντρο',
};

const BRAND_SHORT = {
    tr: 'Galata Rum Okulu',
    en: 'Galata Greek School',
    el: 'Σχολή Γαλατά',
};

function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function localizeRoute(basePath, lang) {
    if (lang === 'tr') return basePath;
    if (basePath === '/') return `/${lang}`;
    return `/${lang}${basePath}`;
}

function normalizeMediaUrl(rawUrl) {
    if (!rawUrl) return DEFAULT_OG_IMAGE;
    const trimmed = String(rawUrl).trim();
    if (!trimmed) return DEFAULT_OG_IMAGE;
    if (SUPABASE_MEDIA_PREFIX.test(trimmed)) {
        return trimmed.replace(SUPABASE_MEDIA_PREFIX, `${PRODUCTION_SITE_ORIGIN}/supabase-media/`);
    }
    if (/^https?:\/\/(www\.)?galatarumokulu\.org\/img\//i.test(trimmed)) {
        return trimmed.replace(/^https?:\/\/(www\.)?galatarumokulu\.org/i, PRODUCTION_SITE_ORIGIN);
    }
    if (trimmed.startsWith('/')) {
        return `${PRODUCTION_SITE_ORIGIN}${trimmed}`;
    }
    return trimmed;
}

function buildBoundedTitle(rawTitle, lang, yearStr) {
    const suffix = ` | ${BRAND_SHORT[lang]}`;
    const clean = String(rawTitle || '').replace(/\s+/g, ' ').trim();
    let candidate = `${clean}${suffix}`;
    if (candidate.length > 60) {
        const maxBase = 60 - suffix.length - 1;
        const sliced = clean.slice(0, maxBase);
        const lastSpace = sliced.lastIndexOf(' ');
        const trimmedBase = (lastSpace > 14 ? sliced.slice(0, lastSpace) : sliced).replace(/[\s.,;:–—-]+$/, '');
        candidate = `${trimmedBase}…${suffix}`;
    }
    if (candidate.length < 30 && yearStr) {
        candidate = `${clean} (${yearStr})${suffix}`;
    }
    return candidate;
}

function buildBoundedDescription(rawTitle, rawDesc, lang, yearStr) {
    const cleanTitle = String(rawTitle || '').replace(/\s+/g, ' ').trim();
    const cleanBody = String(rawDesc || '').replace(/\s+/g, ' ').trim();
    const prefix =
        lang === 'tr'
            ? `${cleanTitle}${yearStr ? ` (${yearStr})` : ''} — ${INSTITUTION_NAME.tr}: `
            : lang === 'el'
              ? `${cleanTitle}${yearStr ? ` (${yearStr})` : ''} — ${INSTITUTION_NAME.el}: `
              : `${cleanTitle}${yearStr ? ` (${yearStr})` : ''} — ${INSTITUTION_NAME.en}: `;

    let candidate = cleanBody ? `${prefix}${cleanBody}` : prefix.replace(/:\s*$/, '.');
    if (candidate.length < 120) {
        const pad =
            lang === 'tr'
                ? ' İstanbul Karaköy’deki tarihi kültür merkezimizde düzenlenen geçmiş sergi ve etkinlik arşivi kaydı.'
                : lang === 'el'
                  ? ' Αρχειακή καταγραφή πολιτιστικής εκδήλωσης στο ιστορικό κτίριο της Σχολής Γαλατά στην Κωνσταντινούπολη.'
                  : ' Past exhibition and cultural event archive record hosted at our historic venue in Karaköy, Istanbul.';
        candidate = `${candidate}${pad}`;
    }
    if (candidate.length > 160) {
        const sliced = candidate.slice(0, 159);
        const lastSpace = sliced.lastIndexOf(' ');
        candidate = `${(lastSpace > 110 ? sliced.slice(0, lastSpace) : sliced).replace(/[\s.,;:–—-]+$/, '')}…`;
    }
    return candidate;
}

function buildRouteSection(lang) {
    if (lang === 'tr') {
        return `<section>
          <h2>Etkinlik Mekânı ve Sergi Arşivi</h2>
          <p>Bu etkinlik İstanbul Karaköy’deki <a href="/">Galata Rum Okulu Vakfı - Kültür Merkezi</a> bünyesinde düzenlenmiştir. Tüm sergi ve program kayıtları için <a href="/gecmis-etkinlikler">Geçmiş Etkinlikler</a> arşivine göz atabilir veya benzer bir organizasyon için <a href="/mekan-kiralama">Mekan Kiralama</a> sayfamızı inceleyebilirsiniz.</p>
        </section>`;
    }
    if (lang === 'el') {
        return `<section>
          <h2>Χώρος Διεξαγωγής &amp; Αρχείο Εκδηλώσεων</h2>
          <p>Η εκδήλωση φιλοξενήθηκε στην <a href="/el">Αστική Σχολή Γαλατά – Πολιτιστικό Κέντρο</a> στην Κωνσταντινούπολη. Δείτε όλες τις διοργανώσεις στις <a href="/el/gecmis-etkinlikler">Παρελθούσες Εκδηλώσεις</a> ή επισκεφθείτε την <a href="/el/mekan-kiralama">Ενοικίαση Χώρου</a>.</p>
        </section>`;
    }
    return `<section>
      <h2>Event Venue &amp; Exhibition Archive</h2>
      <p>Hosted at the <a href="/en">Galata Greek School Foundation - Cultural Center</a> in Karaköy, Istanbul. Browse our full program history under <a href="/en/gecmis-etkinlikler">Past Events</a> or inquire about hosting an exhibition or conference via <a href="/en/mekan-kiralama">Historic Venue Hire</a>.</p>
    </section>`;
}

function buildSemanticMain({ lang, h1, description, trPath, enPath, elPath, heroImage, extraBodyText }) {
    const navItems = [
        { path: '/', label: { tr: 'Ana Sayfa', en: 'Home', el: 'Αρχική Σελίδα' } },
        { path: '/tarihce', label: { tr: 'Tarihçe / Hakkımızda (About)', en: 'About & History', el: 'Ιστορία & Σχετικά με εμάς (About)' } },
        { path: '/mekan-kiralama', label: { tr: 'Mekan Kiralama', en: 'Historic Venue Hire', el: 'Ενοικίαση Χώρου' } },
        { path: '/gecmis-etkinlikler', label: { tr: 'Geçmiş Etkinlikler', en: 'Past Events', el: 'Παρελθούσες Εκδηλώσεις' } },
        { path: '/ammf', label: { tr: 'AMMF Vakfı', en: 'AMMF Foundation', el: 'Ίδρυμα AMMF' } },
        { path: '/bize-ulasin', label: { tr: 'Bize Ulaşın (Contact)', en: 'Contact Us', el: 'Επικοινωνία' } },
        { path: '/kvkk', label: { tr: 'KVKK', en: 'PDPL (KVKK)', el: 'Προστασία Δεδομένων (KVKK)' } },
        { path: '/gizlilik-politikasi', label: { tr: 'Gizlilik Politikası (Privacy Policy)', en: 'Privacy Policy', el: 'Πολιτική Απορρήτου' } },
        { path: '/cerez-politikasi', label: { tr: 'Çerez Politikası', en: 'Cookie Policy', el: 'Πολιτική Cookies' } },
    ];
    const navLinks = navItems
        .map((item) => `<li><a href="${escapeHtml(localizeRoute(item.path, lang))}">${escapeHtml(item.label[lang])}</a></li>`)
        .join('');
    const navHeading =
        lang === 'tr' ? 'Kurumsal Bağlantılar' : lang === 'el' ? 'Πλοήγηση Ιστοτόπου' : 'Site Navigation';
    const heroImageAlt = `${h1} — ${INSTITUTION_NAME[lang]}`;

    return `<div id="root"><main data-prerender-shell="true" style="position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0;">
      <article>
        <h1>${escapeHtml(h1)}</h1>
        ${heroImage ? `<img src="${escapeHtml(heroImage)}" alt="${escapeHtml(heroImageAlt)}" width="1200" height="675" fetchpriority="high" decoding="async" />` : ''}
        <p>${escapeHtml(description)}</p>
        ${extraBodyText ? `<p>${escapeHtml(extraBodyText)}</p>` : ''}
        ${buildRouteSection(lang)}
        <nav aria-label="${escapeHtml(navHeading)}">
          <h2>${escapeHtml(navHeading)}</h2>
          <ul>${navLinks}</ul>
          <ul>
            <li><a href="${escapeHtml(trPath)}" hreflang="tr">Türkçe</a></li>
            <li><a href="${escapeHtml(enPath)}" hreflang="en">English</a></li>
            <li><a href="${escapeHtml(elPath)}" hreflang="el">Ελληνικά</a></li>
          </ul>
        </nav>
      </article>
    </main></div>`;
}

async function fetchPublishedEvent(slugOrId) {
    const supabaseUrl = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').replace(/\/+$/, '');
    const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '';
    if (!supabaseUrl || !supabaseKey) {
        throw new Error('Supabase credentials are not configured in environment.');
    }

    const selectCols =
        'id,slug,title_tr,title_en,title_el,description_tr,description_en,description_el,event_date,cover_image_url,type_tr,type_en,type_el,status';

    const bySlugUrl = `${supabaseUrl}/rest/v1/past_events?select=${selectCols}&status=eq.published&slug=eq.${encodeURIComponent(slugOrId)}&limit=1`;
    const headers = {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
        Accept: 'application/json',
    };

    const resSlug = await fetch(bySlugUrl, { headers });
    if (!resSlug.ok) {
        throw new Error(`Supabase slug lookup HTTP ${resSlug.status}`);
    }
    const rowsSlug = await resSlug.json();
    if (Array.isArray(rowsSlug) && rowsSlug.length > 0) {
        return rowsSlug[0];
    }

    if (UUID_REGEX.test(slugOrId)) {
        const byIdUrl = `${supabaseUrl}/rest/v1/past_events?select=${selectCols}&status=eq.published&id=eq.${encodeURIComponent(slugOrId)}&limit=1`;
        const resId = await fetch(byIdUrl, { headers });
        if (resId.ok) {
            const rowsId = await resId.json();
            if (Array.isArray(rowsId) && rowsId.length > 0) {
                return rowsId[0];
            }
        }
    }

    return null;
}

async function fetchDeploymentShell(origin, pathName) {
    const res = await fetch(`${origin}${pathName}`);
    if (!res.ok) {
        throw new Error(`Failed to load deployment shell ${pathName}: HTTP ${res.status}`);
    }
    return res.text();
}

function renderEventHtml(rawAppHtml, evt, lang) {
    const cleanTemplate = rawAppHtml
        .replace(
            /<title>[\s\S]*?<meta name="twitter:image"[^>]*>\s*(?:<script type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>)?/i,
            '<title>Galata Rum Okulu Vakfı - Kültür Merkezi</title>'
        )
        .replace(/<div id="root">[\s\S]*?<\/main><\/div>/i, '<div id="root"></div>');

    const slug = (evt.slug && String(evt.slug).trim()) || String(evt.id);
    const basePath = `/gecmis-etkinlikler/${slug}`;
    const canonicalPath = localizeRoute(basePath, lang);
    const trPath = localizeRoute(basePath, 'tr');
    const enPath = localizeRoute(basePath, 'en');
    const elPath = localizeRoute(basePath, 'el');

    const canonicalUrl = `${PRODUCTION_SITE_ORIGIN}${canonicalPath}`;
    const trUrl = `${PRODUCTION_SITE_ORIGIN}${trPath}`;
    const enUrl = `${PRODUCTION_SITE_ORIGIN}${enPath}`;
    const elUrl = `${PRODUCTION_SITE_ORIGIN}${elPath}`;

    const rawTitle =
        (lang === 'tr' ? evt.title_tr : lang === 'el' ? evt.title_el : evt.title_en) ||
        evt.title_en ||
        evt.title_tr ||
        slug;
    const rawDesc =
        (lang === 'tr' ? evt.description_tr : lang === 'el' ? evt.description_el : evt.description_en) ||
        evt.description_en ||
        evt.description_tr ||
        '';
    const yearStr = evt.event_date ? String(evt.event_date).slice(0, 4) : '';

    const fullTitle = buildBoundedTitle(rawTitle, lang, yearStr);
    const desc = buildBoundedDescription(rawTitle, rawDesc, lang, yearStr);
    const normalizedImage = normalizeMediaUrl(evt.cover_image_url);
    const ogLocale = lang === 'tr' ? 'tr_TR' : lang === 'el' ? 'el_GR' : 'en_US';

    const startDate = evt.event_date ? String(evt.event_date).slice(0, 10) : '';
    const todayIso = new Date().toISOString().slice(0, 10);
    const isPastEvent = Boolean(startDate && startDate < todayIso);

    const eventSchema = {
        '@context': 'https://schema.org',
        '@type': 'Event',
        name: rawTitle,
        description: desc,
        url: canonicalUrl,
        ...(startDate ? { startDate, endDate: startDate } : {}),
        eventStatus: 'https://schema.org/EventScheduled',
        eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
        image: normalizedImage,
        location: {
            '@type': ['Place', 'EventVenue'],
            name: INSTITUTION_NAME[lang],
            maximumAttendeeCapacity: 850,
            address: {
                '@type': 'PostalAddress',
                streetAddress: 'Kemankeş Karamustafa Paşa Mh., Kemeraltı Caddesi No:25, Karaköy',
                addressLocality: 'İstanbul',
                addressRegion: 'Beyoğlu',
                postalCode: '34425',
                addressCountry: 'TR',
            },
        },
        performer: {
            '@type': 'PerformingGroup',
            name: INSTITUTION_NAME[lang],
            url: PRODUCTION_SITE_ORIGIN,
        },
        organizer: {
            '@type': 'Organization',
            name: INSTITUTION_NAME[lang],
            url: PRODUCTION_SITE_ORIGIN,
        },
        offers: {
            '@type': 'Offer',
            url: canonicalUrl,
            price: '0',
            priceCurrency: 'TRY',
            availability: isPastEvent ? 'https://schema.org/SoldOut' : 'https://schema.org/InStock',
            ...(startDate ? { validFrom: startDate } : {}),
        },
    };

    const headInjection = [
        `<title>${escapeHtml(fullTitle)}</title>`,
        `<meta name="description" content="${escapeHtml(desc)}" />`,
        `<meta name="robots" content="index, follow" />`,
        `<meta name="prerender-route" content="${escapeHtml(canonicalPath)}" />`,
        `<meta name="prerender-title" content="${escapeHtml(fullTitle)}" />`,
        `<meta name="prerender-description" content="${escapeHtml(desc)}" />`,
        `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
        `<link rel="alternate" hreflang="tr" href="${escapeHtml(trUrl)}" />`,
        `<link rel="alternate" hreflang="en" href="${escapeHtml(enUrl)}" />`,
        `<link rel="alternate" hreflang="el" href="${escapeHtml(elUrl)}" />`,
        `<link rel="alternate" hreflang="x-default" href="${escapeHtml(trUrl)}" />`,
        `<link rel="preload" as="image" href="${escapeHtml(normalizedImage)}" fetchpriority="high" />`,
        `<meta property="og:type" content="website" />`,
        `<meta property="og:site_name" content="${escapeHtml(INSTITUTION_NAME[lang])}" />`,
        `<meta property="og:title" content="${escapeHtml(fullTitle)}" />`,
        `<meta property="og:description" content="${escapeHtml(desc)}" />`,
        `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
        `<meta property="og:image" content="${escapeHtml(normalizedImage)}" />`,
        `<meta property="og:locale" content="${ogLocale}" />`,
        `<meta name="twitter:card" content="summary_large_image" />`,
        `<meta name="twitter:title" content="${escapeHtml(fullTitle)}" />`,
        `<meta name="twitter:description" content="${escapeHtml(desc)}" />`,
        `<meta name="twitter:image" content="${escapeHtml(normalizedImage)}" />`,
        `<script type="application/ld+json" data-prerender-ld="true">${JSON.stringify(eventSchema)}</script>`,
    ].join('\n  ');

    const extraBodyText = rawDesc
        ? `${String(rawDesc).slice(0, 600)} (${slug})`
        : `Event code: ${slug}`;

    let html = cleanTemplate.replace(/<html\s+lang="[^"]*"/i, `<html lang="${lang}"`);
    html = html.replace(/<title>[\s\S]*?<\/title>/i, headInjection);
    html = html.replace(
        '<div id="root"></div>',
        buildSemanticMain({
            lang,
            h1: rawTitle,
            description: desc,
            trPath,
            enPath,
            elPath,
            heroImage: normalizedImage,
            extraBodyText,
        })
    );

    return html;
}

async function handleRequest(request, headOnly = false) {
    const url = new URL(request.url);
    const rawLang = (url.searchParams.get('lang') || 'tr').toLowerCase();
    const lang = rawLang === 'en' || rawLang === 'el' ? rawLang : 'tr';
    const slug = (url.searchParams.get('slug') || '').trim();

    if (!slug) {
        const html404 = headOnly ? null : await fetchDeploymentShell(url.origin, '/404.html').catch(() => 'Not Found');
        return new Response(html404, {
            status: 404,
            headers: {
                'Content-Type': 'text/html; charset=utf-8',
                'X-Robots-Tag': 'noindex, nofollow',
                'Cache-Control': 'public, max-age=0, must-revalidate',
            },
        });
    }

    try {
        const evt = await fetchPublishedEvent(slug);
        if (!evt) {
            const html404 = headOnly
                ? null
                : await fetchDeploymentShell(url.origin, '/404.html').catch(() => '404 — Not Found');
            return new Response(html404, {
                status: 404,
                headers: {
                    'Content-Type': 'text/html; charset=utf-8',
                    'X-Robots-Tag': 'noindex, nofollow',
                    'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=300',
                },
            });
        }

        const appShell = await fetchDeploymentShell(url.origin, '/app.html');
        const renderedHtml = renderEventHtml(appShell, evt, lang);

        return new Response(headOnly ? null : renderedHtml, {
            status: 200,
            headers: {
                'Content-Type': 'text/html; charset=utf-8',
                'Cache-Control': 'public, max-age=0, must-revalidate',
                'CDN-Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
                'Vercel-CDN-Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
            },
        });
    } catch (err) {
        console.error('Dynamic event-page fallback error:', err);
        const appShell = headOnly
            ? null
            : await fetchDeploymentShell(url.origin, '/app.html').catch(() => 'Service temporarily unavailable');
        return new Response(appShell, {
            status: 503,
            headers: {
                'Content-Type': 'text/html; charset=utf-8',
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
