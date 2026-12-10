import {
    buildCorporateQuoteHtml,
    resolveQuoteSnapshot,
    type RenderQuoteHtmlOptions,
} from './quoteDocument';
import type {
    ServiceGroupKey,
    VenueCalendarBlock,
    VenueEmailTemplate,
    VenueLocale,
    VenuePayment,
    VenueQuote,
    VenueQuoteItem,
    VenueRequest,
    VenueRequestChannel,
    VenueRequestStatus,
    VenueSharedDocument,
    VenueSpace,
    VenueSpaceCode,
    VenueSpaceRate,
} from './types';

export const CHANNEL_LABELS_TR: Record<VenueRequestChannel, string> = {
    web_form: 'Web Sitesi',
    email: 'E-posta (Gmail)',
    phone: 'Telefon',
    in_person: 'Yüz Yüze',
    historical_import: 'Geçmiş Kayıt',
};

export const DEFAULT_WEB_INQUIRY_NEXT_ACTION = 'Talebi incele ve ilk yanıtı hazırla.';

/**
 * Computes the next business day (Mon-Fri) in Europe/Istanbul timezone.
 * Mon-Thu -> +1 day; Fri -> +3 days (Mon); Sat -> +2 days (Mon); Sun -> +1 day (Mon).
 * Does not depend on any external holiday API or calendar service.
 */
