import { useState, useEffect, useRef } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nContext';
import { fetchPublicSupabaseRows } from '../../utils/publicSupabaseFetch';
import { trackEvent } from '../../utils/analytics';
import {
    getCuratedEventDescription,
    getCuratedEventTitle,
    getPreservedLegacyEvent,
    resolveEventSlug,
    resolveEventIdFromStabilizedSlug,
} from '../../services/dbSync';
import { normalizeEventEditorialFields } from '../../utils/eventSlug';
import { PRODUCTION_SITE_ORIGIN, VENUE_INFO, normalizeLegacyMediaUrl } from '../../config/venueInfo';
import { decodeHtmlEntities } from '../../utils/decodeHtml';
import SEO from '../../components/SEO/SEO';
import Breadcrumbs from '../../components/Breadcrumbs/Breadcrumbs';
import NotFoundPage from '../NotFoundPage/NotFoundPage';
import './EventDetailPage.css';

const CURATED_EVENT_TAG_EL: Record<string, string> = {
    'Sanat Sergisi & Bienal': 'Έκθεση Τέχνης & Μπιενάλε',
    'Konferans, Söyleşi & Sempozyum': 'Συνέδριο, Ομιλία & Συμπόσιο',
    'Konferans & Sempozyum': 'Συνέδριο & Συμπόσιο',
    'Kurumsal Etkinlik & Lansman': 'Εταιρική Εκδήλωση & Παρουσίαση',
    'Özel Resepsiyon & Lansman': 'Ιδιωτική Δεξίωση & Παρουσίαση',
    'Performans, Konser & Tiyatro': 'Παράσταση, Συναυλία & Θέατρο',
    'Atölye & Eğitim': 'Εργαστήριο & Εκπαίδευση',
};

