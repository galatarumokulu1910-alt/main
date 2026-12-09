import officialEmblemSvgRaw from '../../assets/galata-rum-okulu_logo.svg?raw';
import { VENUE_INFO, PRODUCTION_SITE_ORIGIN } from '../../config/venueInfo';
import type { VenueLocale, VenueSpaceCode } from './types';

/**
 * ============================================================================
 * GALATA RUM OKULU — CENTRALIZED CORPORATE DOCUMENT DESIGN CONFIGURATION
 * ============================================================================
 * Single source of truth for all institutional documents:
 *  - Venue Hire Quote PDF (implemented in GATE 2D)
 *  - Future: Venue Marketing Deck, Booking Confirmation, Technical Dossier,
 *    and Executive Management Reports.
 *
 * Uses EXCLUSIVELY authentic repository brand assets:
 *  - Official 1885 Vector Emblem: `src/assets/galata-rum-okulu_logo.svg`
 *    (NOTE: `public/images/homepage/logo.png` is an outdated placeholder and is NEVER used.)
 *  - Official Design Tokens: `src/styles/variables.css`
 *  - Official Contact & Naming: `src/config/venueInfo.ts`
 *  - Official Architectural Photography: `public/images/venue/*.webp`
 * ============================================================================
 */

export const CORPORATE_DOC_STANDARD_VERSION = 'GRO-DOC-STD-1.0' as const;

export const CORPORATE_BRAND_COLORS = {
    parchmentCream: '#FDFCF8',
    stoneGray: '#F5F0E8',
    brassGold: '#C5A059',
    brassGoldText: '#84642B',
    burnishedGold: '#9A7B3D',
    charcoal: '#1A1A1A',
    ink: '#2C2C2C',
    inscription: '#6B6B6B',
    hairline: '#E6DFD3',
    white: '#FFFFFF',
    draftBg: '#FBF6E9',
    draftBorder: '#C5A059',
    draftText: '#7A5B22',
} as const;

export const CORPORATE_TYPOGRAPHY = {
    /**
     * Playfair Display (TR/EN primary serif from index.html), paired with
     * Cormorant Garamond / Noto Serif for authentic full-glyph Greek (EL) serif support.
     */
    serifStack: "'Playfair Display', 'Cormorant Garamond', 'Noto Serif', Georgia, 'Times New Roman', serif",
    greekSerifStack: "'Cormorant Garamond', 'Noto Serif', Georgia, serif",
    sansStack: "'Manrope', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    googleFontsHref:
        'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,400&family=Manrope:wght@300;400;500;600;700&family=Playfair+Display:ital,wght@0,400;0,600;0,700;1,400&display=swap',
} as const;