export function computeNextIstanbulBusinessDay(dateOrIso?: Date | string | null): string {
    const base = dateOrIso ? new Date(dateOrIso) : new Date();
    const safeDate = Number.isNaN(base.getTime()) ? new Date() : base;
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Europe/Istanbul',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).formatToParts(safeDate);

    const year = Number(parts.find((p) => p.type === 'year')?.value);
    const month = Number(parts.find((p) => p.type === 'month')?.value);
    const day = Number(parts.find((p) => p.type === 'day')?.value);

    // Construct UTC midnight for the Istanbul calendar date to perform safe calendar arithmetic
    const utcMidnight = new Date(Date.UTC(year, month - 1, day));
    const dow = utcMidnight.getUTCDay(); // 0=Sun, 1=Mon, ..., 5=Fri, 6=Sat
    const addDays = dow === 5 ? 3 : dow === 6 ? 2 : 1;
    utcMidnight.setUTCDate(utcMidnight.getUTCDate() + addDays);

    const y = utcMidnight.getUTCFullYear();
    const m = String(utcMidnight.getUTCMonth() + 1).padStart(2, '0');
    const d = String(utcMidnight.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

export const STATUS_LABELS_TR: Record<VenueRequestStatus, { label: string; bg: string; color: string }> = {
    new: { label: 'Yeni Talep', bg: '#fef3c7', color: '#92400e' },
    waiting_info: { label: 'Bilgi Bekleniyor', bg: '#e0f2fe', color: '#075985' },
    in_review: { label: 'Değerlendirmede', bg: '#dbeafe', color: '#1e40af' },
    concept_approved: { label: 'Konsept Uygun', bg: '#dcfce7', color: '#166534' },
    quote_preparing: { label: 'Teklif Hazırlanıyor', bg: '#ede9fe', color: '#5b21b6' },
    quote_sent: { label: 'Teklif Gönderildi', bg: '#f3e8ff', color: '#6b21a8' },
    awaiting_deposit: { label: 'Ön Ödeme Bekleniyor', bg: '#ffedd5', color: '#9a3412' },
    confirmed: { label: 'Kesin Rezervasyon', bg: '#d1fae5', color: '#065f46' },
    completed: { label: 'Tamamlandı', bg: '#e5e7eb', color: '#374151' },
    rejected: { label: 'Olumsuz / Uygun Değil', bg: '#fee2e2', color: '#991b1b' },
    cancelled: { label: 'İptal', bg: '#fee2e2', color: '#991b1b' },
    archived: { label: 'Arşiv', bg: '#f3f4f6', color: '#4b5563' },
};

export const SERVICE_GROUP_LABELS_TR: Record<ServiceGroupKey, string> = {
    energy_tech: 'Enerji ve Teknik Altyapı',
    extra_security: 'Ek Güvenlik',
    cleaning: 'Temizlik',
    other: 'Diğer Hizmetler',
};

export const SPACE_CODE_SHORT_TR: Record<VenueSpaceCode, string> = {
    L1: 'Kat 1 — Büyük Salon & Fuaye',
    L2: 'Kat 2 — 3 Sergi Salonu & Balkon',
    L3: 'Kat 3 — 9 Sergi Salonu & Fuaye',
    ALL: 'Tüm Etkinlik Katları (Kat 1+2+3)',
    MEZZ: 'Asma Kat (Opsiyonel Ek Alan)',
};

export const SPACE_CODE_COMPACT_TR: Record<VenueSpaceCode, string> = {
    L1: '1. Kat (Büyük Salon)',
    L2: '2. Kat (Sergi Salonları)',
    L3: '3. Kat (9 Sergi Salonu)',
    ALL: 'Tüm Katlar (1–3. Kat)',
    MEZZ: 'Asma Kat',
};

export function formatSpacesTr(codes: VenueSpaceCode[], emptyLabel = 'Alan belirlenmedi'): string {
    if (!codes || codes.length === 0) return emptyLabel;
    return codes.map((c) => SPACE_CODE_COMPACT_TR[c] || c).join(' + ');
}

export const ACTIVITY_ACTION_LABELS_TR: Record<string, string> = {
    request_created: 'Yeni Talep Oluşturuldu',
    request_updated: 'Talep Bilgisi Güncellendi',
    web_inquiry_imported: 'Web Başvurusundan Aktarıldı',
    approved_backfill_imported: 'Onaylı Web Başvurusu Aktarıldı',
    correspondence_logged: 'Yazışma Kaydedildi',
    quote_created: 'Fiyat Teklifi Oluşturuldu',
    quote_status_updated: 'Teklif Durumu Güncellendi',
    quote_pdf_uploaded: 'Teklif PDF Yüklendi',
    payment_recorded: 'TL Tahsilat Kaydedildi',
    calendar_block_saved: 'Takvim Bloğu Kaydedildi',
    calendar_block_deleted: 'Takvim Bloğu Kaldırıldı',
    file_uploaded: 'Belge Yüklendi',
};

export const FILE_CATEGORY_LABELS_TR: Record<string, string> = {
    concept: 'Konsept Dosyası',
    quote: 'Teklif',
    contract: 'Sözleşme',
    technical: 'Teknik Dosya',
    payment_receipt: 'Ödeme Dekontu',
    other: 'Diğer Belge',
};

export const QUOTE_STATUS_LABELS_TR: Record<VenueQuote['status'], { label: string; bg: string; color: string }> = {
    draft: { label: 'Taslak', bg: '#fef3c7', color: '#92400e' },
    sent: { label: 'Gönderildi', bg: '#dbeafe', color: '#1e40af' },
    accepted: { label: 'Kabul Edildi', bg: '#d1fae5', color: '#065f46' },
    rejected: { label: 'Reddedildi', bg: '#fee2e2', color: '#991b1b' },
    superseded: { label: 'Eski Sürüm', bg: '#f3f4f6', color: '#4b5563' },
};

export const ATTACHMENT_LABELS_TR: Record<string, string> = {
    quote_pdf: 'Teklif PDF Belgesi (.pdf)',
    marketing_deck: 'Kurumsal Tanıtım Kataloğu (Marketing Deck PDF)',
    corporate_marketing_deck: 'Kurumsal Tanıtım Kataloğu (Marketing Deck PDF)',
    floor_plans: 'Kat Planları',
    contract_draft: 'Sözleşme Taslağı',
    payment_instructions: 'Ödeme Bilgilendirmesi',
    event_checklist: 'Etkinlik Hazırlık Listesi',
};

export const MARKETING_DECK_KEYS_BY_LOCALE: Record<VenueLocale, string> = {
    tr: 'corporate_marketing_deck_tr',
    en: 'corporate_marketing_deck_en',
    el: 'corporate_marketing_deck_el',
};

export const MARKETING_DECK_META_BY_LOCALE: Record<
    VenueLocale,
    {
        doc_key: string;
        languageLabel: string;
        shortLabel: string;
        defaultTitle: string;
        defaultDescription: string;
    }
> = {
    tr: {
        doc_key: 'corporate_marketing_deck_tr',
        languageLabel: 'Türkçe (TR)',
        shortLabel: 'TR',
        defaultTitle: 'Kurumsal Mekân Kataloğu — Türkçe (TR)',
        defaultDescription: 'Türkçe (TR) E01 ve E02 yazışmalarında otomatik seçilen kurumsal katalog PDF dosyası.',
    },
    en: {
        doc_key: 'corporate_marketing_deck_en',
        languageLabel: 'İngilizce (EN)',
        shortLabel: 'EN',
        defaultTitle: 'Kurumsal Mekân Kataloğu — İngilizce (EN)',
        defaultDescription: 'İngilizce (EN) E01 ve E02 yazışmalarında otomatik seçilen kurumsal katalog PDF dosyası.',
    },
    el: {
        doc_key: 'corporate_marketing_deck_el',
        languageLabel: 'Yunanca (EL)',
        shortLabel: 'EL',
        defaultTitle: 'Kurumsal Mekân Kataloğu — Yunanca (EL)',
        defaultDescription: 'Yunanca (EL) E01 ve E02 yazışmalarında otomatik seçilen kurumsal katalog PDF dosyası.',
    },
};

/**
 * Resolves the Marketing Deck PDF strictly for the selected email language.
 * NEVER falls back silently to another language or legacy unlocalized key.
 * Returns null if the matching language PDF is not uploaded / linked yet.
 */
export function getMarketingDeckForLocale(
    sharedDocuments: VenueSharedDocument[],
    locale: VenueLocale
): VenueSharedDocument | null {
    const key = MARKETING_DECK_KEYS_BY_LOCALE[locale];
    const match = sharedDocuments.find((d) => d.doc_key === key);
    if (!match) return null;
    if (!match.storage_path && !match.external_url) return null;
    return match;
}

export function doesTemplateRequireMarketingDeck(template: VenueEmailTemplate | undefined): boolean {
    if (!template) return false;
    if (template.code === 'E01' || template.code === 'E02') return true;
    return template.required_attachments.some(
        (att) => att === 'marketing_deck' || att === 'corporate_marketing_deck'
    );
}

export function formatAttachmentLabelTr(key: string): string {
    return ATTACHMENT_LABELS_TR[key] || key;
}

/**
 * Formats ISO YYYY-MM-DD (or ISO timestamp) into Turkish DD.MM.YYYY display format.
 * Database storage and `<input type="date">` remain canonical ISO YYYY-MM-DD.
 */
export function formatDateTr(isoDate: string | null | undefined): string {
    if (!isoDate) return '—';
    const clean = isoDate.slice(0, 10);
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clean);
    if (!m) return clean;
    return `${m[3]}.${m[2]}.${m[1]}`;
}

/**
 * Formats ISO timestamp into Turkish DD.MM.YYYY HH:mm display format.
 */
export function formatDateTimeTr(isoDateTime: string | null | undefined): string {
    if (!isoDateTime) return '—';
    const d = formatDateTr(isoDateTime.slice(0, 10));
    const timePart = isoDateTime.length >= 16 ? isoDateTime.slice(11, 16) : '';
    return timePart ? `${d} ${timePart}` : d;
}

export interface BinaryPdfValidationResult {
    ok: boolean;
    error?: string;
    sha256?: string;
    sizeBytes?: number;
}

/**
 * Validates that an uploaded file is a genuine binary PDF (`application/pdf` + `%PDF-` magic header)
 * and computes its cryptographic SHA-256 hex digest using native Web Crypto API.
 */
export async function validateAndHashBinaryPdf(
    bytes: Uint8Array,
    mimeType: string | null | undefined,
    fileName: string | null | undefined
): Promise<BinaryPdfValidationResult> {
    if (!bytes || bytes.byteLength < 8) {
        return { ok: false, error: 'Dosya boş veya geçersiz PDF boyutunda.' };
    }
    if (bytes.byteLength > 25 * 1024 * 1024) {
        return { ok: false, error: 'PDF dosya boyutu en fazla 25 MB olabilir.' };
    }
    const lowerName = String(fileName || '').toLowerCase();
    const lowerMime = String(mimeType || '').toLowerCase();
    if (!lowerName.endsWith('.pdf')) {
        return { ok: false, error: 'Yalnızca .pdf uzantılı gerçek PDF dosyaları yüklenebilir.' };
    }
    if (lowerMime && lowerMime !== 'application/pdf') {
        return {
            ok: false,
            error: `Geçersiz MIME türü (${mimeType}). Yalnızca application/pdf kabul edilir.`,
        };
    }
    // Check `%PDF-` magic header bytes (0x25 0x50 0x44 0x46 0x2D)
    const isPdfHeader =
        bytes[0] === 0x25 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x44 &&
        bytes[3] === 0x46 &&
        bytes[4] === 0x2d;
    if (!isPdfHeader) {
        return {
            ok: false,
            error: 'Dosya içeriği geçerli bir binary PDF (%PDF-) başlığı taşımıyor. HTML veya yeniden adlandırılmış dosyalar reddedilir.',
        };
    }

    const subtle = globalThis.crypto?.subtle;
    if (!subtle) {
        return { ok: false, error: 'SHA-256 doğrulama için Web Crypto API kullanılamıyor.' };
    }
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const digest = await subtle.digest('SHA-256', copy.buffer);
    const sha256 = Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');

    return { ok: true, sha256, sizeBytes: bytes.byteLength };
}

/**
 * OD-04 Backward-compatible normalizer:
 * Maps both canonical keys (`level1`..`level4`, `L1`..`MEZZ`) and legacy localized
 * TR/EN/EL labels stored by older ConciergePage submissions into `VenueSpaceCode[]`.
 */
function mapSinglePreferredLevel(raw: string): VenueSpaceCode | null {
    const s = String(raw || '')
        .trim()
        .toLowerCase()
        .replace(/i\u0307/g, 'i');
    if (!s) return null;

    if (
        s === 'all' ||
        s === 'level4' ||
        s.includes('1+2+3') ||
        s.includes('1, 2 ve 3') ||
        s.includes('1, 2 & 3') ||
        s.includes('tüm etkinlik') ||
        s.includes('tum etkinlik') ||
        s.includes('tüm bina') ||
        s.includes('tum bina') ||
        s.includes('all event') ||
        s.includes('buyout') ||
        s.includes('όλοι οι όροφοι') ||
        s.includes('ολόκληρο') ||
        s.includes('1.060') ||
        s.includes('1,060')
    ) {
        return 'ALL';
    }
    if (s === 'mezz' || s.includes('asma kat') || s.includes('mezzanine') || s.includes('ημιώροφος')) {
        return 'MEZZ';
    }
    if (
        s === 'l1' ||
        s === 'level1' ||
        s.startsWith('kat 1') ||
        s.startsWith('level 1') ||
        s.startsWith('όροφος 1') ||
        s.includes('1ος όροφος') ||
        s.includes('büyük salon') ||
        s.includes('buyuk salon') ||
        s.includes('grand hall') ||
        s.includes('grand multipurpose') ||
        s.includes('μεγάλη αίθουσα') ||
        s.includes('227')
    ) {
        return 'L1';
    }
    if (
        s === 'l2' ||
        s === 'level2' ||
        s.startsWith('kat 2') ||
        s.startsWith('level 2') ||
        s.startsWith('όροφος 2') ||
        s.includes('2ος όροφος') ||
        s.includes('275')
    ) {
        return 'L2';
    }
    if (
        s === 'l3' ||
        s === 'level3' ||
        s.startsWith('kat 3') ||
        s.startsWith('level 3') ||
        s.startsWith('όροφος 3') ||
        s.includes('3ος όροφος') ||
        s.includes('458')
    ) {
        return 'L3';
    }
    return null;
}

export function normalizePreferredLevelsToSpaceCodes(rawLevels: string[] | null | undefined): VenueSpaceCode[] {
    if (!Array.isArray(rawLevels) || rawLevels.length === 0) return [];
    const result = new Set<VenueSpaceCode>();

    for (const raw of rawLevels) {
        const mapped = mapSinglePreferredLevel(raw);
        if (mapped) result.add(mapped);
    }

    return Array.from(result);
}

/**
 * Returns any non-empty preferred_levels entries that could not be mapped to a canonical VenueSpaceCode
 * so original applicant text is never silently dropped.
 */
export function extractUnmappedPreferredLevels(rawLevels: string[] | null | undefined): string[] {
    if (!Array.isArray(rawLevels) || rawLevels.length === 0) return [];
    const unmapped = new Set<string>();
    for (const raw of rawLevels) {
        const cleaned = String(raw || '').trim();
        if (!cleaned) continue;
        if (!mapSinglePreferredLevel(cleaned)) {
            unmapped.add(cleaned);
        }
    }
    return Array.from(unmapped);
}

/**
 * Generates an inclusive calendar day count between two YYYY-MM-DD dates.
 */
export function inclusiveDaysBetween(startDate: string | null | undefined, endDate: string | null | undefined): number {
    if (!startDate) return 0;
    const s = new Date(`${startDate}T00:00:00Z`);
    const e = new Date(`${(endDate || startDate)}T00:00:00Z`);
    if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e < s) return 0;
    return Math.round((e.getTime() - s.getTime()) / 86400000) + 1;
}