export default function EventDetailPage() {
    const { slug } = useParams();
    const { lang, localizePath } = useI18n();
    const l = lang || 'en';

    const preservedInitial = slug ? getPreservedLegacyEvent(slug) : null;
    const [eventData, setEventData] = useState<any>(preservedInitial);
    const [relatedEvents, setRelatedEvents] = useState<any[]>([]);
    const [loading, setLoading] = useState(!preservedInitial);
    const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
    const trackedViewKeyRef = useRef<string>('');

    useEffect(() => {
        if (!eventData) return;
        const resolvedSlug = resolveEventSlug(eventData);
        const viewKey = `${eventData.id || resolvedSlug}:${l}`;
        if (trackedViewKeyRef.current === viewKey) return;
        trackedViewKeyRef.current = viewKey;
        trackEvent('view_event', {
            event_slug: resolvedSlug,
            event_category: eventData.type_tr || eventData.type_en || 'event',
            page_lang: l,
        });
    }, [eventData, l]);

    useEffect(() => {
        const controller = new AbortController();
        let active = true;

        const fetchEvent = async () => {
            if (!slug) {
                setLoading(false);
                return;
            }
            const preservedMatch = getPreservedLegacyEvent(slug);
            if (preservedMatch) {
                setEventData(preservedMatch);
                setLoading(false);
            } else {
                setLoading(true);
            }

            let matchedRow: any = null;

            try {
                // 1. Direct auth-free lookup by slug (only published events)
                const bySlugRows = await fetchPublicSupabaseRows(
                    'past_events',
                    new URLSearchParams({
                        select: '*',
                        status: 'eq.published',
                        slug: `eq.${slug}`,
                        limit: '1',
                    }),
                    controller.signal
                );
                matchedRow = bySlugRows?.[0] ?? null;

                // 2. Stabilized slug mapping fallback
                if (!matchedRow) {
                    const stabilizedId = resolveEventIdFromStabilizedSlug(slug);
                    if (stabilizedId) {
                        const byStabRows = await fetchPublicSupabaseRows(
                            'past_events',
                            new URLSearchParams({
                                select: '*',
                                status: 'eq.published',
                                id: `eq.${stabilizedId}`,
                                limit: '1',
                            }),
                            controller.signal
                        );
                        matchedRow = byStabRows?.[0] ?? null;
                    }
                }

                // 3. Legacy UUID deep-link fallback
                if (!matchedRow && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slug)) {
                    const byIdRows = await fetchPublicSupabaseRows(
                        'past_events',
                        new URLSearchParams({
                            select: '*',
                            status: 'eq.published',
                            id: `eq.${slug}`,
                            limit: '1',
                        }),
                        controller.signal
                    );
                    matchedRow = byIdRows?.[0] ?? null;
                }
            } catch {
                // Fall back to bundled snapshot if network/abort fails
            }

            if (!active) return;
            const current = matchedRow ?? preservedMatch ?? null;
            setEventData(current);
            setLoading(false);

            if (current) {
                try {
                    const relData = await fetchPublicSupabaseRows(
                        'past_events',
                        new URLSearchParams({
                            select: 'id,slug,title_tr,title_en,title_el,cover_image_url,event_date,type_tr,type_en,type_el,sub_tag',
                            status: 'eq.published',
                            id: `neq.${current.id}`,
                            order: 'event_date.desc',
                            limit: '12',
                        }),
                        controller.signal
                    );

                    if (active && relData && relData.length > 0) {
                        const sameCategory = relData.filter(
                            (r: any) =>
                                (current.sub_tag && r.sub_tag === current.sub_tag) ||
                                (current.type_tr && r.type_tr === current.type_tr)
                        );
                        const picked = (
                            sameCategory.length >= 3
                                ? sameCategory
                                : [...sameCategory, ...relData.filter((r: any) => !sameCategory.includes(r))]
                        ).slice(0, 3);
                        setRelatedEvents(picked);
                    }
                } catch {
                    // Ignore non-critical related events error
                }
            }
        };
        fetchEvent();

        return () => {
            active = false;
            controller.abort();
        };
    }, [slug]);

    const rawGalleryImages: string[] = eventData?.thumbnail_images || eventData?.gallery_urls || [];
    const galleryImages: string[] = rawGalleryImages.map((u) => normalizeLegacyMediaUrl(u)).filter(Boolean);
    const coverImageUrl = normalizeLegacyMediaUrl(eventData?.cover_image_url) || '/placeholder.png';

    useEffect(() => {
        setLightboxIndex(null);
    }, [slug]);

    useEffect(() => {
        if (lightboxIndex === null) return;
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setLightboxIndex(null);
            } else if (e.key === 'ArrowRight' && galleryImages.length > 1) {
                setLightboxIndex((prev) => (prev === null ? null : (prev + 1) % galleryImages.length));
            } else if (e.key === 'ArrowLeft' && galleryImages.length > 1) {
                setLightboxIndex((prev) => (prev === null ? null : (prev - 1 + galleryImages.length) % galleryImages.length));
            }
        };
        document.body.style.overflow = 'hidden';
        window.addEventListener('keydown', handleKeyDown);
        return () => {
            document.body.style.overflow = '';
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [lightboxIndex, galleryImages.length]);

    if (loading) return <div style={{ padding: '80px 20px', textAlign: 'center' }}>{l === 'tr' ? 'Etkinlik detayları yükleniyor…' : l === 'el' ? 'Φόρτωση λεπτομερειών εκδήλωσης…' : 'Loading Event Details…'}</div>;
    if (!eventData) return <NotFoundPage />;

    const normalizedEventData = normalizeEventEditorialFields(eventData);
    const stabilizedSlug = resolveEventSlug(normalizedEventData);
    const curatedTitle = l !== 'tr' ? (getCuratedEventTitle(stabilizedSlug, l) || getCuratedEventTitle(normalizedEventData.id, l)) : '';
    const title = decodeHtmlEntities(curatedTitle || normalizedEventData[`title_${l}`] || normalizedEventData.title_en || normalizedEventData.title_tr || '');
    const localizedDbDesc = l === 'tr' ? normalizedEventData.description_tr : normalizedEventData[`description_${l}`];
    const curatedDesc = getCuratedEventDescription(stabilizedSlug, l) || getCuratedEventDescription(normalizedEventData.id, l);
    const hasNativeTranslation = Boolean((localizedDbDesc && localizedDbDesc.trim()) || (curatedDesc && curatedDesc.trim()));
    const useCuratedTrEditorial =
        l === 'tr' &&
        Boolean(curatedDesc) &&
        typeof localizedDbDesc === 'string' &&
        (localizedDbDesc.includes('9. cu 212 Photography Istanbul') ||
            localizedDbDesc.includes('Martin Parr Short & Sweet sergisi Mavi tarafından desteklenmektedir.') ||
            localizedDbDesc.includes('Galata Rum Okulu Vakfı Kültür Merkezi’nde'));

    const rawDesc = decodeHtmlEntities(
        (l === 'tr' ? (useCuratedTrEditorial ? curatedDesc : localizedDbDesc || curatedDesc) : curatedDesc || localizedDbDesc) ||
            (l !== 'tr' ? normalizedEventData.description_en : '') ||
            normalizedEventData.description_tr ||
            normalizedEventData.description_en ||
            normalizedEventData.description_el ||
            ''
    );
    const isShowingTurkishFallback = l !== 'tr' && !hasNativeTranslation && Boolean(eventData.description_tr);
    const desc =
        l === 'tr' || isShowingTurkishFallback
            ? rawDesc
                  .replace(/İstanbul Ekümenik Rum Patrikhanesi himayesinde/g, 'Patrik Hazretlerinin himayesinde')
                  .replace(/Destekleyenler:\s*\n\s*Ekümenik Patrikhane/g, 'Destekleyenler:\n Patrik Hazretleri')
                  .replace(/Ekümenik Patrik Bartholomeos Hazretleri tarafından/g, 'Patrik Hazretleri tarafından')
                  .replace(
                      /Saygıdeğer\s+Ekümenik\s+Patrik\s+I\.\s*Bartholomeos['’]un|Ekümenik\s+Patrik\s+Hazretleri\s+I\.\s*Bartholomeos['’]un|Ekümenik\s+Patrik\s+I\.\s*Bartholomeos['’]un/g,
                      'Patrik Hazretlerinin'
                  )
                  .replace(/23 Mart 2016 Perşembe/g, '23 Mart 2017 Perşembe')
                  .replace(/30 Nisan 2013 Çarşamba/g, '30 Nisan 2014 Çarşamba')
                  .replace(/”İki Satır Arasında” nın ikincisi 22 Mayıs Perşembe/g, '”İki Satır Arasında” nın üçüncüsü 22 Mayıs Perşembe')
            : rawDesc;

    const category = decodeHtmlEntities(
        (l === 'el' ? CURATED_EVENT_TAG_EL[normalizedEventData.sub_tag || normalizedEventData.type_tr || ''] : '') ||
            normalizedEventData[`type_${l}`] ||
            normalizedEventData.type_en ||
            ''
    );
    const resolvedEventDateIso =
        eventData.id === '3dbe64d6-f936-4ae5-a8e3-3ad2390d6ded' && eventData.event_date === '2016-03-23'
            ? '2017-03-23'
            : eventData.event_date;
    const eventDate = resolvedEventDateIso
        ? new Date(resolvedEventDateIso).toLocaleDateString(l === 'tr' ? 'tr-TR' : l === 'el' ? 'el-GR' : 'en-GB')
        : '';
    const venueName = VENUE_INFO.institutionName[l];

    const seoDescription = hasNativeTranslation && desc
        ? desc.substring(0, 160)
        : l === 'tr'
            ? `${title} — ${venueName} arşiv etkinliği${eventDate ? ` (${eventDate})` : ''}.`
            : l === 'el'
                ? `${title} — Αρχειακή εκδήλωση στην ${venueName}${eventDate ? ` (${eventDate})` : ''}.`
                : `${title} — Archival event hosted at ${venueName}${eventDate ? ` (${eventDate})` : ''}.`;

    // Split description into paragraphs
    const descParagraphs = desc ? desc.split(/\n\n|\n/).filter((p: string) => p.trim()) : [];

    const eventUrl = `${PRODUCTION_SITE_ORIGIN}${localizePath(`/gecmis-etkinlikler/${stabilizedSlug}`)}`;
    const schemaStartDate = resolvedEventDateIso || '';
    const schemaEndDate = eventData.end_date || schemaStartDate;
    const todayIso = new Date().toISOString().slice(0, 10);
    const isPastEvent = Boolean(schemaEndDate && schemaEndDate < todayIso);
    const performerName =
        (typeof eventData.performer === 'string' && eventData.performer.trim()) || venueName;

    return (
        <div className="event-detail-page" style={{ position: 'relative' }}>
            <SEO 
                overrideTitle={title}
                overrideDescription={seoDescription}
                overrideKeywords={l === 'tr' ? `${title}, ${category}, galata rum okulu, etkinlik, istanbul kültür` : l === 'el' ? `${title}, ${category}, αστική σχολή γαλατά, εκδήλωση, Κωνσταντινούπολη πολιτισμός` : `${title}, ${category}, galata greek school, event, istanbul culture`}
                aiSchema={{
                    "@context": "https://schema.org",
                    "@type": "Event",
                    "name": title,
                    "description": seoDescription,
                    "url": eventUrl,
                    "startDate": schemaStartDate,
                    ...(schemaEndDate ? { "endDate": schemaEndDate } : {}),
                    "eventStatus": "https://schema.org/EventScheduled",
                    "eventAttendanceMode": "https://schema.org/OfflineEventAttendanceMode",
                    "image": coverImageUrl.startsWith('/') ? `${PRODUCTION_SITE_ORIGIN}${coverImageUrl}` : coverImageUrl,
                    "location": {
                        "@type": ["Place", "EventVenue"],
                        "name": venueName,
                        "maximumAttendeeCapacity": 850,
                        "address": {
                            "@type": "PostalAddress",
                            "streetAddress": VENUE_INFO.contact.schemaStreetAddress,
                            "addressLocality": VENUE_INFO.contact.addressLocality,
                            "addressRegion": VENUE_INFO.contact.addressRegion,
                            "postalCode": VENUE_INFO.contact.postalCode,
                            "addressCountry": VENUE_INFO.contact.addressCountry
                        }
                    },
                    "performer": {
                        "@type": "PerformingGroup",
                        "name": performerName,
                        "url": PRODUCTION_SITE_ORIGIN
                    },
                    "organizer": {
                        "@type": "Organization",
                        "name": venueName,
                        "url": PRODUCTION_SITE_ORIGIN
                    },
                    "offers": {
                        "@type": "Offer",
                        "url": eventUrl,
                        "price": "0",
                        "priceCurrency": "TRY",
                        "availability": isPastEvent
                            ? "https://schema.org/SoldOut"
                            : "https://schema.org/InStock",
                        ...(schemaStartDate ? { "validFrom": schemaStartDate } : {})
                    }
                }}
            />
            <div className="ed-main">
                <Breadcrumbs items={[
                    { label: { tr: 'Geçmiş Etkinlikler', en: 'Past Events', el: 'Παρελθούσες Εκδηλώσεις' }, to: '/gecmis-etkinlikler' },
                    { label: { tr: title, en: title, el: title } }
                ]} />

                {/* ══════ HEADER CONTENT ══════ */}
                <section className="ed-header">
                    <div className="ed-header__text">
                        <span className="ed-header__badge">{category}</span>
                        <h1 className="ed-header__title">{title}</h1>
                        <p className="ed-header__date">{eventDate}</p>
                    </div>
                </section>

                {/* ══════ HERO IMAGE ══════ */}
                <section className="ed-hero">
                    <img src={coverImageUrl} alt={title} className="ed-hero__img" width="1200" height="675" />
                </section>

                {/* ══════ GALLERY IMAGES ══════ */}
                {galleryImages.length > 0 && (
                    <section className="ed-gallery">
                        {galleryImages.map((url: string, index: number) => (
                            <button
                                key={index}
                                type="button"
                                className="ed-gallery__item"
                                onClick={() => setLightboxIndex(index)}
                                aria-label={
                                    lang === 'tr'
                                        ? `${title} — Fotoğraf ${index + 1} tam ekran görüntüle`
                                        : lang === 'el'
                                          ? `${title} — Προβολή φωτογραφίας ${index + 1} σε πλήρη οθόνη`
                                          : `${title} — View photo ${index + 1} fullscreen`
                                }
                            >
                                <img src={url} alt={`${title} Gallery ${index + 1}`} className="ed-gallery__img" loading="lazy" width="600" height="400" />
                            </button>
                        ))}
                    </section>
                )}

                {/* ══════ FULLSCREEN LIGHTBOX MODAL ══════ */}
                {lightboxIndex !== null && galleryImages[lightboxIndex] && (
                    <div
                        className="ed-lightbox"
                        role="dialog"
                        aria-modal="true"
                        aria-label={`${title} — ${lightboxIndex + 1} / ${galleryImages.length}`}
                        onClick={() => setLightboxIndex(null)}
                    >
                        <button
                            type="button"
                            className="ed-lightbox__close"
                            onClick={() => setLightboxIndex(null)}
                            aria-label={lang === 'tr' ? 'Tam ekranı kapat' : lang === 'el' ? 'Κλείσιμο' : 'Close fullscreen'}
                        >
                            ✕
                        </button>

                        {galleryImages.length > 1 && (
                            <button
                                type="button"
                                className="ed-lightbox__nav ed-lightbox__nav--prev"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setLightboxIndex((lightboxIndex - 1 + galleryImages.length) % galleryImages.length);
                                }}
                                aria-label={lang === 'tr' ? 'Önceki fotoğraf' : lang === 'el' ? 'Προηγούμενη φωτογραφία' : 'Previous photo'}
                            >
                                ‹
                            </button>
                        )}

                        <div className="ed-lightbox__content" onClick={(e) => e.stopPropagation()}>
                            <img
                                src={galleryImages[lightboxIndex]}
                                alt={`${title} — ${lightboxIndex + 1}`}
                                className="ed-lightbox__img"
                            />
                            <div className="ed-lightbox__caption">
                                <span>{title}</span>
                                <span className="ed-lightbox__counter">
                                    {lightboxIndex + 1} / {galleryImages.length}
                                </span>
                            </div>
                        </div>

                        {galleryImages.length > 1 && (
                            <button
                                type="button"
                                className="ed-lightbox__nav ed-lightbox__nav--next"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setLightboxIndex((lightboxIndex + 1) % galleryImages.length);
                                }}
                                aria-label={lang === 'tr' ? 'Sonraki fotoğraf' : lang === 'el' ? 'Επόμενη φωτογραφία' : 'Next photo'}
                            >
                                ›
                            </button>
                        )}
                    </div>
                )}

                {/* ══════ BODY ══════ */}
                <section className="ed-body">
                    <div className="ed-body__content">
                        {isShowingTurkishFallback && (
                            <div
                                role="note"
                                data-testid="event-translation-fallback-notice"
                                style={{
                                    marginBottom: 'var(--space-6, 24px)',
                                    padding: 'var(--space-4, 16px) var(--space-5, 20px)',
                                    borderLeft: '3px solid var(--color-brass-gold, #C5A059)',
                                    backgroundColor: 'rgba(197, 160, 89, 0.08)',
                                    fontSize: 'var(--text-sm, 0.875rem)',
                                    lineHeight: 1.6,
                                    color: 'var(--color-ink)',
                                }}
                            >
                                {l === 'el'
                                    ? 'Σημείωση Αρχείου: Η ελληνική μετάφραση αυτού του αρχειακού κειμένου βρίσκεται υπό επιμέλεια. Παρακάτω παρατίθεται το πρωτότυπο τουρκικό κείμενο τεκμηρίωσης.'
                                    : 'Archival Note: The English translation of this archival event record is currently in editorial preparation. The original Turkish archival text is provided below for reference.'}
                            </div>
                        )}
                        {descParagraphs.length > 0 ? (
                            <div lang={isShowingTurkishFallback ? 'tr' : l}>
                                {descParagraphs.map((paragraph: string, index: number) => (
                                    <p key={index} className="ed-body__text">
                                        {paragraph.trim()}
                                    </p>
                                ))}
                            </div>
                        ) : (
                            <p className="ed-body__text ed-body__text--empty">
                                {lang === 'tr' ? 'Bu etkinlik için henüz açıklama eklenmemiştir.' :
                                    lang === 'el' ? 'Δεν έχει προστεθεί ακόμη περιγραφή για αυτή την εκδήλωση.' :
                                        'No description available for this event yet.'}
                            </p>
                        )}
                    </div>

                    {/* Information Sidebar */}
                    <aside className="ed-sidebar">
                        <div className="ed-sidebar__card">
                            <h2 className="ed-sidebar__title">
                                {lang === 'tr' ? 'Detaylar' : lang === 'el' ? 'Λεπτομέρειες' : 'Details'}
                            </h2>
                            <ul className="ed-sidebar__list">
                                <li className="ed-sidebar__item">
                                    <span className="ed-sidebar__label">{lang === 'tr' ? 'Tarih:' : lang === 'el' ? 'Ημερομηνία:' : 'Date:'}</span>
                                    <span>{eventDate}</span>
                                </li>
                                <li className="ed-sidebar__item">
                                    <span className="ed-sidebar__label">{lang === 'tr' ? 'Mekan:' : lang === 'el' ? 'Χώρος:' : 'Venue:'}</span>
                                    <Link to={localizePath('/mekan-kiralama')} className="ed-sidebar__venue-link">{venueName}</Link>
                                </li>
                                <li className="ed-sidebar__item">
                                    <span className="ed-sidebar__label">{lang === 'tr' ? 'Kategori:' : lang === 'el' ? 'Κατηγορία:' : 'Category:'}</span>
                                    <span>{category}</span>
                                </li>
                            </ul>
                            <div style={{ marginTop: 'var(--space-6)', paddingTop: 'var(--space-4)', borderTop: '1px solid rgba(197, 160, 89, 0.15)', display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
                                <Link
                                    to={localizePath('/bize-ulasin')}
                                    style={{ display: 'inline-flex', justifyContent: 'center', alignItems: 'center', padding: 'var(--space-3) var(--space-5)', backgroundColor: 'var(--color-brass-gold)', color: 'var(--color-white)', borderRadius: 'var(--radius-md)', fontSize: 'var(--text-xs)', fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase' }}
                                >
                                    {lang === 'tr' ? 'Mekan & İletişim' : lang === 'el' ? 'Χώρος & Επικοινωνία' : 'Venue & Inquiry'}
                                </Link>
                                <Link
                                    to={localizePath('/gecmis-etkinlikler')}
                                    style={{ textAlign: 'center', fontSize: 'var(--text-xs)', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--color-brass-gold)' }}
                                >
                                    {lang === 'tr' ? '← Tüm Geçmiş Etkinlikler' : lang === 'el' ? '← Όλες οι Εκδηλώσεις' : '← All Past Events'}
                                </Link>
                            </div>
                        </div>
                    </aside>
                </section>

                {/* ══════ RELATED EXHIBITIONS & EVENTS (Niyet 2 & 3 Internal Linking) ══════ */}
                {relatedEvents.length > 0 && (
                    <section style={{ marginTop: 'var(--space-12)', paddingTop: 'var(--space-10)', borderTop: '1px solid rgba(28, 25, 23, 0.1)' }}>
                        <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.65rem', fontWeight: 500, color: 'var(--color-ink)', marginBottom: 'var(--space-6)' }}>
                            {lang === 'tr' ? 'Benzer Sergi ve Kültür-Sanat Etkinlikleri' : lang === 'el' ? 'Σχετικές Εκθέσεις & Πολιτιστικές Εκδηλώσεις' : 'Related Exhibitions & Cultural Events'}
                        </h2>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: '1.5rem' }}>
                            {relatedEvents.map((rel) => {
                                const relSlug = resolveEventSlug(rel);
                                const relCuratedTitle = l !== 'tr' ? (getCuratedEventTitle(relSlug, l) || getCuratedEventTitle(rel.id, l)) : '';
                                const relTitle = decodeHtmlEntities(relCuratedTitle || rel[`title_${l}`] || rel.title_en || rel.title_tr || '');
                                const relImg = normalizeLegacyMediaUrl(rel.cover_image_url) || '/placeholder.png';
                                const relBadge = decodeHtmlEntities(
                                    (l === 'el' ? CURATED_EVENT_TAG_EL[rel.sub_tag || rel.type_tr || ''] : '') ||
                                        rel[`type_${l}`] ||
                                        rel.type_en ||
                                        rel.sub_tag ||
                                        ''
                                );
                                return (
                                    <Link
                                        key={rel.id}
                                        to={localizePath(`/gecmis-etkinlikler/${relSlug}`)}
                                        style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', border: '1px solid rgba(28, 25, 23, 0.1)', borderRadius: 'var(--radius-md)', overflow: 'hidden', background: 'var(--color-white)' }}
                                    >
                                        <img
                                            src={relImg}
                                            alt={relTitle}
                                            loading="lazy"
                                            width="400"
                                            height="250"
                                            style={{ width: '100%', aspectRatio: '16 / 10', objectFit: 'cover' }}
                                        />
                                        <div style={{ padding: '0 1.15rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                                            {relBadge && (
                                                <span style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--color-brass-gold)' }}>
                                                    {relBadge}
                                                </span>
                                            )}
                                            <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.08rem', fontWeight: 600, color: 'var(--color-ink)', margin: 0, lineHeight: 1.35 }}>
                                                {relTitle}
                                            </h3>
                                        </div>
                                    </Link>
                                );
                            })}
                        </div>
                    </section>
                )}

                {/* ══════ VENUE HIRE CONVERSION CARD (Niyet 2, 3 & 4 Internal Link) ══════ */}
                <section
                    style={{
                        marginTop: 'var(--space-12)',
                        padding: '2rem',
                        borderRadius: 'var(--radius-md)',
                        background: 'var(--color-charcoal)',
                        color: 'var(--color-white)',
                        border: '1px solid rgba(197, 160, 89, 0.35)',
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '1.5rem',
                    }}
                >
                    <div style={{ maxWidth: '58ch' }}>
                        <span style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--color-brass-gold)', marginBottom: '0.4rem' }}>
                            {lang === 'tr' ? 'TARİHİ BİNADA ETKİNLİK & SERGİ KİRALAMA' : lang === 'el' ? 'ΕΝΟΙΚΙΑΣΗ ΧΩΡΟΥ ΓΙΑ ΕΚΘΕΣΕΙΣ & ΕΚΔΗΛΩΣΕΙΣ' : 'HERITAGE VENUE HIRE FOR EXHIBITIONS & EVENTS'}
                        </span>
                        <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.5rem', fontWeight: 500, color: 'var(--color-white)', margin: '0 0 0.5rem' }}>
                            {lang === 'tr'
                                ? 'Sergi, Konferans veya Lansman Projeniz İçin Galata Rum Okulu’nu Kiralayın'
                                : lang === 'el'
                                  ? 'Φιλοξενήστε την Έκθεση, το Συνέδριο ή την Εταιρική Παρουσίασή σας στην Αστική Σχολή Γαλατά'
                                  : 'Host Your Next Exhibition, Conference, or Brand Launch at Galata Greek School'}
                        </h2>
                        <p style={{ margin: 0, fontSize: '0.9375rem', lineHeight: 1.65, color: 'var(--color-archive-beige)' }}>
                            {lang === 'tr'
                                ? '1910 tarihli neoklasik yapımızın 3 etkinlik katında toplam 1.060 m² alan ve 850 kişiye varan kapasiteyle sergi, konferans ve özel davetlerinizi planlayın.'
                                : lang === 'el'
                                  ? 'Σχεδιάστε την έκθεση, το συνέδριο ή την ιδιωτική σας δεξίωση στο νεοκλασικό μας κτίριο του 1910, σε 1.060 m² και 3 ορόφους με χωρητικότητα έως 850 προσκεκλημένους.'
                                  : 'Plan your exhibition, conference, or private reception across 1,060 m² of event space on 3 floors with capacity for up to 850 guests.'}
                        </p>
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.85rem' }}>
                        <Link
                            to={localizePath('/mekan-kiralama')}
                            style={{ padding: '0.85rem 1.5rem', background: 'var(--color-brass-gold)', color: 'var(--color-white)', borderRadius: 'var(--radius-md)', fontSize: '0.85rem', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase' }}
                        >
                            {lang === 'tr' ? 'Kat Planları & Kapasiteler →' : lang === 'el' ? 'Κατόψεις & Χωρητικότητες →' : 'Floor Plans & Capacities →'}
                        </Link>
                        <Link
                            to={localizePath('/bize-ulasin')}
                            style={{ padding: '0.85rem 1.35rem', border: '1px solid rgba(197, 160, 89, 0.5)', color: 'var(--color-white)', borderRadius: 'var(--radius-md)', fontSize: '0.85rem', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase' }}
                        >
                            {lang === 'tr' ? 'Teklif Alın' : lang === 'el' ? 'Ζητήστε Προσφορά' : 'Request Proposal'}
                        </Link>
                    </div>
                </section>
            </div>
        </div>
    );
}