export const CORPORATE_IDENTITY = {
    documentStandardVersion: CORPORATE_DOC_STANDARD_VERSION,
    officialEmblemSvg: officialEmblemSvgRaw,
    emblemSourcePath: 'src/assets/galata-rum-okulu_logo.svg',
    establishedLabel: {
        tr: 'KURULUŞ 1885 · KARAKÖY, İSTANBUL',
        en: 'EST. 1885 · KARAKÖY, ISTANBUL',
        el: 'ΙΔΡΥΣΗ 1885 · ΓΑΛΑΤΑΣ, ΚΩΝΣΤΑΝΤΙΝΟΥΠΟΛΗ',
    } as Record<VenueLocale, string>,
    institutionName: VENUE_INFO.institutionName,
    shortName: {
        tr: 'Galata Rum Okulu',
        en: 'Galata Greek School',
        el: 'Αστική Σχολή Γαλατά',
    } as Record<VenueLocale, string>,
    contact: {
        fullAddress: VENUE_INFO.contact.fullAddress,
        streetAddress: VENUE_INFO.contact.streetAddress,
        districtAndCity: VENUE_INFO.contact.districtAndCity,
        phone: VENUE_INFO.contact.displayPhone,
        email: VENUE_INFO.contact.email,
        website: PRODUCTION_SITE_ORIGIN.replace(/^https?:\/\//, ''),
        websiteUrl: PRODUCTION_SITE_ORIGIN,
    },
} as const;

export interface SpaceVisualAsset {
    code: VenueSpaceCode;
    photoPublicPath: string;
    caption: Record<VenueLocale, string>;
    spaceTitle: Record<VenueLocale, string>;
}

/**
 * Real, verified high-resolution architectural photographs from `public/images/venue/`.
 * Zero stock images; zero unverified capacity or ceiling-height claims in captions.
 */
export const SPACE_VISUAL_ASSETS: Record<VenueSpaceCode, SpaceVisualAsset> = {
    L1: {
        code: 'L1',
        photoPublicPath: '/images/venue/kat1-01-buyuk-salon.webp',
        spaceTitle: {
            tr: 'Kat 1 — Çok Amaçlı Büyük Salon & Ana Fuaye',
            en: 'Level 1 — Multipurpose Grand Hall & Main Foyer',
            el: 'Όροφος 1 — Μεγάλη Αίθουσα Πολλαπλών Χρήσεων & Κεντρικό Φουαγιέ',
        },
        caption: {
            tr: 'Kat 1 Çok Amaçlı Büyük Salon — Tarihi çini zemin ve çift katlı galeri hacmi',
            en: 'Level 1 Multipurpose Grand Hall — Historic tiled floor and double-height gallery volume',
            el: 'Όροφος 1, Μεγάλη Αίθουσα — Ιστορικό πλακόστρωτο δάπεδο και διώροφος εκθεσιακός όγκος',
        },
    },
    L2: {
        code: 'L2',
        photoPublicPath: '/images/venue/kat2-01-ust-balkon-buyuk-salon-panorama.webp',
        spaceTitle: {
            tr: 'Kat 2 — Sergi Salonları, Merkez Fuaye & Üst Balkon',
            en: 'Level 2 — Exhibition Halls, Central Foyer & Upper Balcony',
            el: 'Όροφος 2 — Αίθουσες Εκθέσεων, Κεντρικό Φουαγιέ & Εξώστης',
        },
        caption: {
            tr: 'Kat 2 Üst Balkon ve sergi salonları görünümü',
            en: 'Level 2 Upper Balcony overlooking the historic hall and exhibition rooms',
            el: 'Όροφος 2 — Άποψη από τον εξώστη και τις αίθουσες εκθέσεων',
        },
    },
    L3: {
        code: 'L3',
        photoPublicPath: '/images/venue/kat3-02-genis-kose-galeri-salonu.webp',
        spaceTitle: {
            tr: 'Kat 3 — Sergi Salonları & Merkez Fuaye',
            en: 'Level 3 — Exhibition Galleries & Central Foyer',
            el: 'Όροφος 3 — Εκθεσιακές Αίθουσες & Κεντρικό Φουαγιέ',
        },
        caption: {
            tr: 'Kat 3 doğal ışıklı neoklasik sergi galerisi',
            en: 'Level 3 naturally lit neoclassical exhibition gallery',
            el: 'Όροφος 3 — Νεοκλασική εκθεσιακή αίθουσα με φυσικό φωτισμό',
        },
    },
    ALL: {
        code: 'ALL',
        photoPublicPath: '/images/venue/buyout-01-tarihi-ana-merdiven.webp',
        spaceTitle: {
            tr: 'Tüm Etkinlik Katları (Kat 1, Kat 2 ve Kat 3)',
            en: 'All Event Floors (Levels 1, 2 & 3)',
            el: 'Όλοι οι Όροφοι Εκδηλώσεων (1ος, 2ος & 3ος Όροφος)',
        },
        caption: {
            tr: 'Galata Rum Okulu tarihi ana merdiven holü ve üç etkinlik katı bağlantısı',
            en: 'Historic grand staircase connecting Levels 1, 2, and 3 of Galata Greek School',
            el: 'Ιστορικό κεντρικό κλιμακοστάσιο που συνδέει τους τρεις ορόφους εκδηλώσεων',
        },
    },
    MEZZ: {
        code: 'MEZZ',
        photoPublicPath: '/images/venue/asmakat-01-galeri-ek-alan-perspektif.webp',
        spaceTitle: {
            tr: 'Asma Kat — Opsiyonel Ek Galeri Alanı',
            en: 'Mezzanine — Optional Additional Gallery Space',
            el: 'Ημιώροφος — Προαιρετικός Πρόσθετος Εκθεσιακός Χώρος',
        },
        caption: {
            tr: 'Asma Kat tonozlu ek galeri alanı',
            en: 'Vaulted Mezzanine optional gallery space',
            el: 'Θολωτός προαιρετικός χώρος γκαλερί στον Ημιώροφο',
        },
    },
};

/**
 * Selects the most representative real venue photo for a single or multi-floor quote.
 */
export function selectHeroVisualForSpaces(spaceCodes: VenueSpaceCode[]): SpaceVisualAsset {
    if (spaceCodes.includes('ALL') || spaceCodes.length >= 3) {
        return SPACE_VISUAL_ASSETS.ALL;
    }
    if (spaceCodes.includes('L1') && spaceCodes.includes('L2')) {
        return SPACE_VISUAL_ASSETS.L2;
    }
    const primary = spaceCodes[0] || 'L1';
    return SPACE_VISUAL_ASSETS[primary] || SPACE_VISUAL_ASSETS.L1;
}

/**
 * Converts Turkish, Greek, and diacritic characters into a clean ASCII filename slug.
 */
export function sanitizeDocumentFileSlug(raw: string, maxLen = 36): string {
    const greekToLatin: Record<string, string> = {
        α: 'a', β: 'v', γ: 'g', δ: 'd', ε: 'e', ζ: 'z', η: 'i', θ: 'th',
        ι: 'i', κ: 'k', λ: 'l', μ: 'm', ν: 'n', ξ: 'x', ο: 'o', π: 'p',
        ρ: 'r', σ: 's', ς: 's', τ: 't', υ: 'y', φ: 'f', χ: 'ch', ψ: 'ps', ω: 'o',
        ά: 'a', έ: 'e', ή: 'i', ί: 'i', ό: 'o', ύ: 'y', ώ: 'o', ϊ: 'i', ϋ: 'y', ΐ: 'i', ΰ: 'y',
        ç: 'c', ğ: 'g', ı: 'i', İ: 'I', ö: 'o', ş: 's', ü: 'u',
        Ç: 'C', Ğ: 'G', Ö: 'O', Ş: 'S', Ü: 'U',
    };
    const transliterated = String(raw || 'Musteri')
        .split('')
        .map((ch) => {
            if (greekToLatin[ch]) return greekToLatin[ch];
            const lower = ch.toLowerCase();
            if (greekToLatin[lower]) {
                const rep = greekToLatin[lower];
                return ch !== lower ? rep.charAt(0).toUpperCase() + rep.slice(1) : rep;
            }
            return ch;
        })
        .join('')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');

    return (transliterated || 'Musteri').slice(0, maxLen).replace(/_+$/g, '') || 'Musteri';
}

/**
 * Standard institutional Quote PDF filename:
 * `GRO-YYYY-NNNN_Musteri_Adi_Teklif_V01_TR.pdf`
 */
export function buildQuotePdfFileName(
    referenceCode: string,
    customerOrCompanyName: string,
    versionNo: number,
    locale: VenueLocale
): string {
    const refClean = sanitizeDocumentFileSlug(referenceCode || 'GRO-0000-0000', 20).replace(/_/g, '-');
    const nameSlug = sanitizeDocumentFileSlug(customerOrCompanyName || 'Musteri', 34);
    const ver = `V${String(Math.max(1, Math.floor(versionNo || 1))).padStart(2, '0')}`;
    const langTag = locale.toUpperCase();
    return `${refClean}_${nameSlug}_Teklif_${ver}_${langTag}.pdf`;
}

/**
 * Formats an ISO YYYY-MM-DD date cleanly per document locale.
 */
export function formatDocumentDate(isoDate: string | null | undefined, locale: VenueLocale): string {
    if (!isoDate) return '—';
    const clean = isoDate.slice(0, 10);
    const parts = clean.split('-');
    if (parts.length !== 3) return clean;
    const [y, m, d] = parts.map(Number);
    if (!y || !m || !d) return clean;
    const dt = new Date(Date.UTC(y, m - 1, d));
    const intlLocale = locale === 'tr' ? 'tr-TR' : locale === 'el' ? 'el-GR' : 'en-GB';
    return new Intl.DateTimeFormat(intlLocale, {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
    }).format(dt);
}

/**
 * Formats EUR currency consistently per document locale.
 */
export function formatDocumentEur(amount: number, locale: VenueLocale): string {
    const intlLocale = locale === 'en' ? 'en-IE' : locale === 'el' ? 'el-GR' : 'tr-TR';
    const num = new Intl.NumberFormat(intlLocale, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(amount);
    return `€ ${num}`;
}