export interface QuoteServiceDraftInput {
    service_group: ServiceGroupKey;
    label: string;
    description?: string;
    amount_eur: number;
}

export interface QuoteCalculationInput {
    selectedSpaceCodes: VenueSpaceCode[];
    eventDays: number;
    setupDays: number;
    teardownDays: number;
    rates: VenueSpaceRate[];
    customDailyRatesBySpace?: Partial<Record<VenueSpaceCode, number>>;
    customRateReason?: string;
    services: QuoteServiceDraftInput[];
}

export interface QuoteCalculationResult {
    ok: boolean;
    error?: string;
    usesCustomRate: boolean;
    includedSetupDays: number;
    includedTeardownDays: number;
    extraDayRatePct: number;
    spaceSubtotalEur: number;
    extraDaysSubtotalEur: number;
    servicesSubtotalEur: number;
    totalEur: number;
    items: Omit<VenueQuoteItem, 'id' | 'quote_id'>[];
}

/**
 * Pure EUR quote calculation engine:
 * - Daily model; 1 setup + 1 teardown included; extra setup/teardown = 50% daily rate; event day = 100% daily rate.
 * - Multi-floor support (each selected floor uses its standard tariff or authorized positive custom daily rate).
 * - Zero-price quote creation strictly blocked when tariff is undefined and no positive custom rate is supplied.
 */
