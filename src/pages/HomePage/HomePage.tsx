import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { DoorOpen, DoorClosed } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useCmsContent } from '../../hooks/useCmsContent';
import SEO from '../../components/SEO/SEO';
import homeLatestEventsData from '../../data/homeLatestEvents.json';
import { resolveEventSlug, normalizeEventEditorialFields } from '../../utils/eventSlug';
import { buildInstitutionalJsonLd, VENUE_INFO, normalizeLegacyMediaUrl } from '../../config/venueInfo';
import { decodeHtmlEntities } from '../../utils/decodeHtml';
import { DEFAULT_FACADE_IMAGE, DEFAULT_FACADE_SRCSET, getHeroSlideSrcSet, parseHeroConfig } from '../../config/heroConfig';
import tarihce3Img from '../../assets/images/tarihce3.webp';
import './HomePage.css';

const CURATED_EVENT_TAG_EL: Record<string, string> = {
    'Sanat Sergisi & Bienal': 'Έκθεση Τέχνης & Μπιενάλε',
    'Konferans, Söyleşi & Sempozyum': 'Συνέδριο, Ομιλία & Συμπόσιο',
    'Konferans & Sempozyum': 'Συνέδριο & Συμπόσιο',
    'Kurumsal Etkinlik & Lansman': 'Εταιρική Εκδήλωση & Παρουσίαση',
    'Özel Resepsiyon & Lansman': 'Ιδιωτική Δεξίωση & Παρουσίαση',
    'Performans, Konser & Tiyatro': 'Παράσταση, Συναυλία & Θέατρο',
    'Atölye & Eğitim': 'Εργαστήριο & Εκπαίδευση',
};

interface HomeLatestEvent {
    id: string;
    slug?: string | null;
    cover_image_url?: string | null;
    title_tr?: string | null;
    title_en?: string | null;
    title_el?: string | null;
    event_date?: string | null;
    type_tr?: string | null;
    type_en?: string | null;
    type_el?: string | null;
}

const INITIAL_LATEST_EVENTS: HomeLatestEvent[] = homeLatestEventsData as HomeLatestEvent[];
let cachedLatestEvents: HomeLatestEvent[] | null = null;