export function calculateEurQuote(input: QuoteCalculationInput): QuoteCalculationResult {
    const spaces = Array.from(new Set(input.selectedSpaceCodes));
    if (spaces.length === 0) {
        return {
            ok: false,
            error: 'Teklif hesaplamak için en az bir kiralanabilir alan seçilmelidir.',
            usesCustomRate: false,
            includedSetupDays: 1,
            includedTeardownDays: 1,
            extraDayRatePct: 50,
            spaceSubtotalEur: 0,
            extraDaysSubtotalEur: 0,
            servicesSubtotalEur: 0,
            totalEur: 0,
            items: [],
        };
    }

    const eventDays = Math.max(0, Math.floor(Number(input.eventDays) || 0));
    const setupDays = Math.max(0, Math.floor(Number(input.setupDays) || 0));
    const teardownDays = Math.max(0, Math.floor(Number(input.teardownDays) || 0));

    if (eventDays < 1) {
        return {
            ok: false,
            error: 'Etkinlik gün sayısı en az 1 olmalıdır.',
            usesCustomRate: false,
            includedSetupDays: 1,
            includedTeardownDays: 1,
            extraDayRatePct: 50,
            spaceSubtotalEur: 0,
            extraDaysSubtotalEur: 0,
            servicesSubtotalEur: 0,
            totalEur: 0,
            items: [],
        };
    }

    const rateBySpace = new Map<VenueSpaceCode, VenueSpaceRate>();
    for (const r of input.rates) {
        rateBySpace.set(r.space_code, r);
    }

    const items: Omit<VenueQuoteItem, 'id' | 'quote_id'>[] = [];
    let spaceSubtotalEur = 0;
    let extraDaysSubtotalEur = 0;
    let usesCustomRate = false;
    let order = 1;

    const firstRate = rateBySpace.get(spaces[0]);
    const includedSetupDays = firstRate?.included_setup_days ?? 1;
    const includedTeardownDays = firstRate?.included_teardown_days ?? 1;
    const extraDayRatePct = firstRate?.extra_day_rate_pct ?? 50;

    const extraSetupDays = Math.max(0, setupDays - includedSetupDays);
    const extraTeardownDays = Math.max(0, teardownDays - includedTeardownDays);
    const totalExtraDays = extraSetupDays + extraTeardownDays;

    for (const code of spaces) {
        const stdRate = rateBySpace.get(code)?.daily_rate_eur ?? null;
        const customRateRaw = input.customDailyRatesBySpace?.[code];
        const customRate = customRateRaw !== undefined && Number.isFinite(Number(customRateRaw)) ? Number(customRateRaw) : null;

        let effectiveDailyRate: number | null = null;
        let isCustom = false;

        if (customRate !== null && customRate > 0) {
            effectiveDailyRate = customRate;
            isCustom = stdRate === null || customRate !== stdRate;
        } else if (stdRate !== null && stdRate > 0) {
            effectiveDailyRate = stdRate;
        }

        if (effectiveDailyRate === null || effectiveDailyRate <= 0) {
            return {
                ok: false,
                error: `${SPACE_CODE_COMPACT_TR[code]} için standart günlük kira tarifesi henüz girilmemiş. Teklif oluşturmak için aşağıda bu teklife özel günlük kira bedelini (EUR) yazın veya Tanımlamalar bölümünden standart tarife belirleyin.`,
                usesCustomRate: false,
                includedSetupDays,
                includedTeardownDays,
                extraDayRatePct,
                spaceSubtotalEur: 0,
                extraDaysSubtotalEur: 0,
                servicesSubtotalEur: 0,
                totalEur: 0,
                items: [],
            };
        }

        if (isCustom) usesCustomRate = true;

        const eventLineTotal = Number((effectiveDailyRate * eventDays).toFixed(2));
        spaceSubtotalEur = Number((spaceSubtotalEur + eventLineTotal).toFixed(2));

        items.push({
            item_type: 'space_event_days',
            service_group: null,
            space_code: code,
            label: `${SPACE_CODE_SHORT_TR[code]} — Etkinlik Günleri`,
            description: `${eventDays} gün × ${effectiveDailyRate.toFixed(2)} € (${includedSetupDays} kurulum + ${includedTeardownDays} söküm günü dahil)${isCustom ? ' [Özel Günlük Fiyat]' : ''}`,
            quantity: eventDays,
            unit_price_eur: effectiveDailyRate,
            line_total_eur: eventLineTotal,
            display_order: order++,
        });

        if (totalExtraDays > 0) {
            const extraUnitRate = Number(((effectiveDailyRate * extraDayRatePct) / 100).toFixed(2));
            const extraLineTotal = Number((extraUnitRate * totalExtraDays).toFixed(2));
            extraDaysSubtotalEur = Number((extraDaysSubtotalEur + extraLineTotal).toFixed(2));

            items.push({
                item_type: 'space_extra_days',
                service_group: null,
                space_code: code,
                label: `${SPACE_CODE_SHORT_TR[code]} — İlave Kurulum/Söküm (%${extraDayRatePct})`,
                description: `${extraSetupDays} ilave kurulum + ${extraTeardownDays} ilave söküm günü`,
                quantity: totalExtraDays,
                unit_price_eur: extraUnitRate,
                line_total_eur: extraLineTotal,
                display_order: order++,
            });
        }
    }

    if (usesCustomRate && (!input.customRateReason || input.customRateReason.trim().length < 3)) {
        return {
            ok: false,
            error: 'Özel günlük fiyat kullanıldığında kısa bir gerekçe notu girilmesi zorunludur.',
            usesCustomRate: true,
            includedSetupDays,
            includedTeardownDays,
            extraDayRatePct,
            spaceSubtotalEur: 0,
            extraDaysSubtotalEur: 0,
            servicesSubtotalEur: 0,
            totalEur: 0,
            items: [],
        };
    }

    let servicesSubtotalEur = 0;
    for (const svc of input.services) {
        const amt = Number(svc.amount_eur);
        if (!Number.isFinite(amt) || amt < 0) {
            return {
                ok: false,
                error: `${SERVICE_GROUP_LABELS_TR[svc.service_group]} için geçersiz tutar girildi.`,
                usesCustomRate,
                includedSetupDays,
                includedTeardownDays,
                extraDayRatePct,
                spaceSubtotalEur: 0,
                extraDaysSubtotalEur: 0,
                servicesSubtotalEur: 0,
                totalEur: 0,
                items: [],
            };
        }
        if (amt === 0) continue;
        const cleanAmt = Number(amt.toFixed(2));
        servicesSubtotalEur = Number((servicesSubtotalEur + cleanAmt).toFixed(2));
        items.push({
            item_type: 'service',
            service_group: svc.service_group,
            space_code: null,
            label: svc.label?.trim() || SERVICE_GROUP_LABELS_TR[svc.service_group],
            description: svc.description?.trim() || null,
            quantity: 1,
            unit_price_eur: cleanAmt,
            line_total_eur: cleanAmt,
            display_order: order++,
        });
    }

    const totalEur = Number((spaceSubtotalEur + extraDaysSubtotalEur + servicesSubtotalEur).toFixed(2));
    if (totalEur <= 0) {
        return {
            ok: false,
            error: 'Teklif toplamı 0 EUR olamaz.',
            usesCustomRate,
            includedSetupDays,
            includedTeardownDays,
            extraDayRatePct,
            spaceSubtotalEur: 0,
            extraDaysSubtotalEur: 0,
            servicesSubtotalEur: 0,
            totalEur: 0,
            items: [],
        };
    }

    return {
        ok: true,
        usesCustomRate,
        includedSetupDays,
        includedTeardownDays,
        extraDayRatePct,
        spaceSubtotalEur,
        extraDaysSubtotalEur,
        servicesSubtotalEur,
        totalEur,
        items,
    };
}

/**
 * Checks whether two space codes conflict operationally on the same date.
 */
export function doSpacesConflict(a: VenueSpaceCode, b: VenueSpaceCode): boolean {
    if (a === b) return true;
    if (a === 'ALL' && (b === 'L1' || b === 'L2' || b === 'L3')) return true;
    if (b === 'ALL' && (a === 'L1' || a === 'L2' || a === 'L3')) return true;
    return false;
}

export function doDateRangesOverlap(startA: string, endA: string, startB: string, endB: string): boolean {
    return startA <= endB && startB <= endA;
}

/**
 * Checks hard conflicts against confirmed commercial reservations and internal foundation/maintenance blocks.
 */
export function findCalendarHardConflicts(
    candidate: { space_code: VenueSpaceCode; start_date: string; end_date: string; request_id?: string | null; id?: string },
    existingBlocks: VenueCalendarBlock[]
): VenueCalendarBlock[] {
    return existingBlocks.filter((b) => {
        if (candidate.id && b.id === candidate.id) return false;
        if (candidate.request_id && b.request_id === candidate.request_id) return false;
        if (b.hold_status !== 'confirmed' && b.hold_status !== 'internal') return false;
        if (!doDateRangesOverlap(candidate.start_date, candidate.end_date, b.start_date, b.end_date)) return false;
        return doSpacesConflict(candidate.space_code, b.space_code);
    });
}