export default function HomePage() {
    const { lang, localizePath } = useI18n();
    const l = lang || 'en';
    const cms = useCmsContent('home');

    const rawHeroConfig = cms.get('hero_slides_config', lang, '');
    const heroConfig = useMemo(() => parseHeroConfig(rawHeroConfig), [rawHeroConfig]);
    const facadeImageSrc = heroConfig.facadeImageUrl || DEFAULT_FACADE_IMAGE;
    const facadeImageSrcSet = heroConfig.facadeImageUrl ? undefined : DEFAULT_FACADE_SRCSET;

    const [latestEvents, setLatestEvents] = useState<HomeLatestEvent[]>(() => cachedLatestEvents ?? INITIAL_LATEST_EVENTS);
    const [curatedTitleFn, setCuratedTitleFn] = useState<((slugOrId: string | null | undefined, lang: 'tr' | 'en' | 'el') => string) | null>(null);
    // Hero "door" sequence: facade (closed) → light through the seam (ajar) → interior tour (open)
    const [doorPhase, setDoorPhase] = useState<'closed' | 'ajar' | 'open'>('closed');
    const [interiorIndex, setInteriorIndex] = useState(0);
    const [prevInteriorIndex, setPrevInteriorIndex] = useState<number | null>(null);
    const [manualReplayTick, setManualReplayTick] = useState(0);
    const doorTimers = useRef<number[]>([]);

    const clearDoorTimers = useCallback(() => {
        doorTimers.current.forEach((t) => window.clearTimeout(t));
        doorTimers.current = [];
    }, []);

    // Effective scene duration: if stored config has legacy 6.2s default, stretch to 9.2s for a slower, calmer pan
    const effectiveSlideDurationMs = heroConfig.slideDurationMs <= 6500
        ? heroConfig.slideDurationMs + 3000
        : heroConfig.slideDurationMs;

    useEffect(() => {
        doorTimers.current = [
            window.setTimeout(() => setDoorPhase('ajar'), 1100),
            window.setTimeout(() => setDoorPhase('open'), 2000),
        ];
        return clearDoorTimers;
    }, [clearDoorTimers]);

    // Close onto the main facade image, hold briefly, then reopen onto Scene 01 in a continuous loop
    const closeAndLoopToStart = useCallback(() => {
        clearDoorTimers();
        setDoorPhase('closed');
        doorTimers.current = [
            // Wait 1.85s until the two facade door leaves finish swinging shut before resetting to Scene 01
            window.setTimeout(() => {
                setPrevInteriorIndex(null);
                setInteriorIndex(0);
                setManualReplayTick((t) => t + 1);
            }, 1850),
            // Hold the closed main facade image, then show the warm light seam and swing open again
            window.setTimeout(() => setDoorPhase('ajar'), 4200),
            window.setTimeout(() => setDoorPhase('open'), 5100),
        ];
    }, [clearDoorTimers]);

    // Once doors open, cycle through all interior scenes; after the final scene, close back onto the main facade image and loop
    useEffect(() => {
        if (doorPhase !== 'open' || heroConfig.slides.length === 0) return;
        let leaveCleanupTimer: number | undefined;
        const safeIndex = interiorIndex % heroConfig.slides.length;
        const isLastSlide = safeIndex >= heroConfig.slides.length - 1;

        const timer = window.setTimeout(() => {
            if (isLastSlide) {
                closeAndLoopToStart();
            } else {
                setPrevInteriorIndex(safeIndex);
                setInteriorIndex(safeIndex + 1);
                leaveCleanupTimer = window.setTimeout(() => setPrevInteriorIndex(null), 1850);
            }
        }, effectiveSlideDurationMs);

        return () => {
            window.clearTimeout(timer);
            if (leaveCleanupTimer) window.clearTimeout(leaveCleanupTimer);
        };
    }, [doorPhase, interiorIndex, heroConfig.slides.length, effectiveSlideDurationMs, manualReplayTick, closeAndLoopToStart]);

    const selectScene = (targetIdx: number) => {
        clearDoorTimers();
        if (doorPhase !== 'open') {
            setDoorPhase('open');
        }
        setPrevInteriorIndex(null);
        setInteriorIndex(targetIdx);
        setManualReplayTick((t) => t + 1);
    };

    const toggleDoors = () => {
        if (doorPhase === 'open') {
            closeAndLoopToStart();
        } else {
            clearDoorTimers();
            setPrevInteriorIndex(null);
            setInteriorIndex(0);
            setManualReplayTick((t) => t + 1);
            setDoorPhase('open');
        }
    };

    useEffect(() => {
        if (cachedLatestEvents) return;
        const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
        const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
        if (!supabaseUrl || !supabaseAnonKey) return;

        const controller = new AbortController();
        const fetchLatest = async () => {
            try {
                // Direct public PostgREST fetch bypasses shared supabase.auth session/token refresh locks
                const endpoint = `${supabaseUrl}/rest/v1/past_events?select=id,slug,cover_image_url,title_tr,title_en,title_el,event_date,type_tr,type_en,type_el&status=eq.published&order=event_date.desc&limit=3`;
                const res = await fetch(endpoint, {
                    headers: {
                        apikey: supabaseAnonKey,
                        Authorization: `Bearer ${supabaseAnonKey}`,
                        Accept: 'application/json',
                    },
                    signal: controller.signal,
                });
                if (!res.ok) return;
                const rawData = (await res.json()) as HomeLatestEvent[];
                if (!Array.isArray(rawData) || rawData.length === 0) return;
                const data = rawData.map(normalizeEventEditorialFields);
                cachedLatestEvents = data;
                setLatestEvents((prev) => {
                    const same =
                        prev.length === data.length &&
                        prev.every(
                            (p, i) =>
                                p.id === data[i].id &&
                                p.slug === data[i].slug &&
                                p.title_tr === data[i].title_tr &&
                                p.title_en === data[i].title_en &&
                                p.title_el === data[i].title_el &&
                                p.event_date === data[i].event_date &&
                                p.cover_image_url === data[i].cover_image_url &&
                                p.type_tr === data[i].type_tr &&
                                p.type_en === data[i].type_en &&
                                p.type_el === data[i].type_el
                        );
                    return same ? prev : data;
                });
            } catch {
                // Keep instant bundled snapshot on abort or transient network error
            }
        };
        fetchLatest();
        return () => {
            controller.abort();
        };
    }, []);

    // Lazy-load legacy curated titles only for non-Turkish locales so dbSync & legacy JSON stay out of the homepage entry bundle
    useEffect(() => {
        if (l === 'tr' || curatedTitleFn || latestEvents.length === 0) return;
        let active = true;
        import('../../services/dbSync').then((mod) => {
            if (active && typeof mod.getCuratedEventTitle === 'function') {
                setCuratedTitleFn(() => mod.getCuratedEventTitle);
            }
        }).catch(() => {});
        return () => {
            active = false;
        };
    }, [l, curatedTitleFn, latestEvents.length]);

    const badgeColors = ['--gold', '--clay', '--gold'];

    return (
        <div className="home-page">
            <SEO 
                titleKey="home.title" 
                aiSchema={buildInstitutionalJsonLd(localizePath('/'), l as 'tr' | 'en' | 'el')}
            />
            {/* ══════ HERO — "The Modern Past" (facade doors open onto panning interior halls) ══════ */}
            <header
                className={`hp-hero hp-hero--${doorPhase}`}
                style={{ '--hero-pan-duration': `${effectiveSlideDurationMs + 3200}ms` } as React.CSSProperties}
            >
                {/* Stage: panning interior slides behind, facade split into two door leaves in front */}
                <div className="hp-hero__stage" aria-hidden="true">
                    <div className="hp-hero__interiors">
                        {heroConfig.slides.map((slide, idx) => {
                            const totalSlides = heroConfig.slides.length;
                            const safeIndex = interiorIndex % totalSlides;
                            const nextIndex = totalSlides > 1 ? (safeIndex + 1) % totalSlides : -1;
                            const isActive = idx === safeIndex;
                            const isLeaving = !isActive && prevInteriorIndex !== null && idx === (prevInteriorIndex % totalSlides);
                            const isNext = doorPhase === 'open' && idx === nextIndex;
                            if (!isActive && !isLeaving && !isNext) return null;
                            const slideSrcSet = getHeroSlideSrcSet(slide.src);
                            return (
                                <img
                                    key={`${slide.id || `${slide.src}-${idx}`}-${isActive ? manualReplayTick : 0}`}
                                    className={`hp-hero__hall hp-hero__hall--${slide.panVariant} ${isActive ? 'hp-hero__hall--active' : ''} ${isLeaving ? 'hp-hero__hall--leaving' : ''}`}
                                    src={slide.src}
                                    srcSet={slideSrcSet}
                                    sizes={slideSrcSet ? '100vw' : undefined}
                                    alt=""
                                    decoding="async"
                                    loading={isActive ? 'eager' : 'lazy'}
                                    fetchPriority={isActive ? (doorPhase === 'closed' ? 'auto' : 'high') : 'low'}
                                />
                            );
                        })}
                    </div>
                    <div className="hp-hero__door hp-hero__door--left">
                        <img
                            src={facadeImageSrc}
                            srcSet={facadeImageSrcSet}
                            sizes={facadeImageSrcSet ? '100vw' : undefined}
                            alt=""
                            fetchPriority="high"
                            decoding="async"
                        />
                    </div>
                    <div className="hp-hero__door hp-hero__door--right">
                        <img
                            src={facadeImageSrc}
                            srcSet={facadeImageSrcSet}
                            sizes={facadeImageSrcSet ? '100vw' : undefined}
                            alt=""
                            fetchPriority="high"
                            decoding="async"
                        />
                    </div>
                    <span className="hp-hero__seam" />
                </div>

                {/* Dark gradient overlay */}
                <div className="hp-hero__overlay" aria-hidden="true" />

                {/* Interactive scene selector pill — lets visitors & admins jump directly to any interior scene and replay its pan */}
                {doorPhase === 'open' && heroConfig.slides.length > 1 && (
                    <div className="hp-hero__scenes" role="tablist" aria-label={lang === 'tr' ? 'İç mekân sahneleri' : lang === 'el' ? 'Εσωτερικές σκηνές' : 'Interior scenes'}>
                        {heroConfig.slides.map((slide, idx) => {
                            const safeIndex = interiorIndex % heroConfig.slides.length;
                            const isActive = idx === safeIndex;
                            const slideTitle =
                                lang === 'tr'
                                    ? (slide.label || `Sahne ${idx + 1}`)
                                    : lang === 'el'
                                        ? `Σκηνή ${idx + 1}`
                                        : `Scene ${idx + 1}`;
                            return (
                                <button
                                    key={slide.id || idx}
                                    type="button"
                                    role="tab"
                                    aria-selected={isActive}
                                    title={slideTitle}
                                    onClick={() => selectScene(idx)}
                                    className={`hp-hero__scene-btn ${isActive ? 'hp-hero__scene-btn--active' : ''}`}
                                >
                                    {String(idx + 1).padStart(2, '0')}
                                </button>
                            );
                        })}
                    </div>
                )}

                {/* Facade / hall toggle — lets visitors replay or skip the door sequence */}
                <button
                    type="button"
                    onClick={toggleDoors}
                    className="hp-hero__video-control"
                    aria-pressed={doorPhase === 'open'}
                    aria-label={doorPhase === 'open'
                        ? (lang === 'tr' ? 'Dış cepheyi göster' : lang === 'el' ? 'Εμφάνιση πρόσοψης' : 'Show the facade')
                        : (lang === 'tr' ? 'İç mekânı göster' : lang === 'el' ? 'Εμφάνιση εσωτερικού χώρου' : 'Show the interior')}
                >
                    {doorPhase === 'open' ? <DoorClosed size={18} /> : <DoorOpen size={18} />}
                </button>

                {/* Content layer — z-index: 1 */}
                <div className="hp-hero__content">
                    <h1 className="hp-hero__headline">
                        The Modern Past
                        <span className="sr-only"> — {VENUE_INFO.institutionName[l as 'tr' | 'en' | 'el']}</span>
                    </h1>
                    <p className="hp-hero__tagline">
                        {lang === 'tr' ? 'Tarihi yeniden tanıyın.' : lang === 'el' ? 'Ανακαλύψτε ξανά την ιστορία.' : 'Rediscover history.'}
                    </p>
                    <p className="hp-hero__subtitle">
                        {cms.get('hero_subtitle', lang,
                            lang === 'tr'
                                ? 'Galata\'nın kalbinde 19. yüzyıldan kalma bir simge yapı, şimdi çağdaş sanat ve kültür evi.'
                                : lang === 'el'
                                    ? 'Ένα τοπόσημο του 19ου αιώνα στην καρδιά του Γαλατά, στις μέρες μας χώρος σύγχρονης τέχνης και πολιτισμού.'
                                    : 'A 19th-century landmark in the heart of Galata, now a home for contemporary art and culture.'
                        ).replace(/^(Tarihi yeniden tanıyın\.|Rediscover history\.|Ανακαλύψτε ξανά την ιστορία\.)\s*/i, '')}
                    </p>
                    <div className="hp-hero__ctas">
                        <Link to={localizePath('/mekan-kiralama')} className="hp-hero__cta hp-hero__cta--primary">
                            {lang === 'tr' ? 'Mekan Kiralama' : lang === 'el' ? 'Ενοικίαση Χώρου' : 'Venue Hire'}
                        </Link>
                        <Link to={localizePath('/tarihce')} className="hp-hero__cta hp-hero__cta--secondary">
                            {cms.get('cta_secondary', lang,
                                lang === 'tr' ? 'Hikayemizi Keşfedin' : lang === 'el' ? 'Ανακαλύψτε την Ιστορία μας' : 'Discover Our Story'
                            )}
                        </Link>
                    </div>
                </div>

                {/* Scroll indicator — z-index: 1 */}
                <div className="hp-hero__scroll" aria-hidden="true">
                    <span className="hp-hero__scroll-text">{lang === 'tr' ? 'Kaydır' : lang === 'el' ? 'Κύλιση' : 'Scroll'}</span>
                    <span className="hp-hero__scroll-icon">&#x25BE;</span>
                </div>
            </header>

            {/* ══════ TARIHCE — History Section ══════ */}
            <section className="hp-history">
                <div className="hp-history__inner">
                    <div className="hp-history__text">
                        <div className="hp-history__watermark" aria-hidden="true">1885</div>
                        <h2 className="hp-history__title">
                            {lang === 'tr' ? 'Tarihçe' : lang === 'el' ? 'Ιστορία' : 'History'}
                        </h2>
                        <div className="hp-history__body">
                            <p>
                                {cms.get('history_p1', lang,
                                    lang === 'tr'
                                        ? 'Galata Rum Okulu, Osmanlı İmparatorluğu\'nun modernleşme sürecinde Rum topluluğunun kurduğu eğitim kurumları arasında en önemlilerinden biridir.'
                                        : lang === 'el'
                                            ? 'Η Αστική Σχολή Γαλατά συγκαταλέγεται στα σημαντικότερα εκπαιδευτικά καθιδρύματα που ίδρυσε η ομογένεια κατά την περίοδο του εκσυγχρονισμού της Οθωμανικής Αυτοκρατορίας.'
                                            : 'The Galata Greek School is one of the most important educational institutions established by the Greek community during the modernization process of the Ottoman Empire.'
                                )}
                            </p>
                            <p>
                                {cms.get('history_p2', lang,
                                    lang === 'tr'
                                        ? '2 Haziran 1910 tarihinde açılan okul, mimar Patroklos Kambanakis ve Stavros Hristidis tarafından inşa edilmiştir.'
                                        : lang === 'el'
                                            ? 'Η Σχολή εγκαινιάστηκε στις 2 Ιουνίου 1910. Το κτίριο ανεγέρθηκε σε σχέδια των αρχιτεκτόνων Πατρόκλου Καμπανάκη και Σταύρου Χρηστίδη.'
                                            : 'Opened on June 2, 1910, the school was built by architects Patroklos Kambanakis and Stavros Hristidis.'
                                )}
                            </p>
                            <Link to={localizePath('/tarihce')} className="hp-history__link">
                                {lang === 'tr' ? 'DAHA FAZLA OKU' : lang === 'el' ? 'ΔΙΑΒΑΣΤΕ ΠΕΡΙΣΣΟΤΕΡΑ' : 'READ MORE'}
                                <span className="hp-history__link-arrow">&rarr;</span>
                            </Link>
                        </div>
                    </div>
                    <div className="hp-history__gallery">
                        <div className="hp-history__gallery-col hp-history__gallery-col--offset">
                            <img src="/images/homepage/detail-1.webp" alt={lang === 'tr' ? 'Galata Rum Okulu tarihi neoklasik mimari detayları' : lang === 'el' ? 'Ιστορικές νεοκλασικές αρχιτεκτονικές λεπτομέρειες της Αστικής Σχολής Γαλατά' : 'Galata Greek School Historic Neoclassical Architectural Details'} className="hp-history__photo hp-history__photo--sm" loading="lazy" width="400" height="300" />
                            <img src="/images/homepage/detail-2.webp" alt={lang === 'tr' ? 'Galata Rum Okulu tarihi ana merdiven detayı' : lang === 'el' ? 'Λεπτομέρεια από το ιστορικό κεντρικό κλιμακοστάσιο της Αστικής Σχολής Γαλατά' : 'Galata Greek School Grand Historical Staircase Detail'} className="hp-history__photo hp-history__photo--lg" loading="lazy" width="400" height="500" />
                        </div>
                        <div className="hp-history__gallery-col">
                            <img src="/images/homepage/detail-3.webp" alt={lang === 'tr' ? 'Galata Rum Okulu tarihi etkinlik ve sergi salonu iç mekânı' : lang === 'el' ? 'Εσωτερικός χώρος εκδηλώσεων και εκθέσεων της Αστικής Σχολής Γαλατά' : 'Galata Greek School Heritage Event Space Interior'} className="hp-history__photo hp-history__photo--lg" loading="lazy" width="400" height="500" />
                            <img src="/images/homepage/detail-4.webp" alt={lang === 'tr' ? 'Galata Rum Okulu sergi salonu özgün zemin detayı' : lang === 'el' ? 'Αυθεντικές λεπτομέρειες δαπέδου των εκθεσιακών αιθουσών της Αστικής Σχολής Γαλατά' : 'Galata Greek School Heritage Exhibition Venue Floor Detail'} className="hp-history__photo hp-history__photo--sm" loading="lazy" width="400" height="300" />
                        </div>
                    </div>
                </div>
            </section>

            {/* ══════ SPLIT SECTION — Architecture Statement ══════ */}
            <section className="hp-split">
                <div className="hp-split__image">
                    <img src={tarihce3Img} alt={lang === 'tr' ? 'Galata Rum Okulu tarihi sergi ve kültür merkezi iç mekânı' : lang === 'el' ? 'Ιστορικός εσωτερικός εκθεσιακός χώρος της Αστικής Σχολής Γαλατά' : 'Galata Greek School Historic Exhibition Venue Interior Space'} loading="lazy" width="800" height="600" />
                </div>
                <div className="hp-split__text">
                    <div className="hp-split__divider" />
                    <h2 className="hp-split__headline">
                        {lang === 'tr'
                            ? 'Dönemin neoklasik mimarisiyle İstanbul\'un kalbinde.'
                            : lang === 'el'
                                ? 'Ένα νεοκλασικό τοπόσημο στην καρδιά της Κωνσταντινούπολης.'
                                : 'Neoclassical architecture in the heart of Istanbul.'}
                    </h2>
                    <p className="hp-split__body">
                        {lang === 'tr'
                            ? 'Okul binası 2012 yılında İstanbul Rum Cemaati\'ne iade edilmiştir. Bu tarihten itibaren şehrin kültür ve sanat hayatına kapılarını açarak birçok önemli etkinliğe ev sahipliği yapmaktadır.'
                            : lang === 'el'
                                ? 'Το ιστορικό κτίριο της Σχολής αποδόθηκε εκ νέου στην Ελληνορθόδοξη Κοινότητα της Κωνσταντινούπολης το 2012. Έκτοτε άνοιξε τις πύλες του στην πολιτιστική και καλλιτεχνική ζωή της Πόλης, φιλοξενώντας πλήθος σημαντικών εκδηλώσεων.'
                                : 'The school building was returned to its owners, the Istanbul Greek community, in 2012. Since then, it has opened its doors to the city\'s culture and arts life, hosting many important events.'}
                    </p>
                    <Link to={localizePath('/mekan-kiralama')} className="hp-history__link" style={{ marginTop: 'var(--space-6)', position: 'relative', zIndex: 1 }}>
                        {lang === 'tr' ? 'SALONLARI VE MİMARİYİ KEŞFEDİN' : lang === 'el' ? 'ΕΞΕΡΕΥΝΗΣΤΕ ΤΟΥΣ ΧΩΡΟΥΣ & ΤΗΝ ΑΡΧΙΤΕΚΤΟΝΙΚΗ' : 'EXPLORE THE SPACES & ARCHITECTURE'}
                        <span className="hp-history__link-arrow">&rarr;</span>
                    </Link>
                    <div className="hp-split__watermark" aria-hidden="true">2026</div>
                </div>
            </section>

            {/* ══════ ETKINLIKLER — Events Section ══════ */}
            <section className="hp-events">
                <div className="hp-events__inner">
                    <div className="hp-events__header">
                        <div>
                            <h2 className="hp-events__title">
                                {lang === 'tr' ? 'Etkinlikler' : lang === 'el' ? 'Εκδηλώσεις' : 'Events'}
                            </h2>
                            <p className="hp-events__subtitle">
                                {lang === 'tr' ? 'Sergiler ve kültürel buluşmalar' : lang === 'el' ? 'Εκθέσεις και πολιτιστικές συναντήσεις' : 'Exhibitions and cultural gatherings'}
                            </p>
                        </div>
                        <Link to={localizePath('/gecmis-etkinlikler')} className="hp-events__view-all">
                            {lang === 'tr' ? 'Tümünü Gör' : lang === 'el' ? 'Προβολή Όλων' : 'View All'}
                        </Link>
                    </div>
                    <div className="hp-events__grid">
                        {latestEvents.map((evt, idx) => {
                            const evtSlug = resolveEventSlug(evt);
                            const titleByLang = l === 'tr' ? evt.title_tr : l === 'el' ? evt.title_el : evt.title_en;
                            const typeByLang = l === 'tr' ? evt.type_tr : l === 'el' ? evt.type_el : evt.type_en;
                            const evtTitle = decodeHtmlEntities(
                                (l !== 'tr' && curatedTitleFn
                                    ? curatedTitleFn(evtSlug, l as 'tr' | 'en' | 'el') || curatedTitleFn(evt.id, l as 'tr' | 'en' | 'el')
                                    : '') ||
                                    titleByLang ||
                                    evt.title_en ||
                                    evt.title_tr ||
                                    ''
                            );
                            return (
                            <div key={evt.id}>
                                <Link to={localizePath(`/gecmis-etkinlikler/${evtSlug}`)} className="hp-event-card">
                                    <div className="hp-event-card__image-wrap">
                                        <img
                                            src={normalizeLegacyMediaUrl(evt.cover_image_url) || '/placeholder.png'}
                                            alt={evtTitle}
                                            className="hp-event-card__img"
                                            loading="lazy"
                                            decoding="async"
                                            width="400"
                                            height="300"
                                        />
                                        <div className="hp-event-card__overlay" aria-hidden="true" />
                                        <span className={`hp-event-card__badge hp-event-card__badge${badgeColors[idx % badgeColors.length]}`}>
                                            {(l === 'el' ? CURATED_EVENT_TAG_EL[evt.type_tr || ''] : '') || typeByLang || evt.type_en || ''}
                                        </span>
                                    </div>
                                    <h3 className="hp-event-card__title">
                                        {evtTitle}
                                    </h3>
                                    <p className="hp-event-card__date">
                                        {evt.event_date
                                            ? new Date(evt.event_date).toLocaleDateString(
                                                l === 'tr' ? 'tr-TR' : l === 'el' ? 'el-GR' : 'en-GB',
                                                { day: '2-digit', month: '2-digit', year: 'numeric' }
                                            )
                                            : ''}
                                    </p>
                                </Link>
                            </div>
                            );
                        })}
                    </div>
                </div>
            </section>
        </div>
    );
}