/**
 * Acoustic warning: Kat 2 balcony overlooks Kat 1 Grand Hall.
 * Returns conflicting L1/L2 blocks requiring manual operational approval for concurrent use.
 */
export function findAcousticBalconyWarnings(
    candidate: { space_code: VenueSpaceCode; start_date: string; end_date: string; request_id?: string | null },
    existingBlocks: VenueCalendarBlock[]
): VenueCalendarBlock[] {
    if (candidate.space_code !== 'L1' && candidate.space_code !== 'L2') return [];
    const counterpart: VenueSpaceCode = candidate.space_code === 'L1' ? 'L2' : 'L1';
    return existingBlocks.filter((b) => {
        if (candidate.request_id && b.request_id === candidate.request_id) return false;
        if (b.space_code !== counterpart) return false;
        return doDateRangesOverlap(candidate.start_date, candidate.end_date, b.start_date, b.end_date);
    });
}

/**
 * Checks if a request can be marked as `confirmed`:
 * Requires first 50% payment recorded as paid AND contract signed (or explicit warning).
 */
export function evaluateConfirmedReadiness(
    request: VenueRequest,
    payments: VenuePayment[]
): { ready: boolean; missing: string[] } {
    const missing: string[] = [];
    const firstInstallment = payments.find((p) => p.installment_no === 1);
    if (!firstInstallment || firstInstallment.status !== 'paid' || !firstInstallment.paid_amount_try) {
        missing.push('İlk %50 ödeme (TL) tahsil edilmedi');
    }
    if (request.contract_status !== 'signed') {
        missing.push('Sözleşme imzalı olarak işaretlenmedi');
    }
    return { ready: missing.length === 0, missing };
}

/**
 * Renders TR/EN/EL email template with request & latest quote context.
 */
export function renderEmailTemplate(
    template: VenueEmailTemplate,
    locale: VenueLocale,
    request: VenueRequest,
    latestQuote: VenueQuote | null,
    spaces: VenueSpace[]
): { subject: string; body: string; unresolved: string[] } {
    const rawSubject = locale === 'en' ? template.subject_en : locale === 'el' ? template.subject_el : template.subject_tr;
    const rawBody = locale === 'en' ? template.body_en : locale === 'el' ? template.body_el : template.body_tr;

    const spaceNameByCode = new Map<VenueSpaceCode, VenueSpace>();
    for (const sp of spaces) spaceNameByCode.set(sp.code, sp);

    const spaceNames = request.selected_space_codes
        .map((code) => {
            const sp = spaceNameByCode.get(code);
            if (!sp) return SPACE_CODE_SHORT_TR[code];
            return locale === 'en' ? sp.name_en : locale === 'el' ? sp.name_el : sp.name_tr;
        })
        .join(', ');

    const dateRange = request.event_start_date
        ? request.event_end_date && request.event_end_date !== request.event_start_date
            ? `${formatDateTr(request.event_start_date)} – ${formatDateTr(request.event_end_date)}`
            : formatDateTr(request.event_start_date)
        : '';

    const replacements: Record<string, string> = {
        musteri_adi: request.customer_name?.trim() || '',
        kurum: request.company_name?.trim() || request.organizer_name?.trim() || '',
        talep_no: request.reference_code?.trim() || '',
        etkinlik_adi: request.event_title?.trim() || request.event_type?.trim() || '',
        secilen_katlar: spaceNames,
        tarih_araligi: dateRange,
        teklif_toplam_eur: latestQuote ? `${latestQuote.total_eur.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} EUR` : '',
    };

    const substitute = (text: string) =>
        text.replace(/\{\{([a-z0-9_]+)\}\}/gi, (match, key) => {
            const val = replacements[key.toLowerCase()];
            return val && val.length > 0 ? val : match;
        });

    const subject = substitute(rawSubject);
    const body = substitute(rawBody);
    const unresolved = findUnresolvedVariables(`${subject}\n${body}`);

    return { subject, body, unresolved };
}

/**
 * Known manual operator placeholders across TR / EN / EL templates (E03 & E08).
 * Matched explicitly with Unicode normalization so unfilled prompts are reliably blocked
 * while legitimate customer square-bracket text (e.g. [VIP], [2026], [A.Ş.]) is NOT blocked.
 */
export const KNOWN_MANUAL_EMAIL_PLACEHOLDERS: readonly string[] = [
    '[EK BİLGİLERİ YAZIN]',
    '[ADD REQUIRED DETAILS]',
    '[ΠΡΟΣΘΕΣΤΕ ΤΑ ΑΠΑΡΑΙΤΗΤΑ ΣΤΟΙΧΕΙΑ]',
    '[ALTERNATİF TARİH VE ALANLARI YAZIN]',
    '[ADD ALTERNATIVE DATES AND SPACES]',
    '[ΠΡΟΣΘΕΣΤΕ ΕΝΑΛΛΑΚΤΙΚΕΣ ΗΜΕΡΟΜΗΝΙΕΣ ΚΑΙ ΧΩΡΟΥΣ]',
];

function normalizeManualPlaceholder(raw: string): string {
    return raw
        .normalize('NFC')
        .replace(/^\[\s*/, '[')
        .replace(/\s*\]$/, ']')
        .replace(/\s+/g, ' ')
        .trim()
        .toLocaleUpperCase('tr-TR');
}

const NORMALIZED_KNOWN_PLACEHOLDERS = new Set<string>(
    KNOWN_MANUAL_EMAIL_PLACEHOLDERS.flatMap((p) => {
        const base = p.normalize('NFC').replace(/\s+/g, ' ').trim();
        return [
            normalizeManualPlaceholder(base),
            base.toLocaleUpperCase('en-US'),
            base.toLocaleUpperCase('el-GR'),
        ];
    })
);

/**
 * Finds any unresolved `{{variable}}` tokens OR known unfilled TR/EN/EL manual placeholders
 * so customer emails never go out with raw template instructions.
 * Does NOT falsely block legitimate customer square-bracket strings like `[TEST]`, `[VIP]`, `[2026]`.
 */
export function findUnresolvedVariables(text: string): string[] {
    const found = new Set<string>();
    const varMatches = text.matchAll(/\{\{[a-z0-9_]+\}\}/gi);
    for (const m of varMatches) found.add(m[0]);

    const bracketMatches = text.matchAll(/\[[^[\]\r\n]{3,120}\]/gu);
    for (const m of bracketMatches) {
        const raw = m[0];
        const normTr = normalizeManualPlaceholder(raw);
        const normEn = raw
            .normalize('NFC')
            .replace(/^\[\s*/, '[')
            .replace(/\s*\]$/, ']')
            .replace(/\s+/g, ' ')
            .trim()
            .toLocaleUpperCase('en-US');
        const normEl = raw
            .normalize('NFC')
            .replace(/^\[\s*/, '[')
            .replace(/\s*\]$/, ']')
            .replace(/\s+/g, ' ')
            .trim()
            .toLocaleUpperCase('el-GR');
        if (
            NORMALIZED_KNOWN_PLACEHOLDERS.has(normTr) ||
            NORMALIZED_KNOWN_PLACEHOLDERS.has(normEn) ||
            NORMALIZED_KNOWN_PLACEHOLDERS.has(normEl)
        ) {
            found.add(raw.trim());
        }
    }

    return Array.from(found);
}

export interface OverviewSummary {
    unanswered: VenueRequest[];
    waitingInfo: VenueRequest[];
    followUpDue: VenueRequest[];
    quotesToPrepare: VenueRequest[];
    quotesAwaitingDecision: VenueRequest[];
    pendingPayments: Array<{ payment: VenuePayment; request: VenueRequest }>;
    upcomingEvents: VenueRequest[];
    stats: {
        activeTotal: number;
        totalQuotes: number;
        confirmedCount: number;
        historicalCount: number;
    };
}

/**
 * Computes action-oriented `Genel Bakış` queues.
 * STRICT RULE: Historical records (`is_historical_record === true`) NEVER pollute active pipeline or pending actions.
 */
export function computeOverviewSummary(
    requests: VenueRequest[],
    quotes: VenueQuote[],
    payments: VenuePayment[],
    todayIso: string = new Date().toISOString().slice(0, 10)
): OverviewSummary {
    const active = requests.filter((r) => !r.is_historical_record && r.status !== 'archived' && r.status !== 'cancelled' && r.status !== 'rejected');
    const historicalCount = requests.filter((r) => r.is_historical_record).length;
    const reqById = new Map<string, VenueRequest>();
    for (const r of requests) reqById.set(r.id, r);

    const in30DaysDate = new Date(`${todayIso}T00:00:00Z`);
    in30DaysDate.setUTCDate(in30DaysDate.getUTCDate() + 30);
    const in30DaysIso = in30DaysDate.toISOString().slice(0, 10);

    const unanswered = active.filter((r) => r.status === 'new');
    const waitingInfo = active.filter((r) => r.status === 'waiting_info');
    const followUpDue = active
        .filter((r) => r.status !== 'completed' && r.follow_up_date && r.follow_up_date <= todayIso)
        .sort((a, b) => (a.follow_up_date || '').localeCompare(b.follow_up_date || ''));
    const quotesToPrepare = active.filter((r) => r.status === 'concept_approved' || r.status === 'quote_preparing');
    const quotesAwaitingDecision = active.filter((r) => r.status === 'quote_sent');

    const pendingPayments: Array<{ payment: VenuePayment; request: VenueRequest }> = [];
    for (const p of payments) {
        if (p.status !== 'pending' && p.status !== 'partial') continue;
        const req = reqById.get(p.request_id);
        if (!req || req.is_historical_record) continue;
        if (req.status === 'cancelled' || req.status === 'rejected' || req.status === 'archived') continue;
        pendingPayments.push({ payment: p, request: req });
    }
    pendingPayments.sort((a, b) => (a.payment.due_date || '9999-12-31').localeCompare(b.payment.due_date || '9999-12-31'));

    const upcomingEvents = active
        .filter((r) => (r.status === 'confirmed' || r.status === 'awaiting_deposit') && r.event_start_date && r.event_start_date >= todayIso && r.event_start_date <= in30DaysIso)
        .sort((a, b) => (a.event_start_date || '').localeCompare(b.event_start_date || ''));

    const activeIds = new Set(requests.filter((r) => !r.is_historical_record).map((r) => r.id));
    const activeQuotesCount = quotes.filter((q) => activeIds.has(q.request_id) && q.status !== 'superseded').length;
    const confirmedCount = active.filter((r) => r.status === 'confirmed' || r.status === 'completed').length;

    return {
        unanswered,
        waitingInfo,
        followUpDue,
        quotesToPrepare,
        quotesAwaitingDecision,
        pendingPayments,
        upcomingEvents,
        stats: {
            activeTotal: active.length,
            totalQuotes: activeQuotesCount,
            confirmedCount,
            historicalCount,
        },
    };
}

export function escapeHtml(raw: string | null | undefined): string {
    return String(raw ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/**
 * Generates museum-grade 2-page A4 Editorial Corporate Quote HTML (TR / EN / EL).
 * Uses frozen `quote.pdf_snapshot` when locked/sent so historical quotes never drift.
 */
export function buildQuotePdfHtml(
    request: VenueRequest,
    quote: VenueQuote,
    locale?: VenueLocale,
    options?: RenderQuoteHtmlOptions
): string {
    const targetLocale: VenueLocale = locale || quote.pdf_locale || request.locale || 'tr';
    const snapshot = resolveQuoteSnapshot(request, quote, targetLocale);
    return buildCorporateQuoteHtml(snapshot, options);
}
