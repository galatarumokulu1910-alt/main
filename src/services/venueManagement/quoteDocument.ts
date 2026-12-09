import {
    buildQuotePdfFileName,
    CORPORATE_BRAND_COLORS,
    CORPORATE_DOC_STANDARD_VERSION,
    CORPORATE_IDENTITY,
    CORPORATE_TYPOGRAPHY,
    formatDocumentDate,
    formatDocumentEur,
    selectHeroVisualForSpaces,
    SPACE_VISUAL_ASSETS,
} from './corporateBrandConfig';
import type {
    QuotePdfSnapshot,
    ServiceGroupKey,
    VenueLocale,
    VenueQuote,
    VenueRequest,
} from './types';

function escapeHtml(raw: string | null | undefined): string {
    return String(raw ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

interface QuoteCopyPack {
    docEyebrow: string;
    docTitle: string;
    draftBadge: string;
    draftNotice: string;
    syntheticTestNotice: string;
    refLabel: string;
    dateLabel: string;
    validUntilLabel: string;
    currencyLabel: string;
    currencyValue: string;
    clientSection: string;
    clientContact: string;
    companyAgency: string;
    endBrand: string;
    eventSection: string;
    eventTitleLabel: string;
    spacesLabel: string;
    setupDatesLabel: string;
    eventDatesLabel: string;
    teardownDatesLabel: string;
    scopeLabel: string;
    pricingHeading: string;
    colGroup: string;
    colDetails: string;
    colAmount: string;
    groupVenueHire: string;
    groupExtraDays: string;
    groupServices: Record<ServiceGroupKey, string>;
    includedDaysBadge: (setup: number, teardown: number) => string;
    extraDaysDesc: (extraSetup: number, extraTeardown: number, pct: number) => string;
    eventDaysUnit: (days: number) => string;
    grandTotalLabel: string;
    grandTotalSubnote: string;
    page2Title: string;
    page2Eyebrow: string;
    termsPaymentTitle: string;
    termsPaymentBullets: (firstEur: string, secondEur: string) => string[];
    termsScopeTitle: string;
    termsScopeBullets: (
        includedSetup: number,
        includedTeardown: number,
        extraPct: number,
        selectedSpacesText: string,
        includesL1Support: boolean
    ) => string[];
    termsHeritageTitle: string;
    termsHeritageBullets: (includeAcousticBalconyNote: boolean) => string[];
    termsNotesTitle: string;
    contactTitle: string;
    addressLabel: string;
    phoneLabel: string;
    emailLabel: string;
    webLabel: string;
    footerNote: string;
    pageOf: (p: number, total: number) => string;
    printBtnLabel: string;
    fileNameHintLabel: string;
    notSpecified: string;
}

const COPY_BY_LOCALE: Record<VenueLocale, QuoteCopyPack> = {
    tr: {
        docEyebrow: 'MEKÂN KİRALAMA TEKLİFİ',
        docTitle: 'Kiralama Teklifi',
        draftBadge: 'TASLAK TEKLİF',
        draftNotice:
            'Ön bilgilendirme amaçlı taslak tekliftir. Bağlayıcı sözleşme hükümleri, kur esasları ve vergi/KDV uygulaması sözleşme aşamasında teyit edilir.',
        syntheticTestNotice:
            'SENTETİK TEST VERİSİ — Bu örnek teklifteki tutarlar yalnızca tasarım ve sistem doğrulaması içindir; nihai tarife değildir.',
        refLabel: 'Teklif Referansı',
        dateLabel: 'Teklif Tarihi',
        validUntilLabel: 'Geçerlilik Tarihi',
        currencyLabel: 'Para Birimi',
        currencyValue: 'EUR',
        clientSection: 'Müşteri ve Kurum Bilgileri',
        clientContact: 'Yetkili Kişi',
        companyAgency: 'Kurum / Ajans',
        endBrand: 'Nihai Marka',
        eventSection: 'Etkinlik ve Mekân Özeti',
        eventTitleLabel: 'Etkinlik Adı',
        spacesLabel: 'Seçilen Alan',
        setupDatesLabel: 'Kurulum',
        eventDatesLabel: 'Etkinlik',
        teardownDatesLabel: 'Söküm',
        scopeLabel: 'Kapsam',
        pricingHeading: 'Teklif Bedeli Özeti (EUR)',
        colGroup: 'Hizmet Grubu',
        colDetails: 'Kapsam ve Gün Dağılımı',
        colAmount: 'Tutar (EUR)',
        groupVenueHire: 'Mekân Kiralama',
        groupExtraDays: 'İlave Kurulum ve Söküm',
        groupServices: {
            energy_tech: 'Enerji ve Teknik Altyapı',
            extra_security: 'Ek Güvenlik',
            cleaning: 'Temizlik',
            other: 'Diğer Hizmetler',
        },
        includedDaysBadge: (s, t) => `${s} gün kurulum + ${t} gün söküm kiralama bedeline dahildir`,
        extraDaysDesc: (es, et, pct) =>
            `${es} ilave kurulum + ${et} ilave söküm günü (günlük mekân bedelinin %${pct}'si)`,
        eventDaysUnit: (d) => `${d} etkinlik günü`,
        grandTotalLabel: 'TOPLAM TEKLİF BEDELİ',
        grandTotalSubnote: 'Tahsilatlar TL olarak gerçekleştirilir; kur ve vergi/KDV uygulaması sözleşmede netleştirilir.',
        page2Title: 'Kullanım ve Ticari Koşullar',
        page2Eyebrow: 'KOŞULLAR VE KURUMSAL BİLGİLENDİRME',
        termsPaymentTitle: '1. Ödeme Planı ve Tahsilat Esasları',
        termsPaymentBullets: (firstEur, secondEur) => [
            `İlk ödeme (%50 — ${firstEur}): Teklifin yazılı olarak kabul edildiği gün tahsil edilir.`,
            `Kalan ödeme (%50 — ${secondEur}): Etkinlik gününde tahsil edilir.`,
            'Teklif tutarları EUR bazında hesaplanır; tahsilatlar Türk Lirası (TL) olarak gerçekleştirilir.',
            'Bağlayıcı kur kaynağı, kur tarihi, vergi/KDV uygulaması ile iptal/iade koşulları nihai kiralama sözleşmesinde yazılı olarak teyit edilir.',
        ],
        termsScopeTitle: '2. Kiralama Kapsamı ve Gün Politikası',
        termsScopeBullets: (s, t, pct, selectedSpacesText, includesL1Support) => {
            const list = [
                `Kiralama kapsamındaki seçili alan(lar): ${selectedSpacesText}.`,
                `Günlük kiralama bedeline ${s} gün kurulum ve ${t} gün söküm dahildir.`,
                `Dahil günleri aşan ilave kurulum ve söküm günleri, günlük mekân bedelinin %${pct}'si olarak fiyatlandırılır.`,
            ];
            if (includesL1Support) {
                list.push(
                    'Kat 1 destek alanlarının (kulis, hazırlık alanı, avlular) kullanım düzeni etkinlik planına ve saha keşfine göre ayrıca teyit edilir.'
                );
            }
            return list;
        },
        termsHeritageTitle: '3. Konsept ve Tarihi Yapı Kullanım Koşulları',
        termsHeritageBullets: (includeAcousticBalconyNote) => {
            const list = [
                'Galata Rum Okulu 1910 tarihli, 2. derece tescilli tarihi kültür varlığıdır. Duvar, tavan, ahşap doğrama ve tarihi çini zeminlere çivi, vida, delme veya iz bırakan yapıştırıcı uygulanamaz; yalnızca zeminden bağımsız, müdahalesiz kurulumlar kabul edilir.',
                'Tüm etkinlik içerikleri ve kurulum planları, kültür merkezi kurumsal misyonu ve yapı koruma ilkeleri doğrultusunda ön değerlendirmeye tabidir.',
                'Etkinlik düzeni, katılımcı yerleşimi ve teknik gereksinimler saha keşfi doğrultusunda belirlenir; resmi teyidi tamamlanmamış kapasite veya mimari ölçüler kesin teknik garanti olarak sunulmaz.',
            ];
            if (includeAcousticBalconyNote) {
                list.push(
                    'Kat 1 Büyük Salon ve Kat 2 Üst Balkon arasındaki açık akustik ilişki, ses düzeyi ve eşzamanlı kullanım planlamasında dikkate alınır.'
                );
            }
            return list;
        },
        termsNotesTitle: '4. Etkinliğe Özel Notlar',
        contactTitle: 'Kurumsal İletişim Bilgileri',
        addressLabel: 'Adres',
        phoneLabel: 'Telefon',
        emailLabel: 'E-posta',
        webLabel: 'Web',
        footerNote: 'Galata Rum Okulu Vakfı - Kültür Merkezi · Kiralama Teklifi',
        pageOf: (p, total) => `Sayfa ${p} / ${total}`,
        printBtnLabel: 'Yazdır / Tarayıcıdan PDF Kaydet',
        fileNameHintLabel: 'Standart PDF Dosya Adı',
        notSpecified: 'Saha keşfinde netleştirilecek',
    },
    en: {
        docEyebrow: 'VENUE HIRE PROPOSAL',
        docTitle: 'Venue Hire Proposal',
        draftBadge: 'DRAFT PROPOSAL',
        draftNotice:
            'Preliminary draft proposal for informational purposes. Binding contract terms, FX reference, and VAT/tax treatment will be confirmed at the contract stage.',
        syntheticTestNotice:
            'SYNTHETIC TEST DATA — Rates shown in this sample proposal are for layout and system QA only and do not represent final tariffs.',
        refLabel: 'Proposal Reference',
        dateLabel: 'Proposal Date',
        validUntilLabel: 'Valid Until',
        currencyLabel: 'Currency',
        currencyValue: 'EUR',
        clientSection: 'Client & Organization',
        clientContact: 'Contact',
        companyAgency: 'Organization / Agency',
        endBrand: 'End Client / Brand',
        eventSection: 'Event & Venue Overview',
        eventTitleLabel: 'Event',
        spacesLabel: 'Selected Space(s)',
        setupDatesLabel: 'Setup',
        eventDatesLabel: 'Event',
        teardownDatesLabel: 'Teardown',
        scopeLabel: 'Scope',
        pricingHeading: 'Commercial Summary (EUR)',
        colGroup: 'Category',
        colDetails: 'Scope & Day Allocation',
        colAmount: 'Amount (EUR)',
        groupVenueHire: 'Venue Hire',
        groupExtraDays: 'Additional Setup & Teardown',
        groupServices: {
            energy_tech: 'Power & Technical Infrastructure',
            extra_security: 'Additional Security',
            cleaning: 'Cleaning',
            other: 'Other Services',
        },
        includedDaysBadge: (s, t) => `${s} setup day + ${t} teardown day included in venue hire`,
        extraDaysDesc: (es, et, pct) =>
            `${es} additional setup + ${et} additional teardown day(s) (${pct}% of daily venue rate)`,
        eventDaysUnit: (d) => `${d} event ${d === 1 ? 'day' : 'days'}`,
        grandTotalLabel: 'TOTAL PROPOSAL AMOUNT',
        grandTotalSubnote: 'Settlement is collected in Turkish Lira (TRY); FX reference and VAT/tax treatment are confirmed in the binding contract.',
        page2Title: 'Terms & Conditions',
        page2Eyebrow: 'CONDITIONS & INSTITUTIONAL GUIDELINES',
        termsPaymentTitle: '1. Payment Schedule & Settlement',
        termsPaymentBullets: (firstEur, secondEur) => [
            `First installment (50% — ${firstEur}): Due on the date of written proposal acceptance.`,
            `Balance payment (50% — ${secondEur}): Due on the event day.`,
            'Proposal totals are denominated in EUR; actual payments are collected in Turkish Lira (TRY).',
            'Binding exchange-rate source/date, VAT/tax applicability, and cancellation/refund terms are confirmed in writing in the final venue agreement.',
        ],
        termsScopeTitle: '2. Hire Scope & Included Days',
        termsScopeBullets: (s, t, pct, selectedSpacesText, includesL1Support) => {
            const list = [
                `Selected space(s) included in this proposal: ${selectedSpacesText}.`,
                `Daily venue hire includes ${s} setup day and ${t} teardown day.`,
                `Additional setup or teardown days beyond the included allocation are billed at ${pct}% of the daily venue rate.`,
            ];
            if (includesL1Support) {
                list.push(
                    'Operational use of Level 1 support spaces (backstage, catering prep area, courtyards) is confirmed according to the event plan and site inspection.'
                );
            }
            return list;
        },
        termsHeritageTitle: '3. Concept Approval & Heritage Building Conditions',
        termsHeritageBullets: (includeAcousticBalconyNote) => {
            const list = [
                'Galata Greek School (est. 1885; building inaugurated 1910) is a Grade-II listed historic monument. No nailing, drilling, screwing, or residue-leaving adhesives are permitted on walls, ceilings, timberwork, or historic tiled floors; only freestanding, non-invasive installations are accepted.',
                'All event concepts and production layouts are subject to prior review for alignment with the cultural center mission and heritage conservation principles.',
                'Event layouts, attendance arrangements, and technical specifications are finalized during on-site inspection; unverified capacity or architectural height figures are not presented as binding guarantees.',
            ];
            if (includeAcousticBalconyNote) {
                list.push(
                    'The open acoustic relationship between the Level 1 Grand Hall and Level 2 Upper Balcony is considered in sound and concurrent-use planning.'
                );
            }
            return list;
        },
        termsNotesTitle: '4. Event-Specific Notes',
        contactTitle: 'Institutional Contact',
        addressLabel: 'Address',
        phoneLabel: 'Telephone',
        emailLabel: 'Email',
        webLabel: 'Website',
        footerNote: 'Galata Greek School Foundation - Cultural Center · Venue Hire Proposal',
        pageOf: (p, total) => `Page ${p} of ${total}`,
        printBtnLabel: 'Print / Save as PDF from Browser',
        fileNameHintLabel: 'Standard PDF Filename',
        notSpecified: 'To be confirmed upon site visit',
    },
    el: {
        docEyebrow: 'ΠΡΟΣΦΟΡΑ ΕΝΟΙΚΙΑΣΗΣ ΧΩΡΟΥ',
        docTitle: 'Προσφορά Ενοικίασης Χώρου',
        draftBadge: 'ΠΡΟΣΧΕΔΙΟ ΠΡΟΣΦΟΡΑΣ',
        draftNotice:
            'Πρόκειται για προσχέδιο προσφοράς ενημερωτικού χαρακτήρα. Οι δεσμευτικοί συμβατικοί όροι, η ισοτιμία και το καθεστώς ΦΠΑ επιβεβαιώνονται κατά τη σύναψη της σύμβασης.',
        syntheticTestNotice:
            'ΣΥΝΘΕΤΙΚΑ ΔΕΔΟΜΕΝΑ ΔΟΚΙΜΗΣ — Τα ποσά στο παρόν δείγμα χρησιμοποιούνται αποκλειστικά για έλεγχο σχεδίασης και συστήματος· δεν αποτελούν τελικό τιμοκατάλογο.',
        refLabel: 'Κωδικός Προσφοράς',
        dateLabel: 'Ημερομηνία',
        validUntilLabel: 'Ισχύει έως',
        currencyLabel: 'Νόμισμα',
        currencyValue: 'EUR',
        clientSection: 'Στοιχεία Πελάτη & Φορέα',
        clientContact: 'Υπεύθυνος',
        companyAgency: 'Φορέας / Οργανισμός',
        endBrand: 'Τελικός Πελάτης',
        eventSection: 'Σύνοψη Εκδήλωσης & Χώρου',
        eventTitleLabel: 'Εκδήλωση',
        spacesLabel: 'Επιλεγμένος Χώρος',
        setupDatesLabel: 'Εγκατάσταση',
        eventDatesLabel: 'Εκδήλωση',
        teardownDatesLabel: 'Απεγκατάσταση',
        scopeLabel: 'Αντικείμενο',
        pricingHeading: 'Οικονομική Σύνοψη (EUR)',
        colGroup: 'Κατηγορία',
        colDetails: 'Κάλυψη & Κατανομή Ημερών',
        colAmount: 'Ποσό (EUR)',
        groupVenueHire: 'Ενοικίαση Χώρου',
        groupExtraDays: 'Επιπλέον Εγκατάσταση & Απεγκατάσταση',
        groupServices: {
            energy_tech: 'Ενέργεια και Τεχνική Υποδομή',
            extra_security: 'Πρόσθετη Ασφάλεια',
            cleaning: 'Καθαριότητα',
            other: 'Λοιπές Υπηρεσίες',
        },
        includedDaysBadge: (s, t) =>
            `Περιλαμβάνεται ${s} ημέρα εγκατάστασης + ${t} ημέρα απεγκατάστασης`,
        extraDaysDesc: (es, et, pct) =>
            `${es} επιπλέον εγκατάσταση + ${et} επιπλέον απεγκατάσταση (${pct}% του ημερήσιου μισθώματος)`,
        eventDaysUnit: (d) => `${d} ${d === 1 ? 'ημέρα' : 'ημέρες'} εκδήλωσης`,
        grandTotalLabel: 'ΣΥΝΟΛΙΚΟ ΠΟΣΟ ΠΡΟΣΦΟΡΑΣ',
        grandTotalSubnote:
            'Η εξόφληση πραγματοποιείται σε Τουρκικές Λίρες (TRY)· η ισοτιμία και το καθεστώς ΦΠΑ επιβεβαιώνονται στη σύμβαση.',
        page2Title: 'Όροι και Προϋποθέσεις',
        page2Eyebrow: 'ΟΡΟΙ ΧΡΗΣΗΣ & ΘΕΣΜΙΚΗ ΕΝΗΜΕΡΩΣΗ',
        termsPaymentTitle: '1. Πρόγραμμα Πληρωμών και Εξόφληση',
        termsPaymentBullets: (firstEur, secondEur) => [
            `Πρώτη καταβολή (50% — ${firstEur}): Καταβάλλεται την ημέρα έγγραφης αποδοχής της προσφοράς.`,
            `Υπόλοιπο ποσό (50% — ${secondEur}): Καταβάλλεται την ημέρα διεξαγωγής της εκδήλωσης.`,
            'Τα ποσά της προσφοράς εκφράζονται σε EUR· οι εισπράξεις πραγματοποιούνται σε Τουρκικές Λίρες (TRY).',
            'Η δεσμευτική πηγή και ημερομηνία ισοτιμίας, η εφαρμογή ΦΠΑ/φόρων καθώς και οι όροι ακύρωσης επιβεβαιώνονται εγγράφως στην τελική σύμβαση.',
        ],
        termsScopeTitle: '2. Εύρος Ενοικίασης και Ημέρες Προετοιμασίας',
        termsScopeBullets: (s, t, pct, selectedSpacesText, includesL1Support) => {
            const list = [
                `Επιλεγμένος χώρος που περιλαμβάνεται στην προσφορά: ${selectedSpacesText}.`,
                `Στο ημερήσιο μίσθωμα περιλαμβάνεται ${s} ημέρα εγκατάστασης και ${t} ημέρα απεγκατάστασης.`,
                `Τυχόν επιπλέον ημέρες εγκατάστασης ή απεγκατάστασης χρεώνονται στο ${pct}% του ημερήσιου μισθώματος χώρου.`,
            ];
            if (includesL1Support) {
                list.push(
                    'Η χρήση των βοηθητικών χώρων του 1ου ορόφου επιβεβαιώνεται βάσει του τελικού σχεδίου της εκδήλωσης και της επιτόπιας αυτοψίας.'
                );
            }
            return list;
        },
        termsHeritageTitle: '3. Όροι Προστασίας Ιστορικού Κτιρίου & Έγκρισης Περιεχομένου',
        termsHeritageBullets: (includeAcousticBalconyNote) => {
            const list = [
                'Η Αστική Σχολή Γαλατά (έτος ίδρυσης 1885, εγκαίνια κτιρίου 1910) αποτελεί διατηρητέο ιστορικό μνημείο. Δεν επιτρέπονται παρεμβάσεις με καρφιά, βίδες, διατρήσεις ή κολλητικές ουσίες σε τοίχους, οροφές, ξύλινες επιφάνειες και ιστορικά δάπεδα· γίνονται δεκτές μόνο αυτοφερόμενες κατασκευές.',
                'Το περιεχόμενο και ο σχεδιασμός κάθε εκδήλωσης υπόκεινται σε προηγούμενη αξιολόγηση συμβατότητας με τον πολιτιστικό χαρακτήρα του Ιδρύματος.',
                'Η διάταξη, η ασφαλής χωρητικότητα και οι τεχνικές προδιαγραφές οριστικοποιούνται κατόπιν επιτόπιας αυτοψίας· μη πιστοποιημένες εκτιμήσεις χωρητικότητας ή ύψους δεν συνιστούν δεσμευτική τεχνική εγγύηση.',
            ];
            if (includeAcousticBalconyNote) {
                list.push(
                    'Κατά τον ακουστικό σχεδιασμό λαμβάνεται υπόψη η ανοιχτή ακουστική σύνδεση μεταξύ της Μεγάλης Αίθουσας (1ος όροφος) και του Εξώστη (2ος όροφος).'
                );
            }
            return list;
        },
        termsNotesTitle: '4. Ειδικές Σημειώσεις Εκδήλωσης',
        contactTitle: 'Θεσμικά Στοιχεία Επικοινωνίας',
        addressLabel: 'Διεύθυνση',
        phoneLabel: 'Τηλέφωνο',
        emailLabel: 'Ηλ. ταχυδρομείο',
        webLabel: 'Ιστότοπος',
        footerNote: 'Αστική Σχολή Γαλατά – Πολιτιστικό Κέντρο · Προσφορά Ενοικίασης Χώρου',
        pageOf: (p, total) => `Σελίδα ${p} από ${total}`,
        printBtnLabel: 'Εκτύπωση / Αποθήκευση PDF από τον Browser',
        fileNameHintLabel: 'Τυπικό Όνομα Αρχείου PDF',
        notSpecified: 'Θα επιβεβαιωθεί στην αυτοψία',
    },
};

function formatDateSpan(start: string | null, end: string | null, locale: VenueLocale): string | null {
    if (!start) return null;
    if (!end || end === start) return formatDocumentDate(start, locale);
    return `${formatDocumentDate(start, locale)} — ${formatDocumentDate(end, locale)}`;
}

/**
 * Captures a self-contained, immutable snapshot of quote & request state for PDF generation.
 */
export function createQuotePdfSnapshot(
    request: VenueRequest,
    quote: VenueQuote,
    locale: VenueLocale,
    options?: { isSyntheticTest?: boolean }
): QuotePdfSnapshot {
    const hero = selectHeroVisualForSpaces(quote.selected_space_codes);
    const displayClient = request.company_name?.trim() || request.customer_name;
    const fileName = buildQuotePdfFileName(request.reference_code, displayClient, quote.version_no, locale);

    return {
        document_standard_version: CORPORATE_DOC_STANDARD_VERSION,
        captured_at: new Date().toISOString(),
        locale,
        file_name: fileName,
        is_draft: quote.is_draft_commercial_pdf,
        is_synthetic_test: Boolean(options?.isSyntheticTest),
        reference_code: request.reference_code,
        version_no: quote.version_no,
        quote_date: quote.created_at.slice(0, 10),
        valid_until: quote.valid_until ?? null,
        customer_name: request.customer_name,
        company_name: request.company_name,
        organizer_name: request.organizer_name,
        end_client_name: request.end_client_name,
        customer_email: request.customer_email,
        customer_phone: request.customer_phone,
        event_title: request.event_title,
        event_type: request.event_type,
        event_purpose: request.event_purpose,
        selected_space_codes: [...quote.selected_space_codes],
        setup_start_date: request.setup_start_date,
        setup_end_date: request.setup_end_date,
        event_start_date: request.event_start_date,
        event_end_date: request.event_end_date,
        teardown_start_date: request.teardown_start_date,
        teardown_end_date: request.teardown_end_date,
        event_days: quote.event_days,
        setup_days: quote.setup_days,
        teardown_days: quote.teardown_days,
        included_setup_days: quote.included_setup_days,
        included_teardown_days: quote.included_teardown_days,
        extra_day_rate_pct: quote.extra_day_rate_pct,
        uses_custom_rate: quote.uses_custom_rate,
        custom_rate_reason: quote.custom_rate_reason,
        space_subtotal_eur: quote.space_subtotal_eur,
        extra_days_subtotal_eur: quote.extra_days_subtotal_eur,
        services_subtotal_eur: quote.services_subtotal_eur,
        total_eur: quote.total_eur,
        commercial_terms_note: quote.commercial_terms_note,
        photo_public_path: hero.photoPublicPath,
        items: quote.items.map((it) => ({
            item_type: it.item_type,
            service_group: it.service_group,
            space_code: it.space_code,
            label: it.label,
            description: it.description,
            quantity: it.quantity,
            unit_price_eur: it.unit_price_eur,
            line_total_eur: it.line_total_eur,
        })),
    };
}

/**
 * Returns the frozen immutable snapshot for locked/sent/saved quotes, or builds a fresh one for open drafts.
 */
export function resolveQuoteSnapshot(
    request: VenueRequest,
    quote: VenueQuote,
    locale: VenueLocale,
    options?: { isSyntheticTest?: boolean }
): QuotePdfSnapshot {
    if (quote.pdf_snapshot && (quote.locked_at || quote.status !== 'draft')) {
        return quote.pdf_snapshot;
    }
    return createQuotePdfSnapshot(request, quote, locale, options);
}

export interface RenderQuoteHtmlOptions {
    /** Optional override for hero photo src (e.g., data URI for standalone/headless PDF rendering). */
    photoSrcOverride?: string | null;
    /** When true, omits the interactive browser print toolbar (used for clean headless PDF rendering). */
    hideScreenToolbar?: boolean;
    /** Optional base origin to resolve relative `/images/...` paths when opened inside a Blob URL window. */
    assetOrigin?: string;
}

/**
 * Renders the refined 2-page A4 Editorial Corporate Quote Document HTML (TR / EN / EL).
 * GATE 2E refinements:
 *  - Lower visual density in Client & Event panels with generous editorial whitespace
 *  - Shows clean "EUR" (no internal pricing wording)
 *  - Shows calculated 50% + 50% EUR installment amounts alongside TRY settlement note (zero TRY conversion)
 *  - Removes Simone Restaurant / Level 4 out-of-scope references & internal GRO-DOC-STD-1.0 code from visible PDF
 *  - Shows L1/L2 acoustic balcony & L1 support-space notes ONLY when relevant to selected spaces
 */
export function buildCorporateQuoteHtml(
    snapshot: QuotePdfSnapshot,
    options: RenderQuoteHtmlOptions = {}
): string {
    const loc = snapshot.locale;
    const t = COPY_BY_LOCALE[loc];
    const c = CORPORATE_BRAND_COLORS;
    const verLabel = `V${String(snapshot.version_no).padStart(2, '0')}`;
    const docTitleBase = snapshot.file_name.replace(/\.pdf$/i, '');
    const serifFont = loc === 'el' ? CORPORATE_TYPOGRAPHY.greekSerifStack : CORPORATE_TYPOGRAPHY.serifStack;

    const origin =
        options.assetOrigin ??
        (typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '');
    const resolvedPhotoSrc =
        options.photoSrcOverride ??
        (snapshot.photo_public_path.startsWith('http') || snapshot.photo_public_path.startsWith('data:')
            ? snapshot.photo_public_path
            : `${origin}${snapshot.photo_public_path}`);

    const heroMeta = selectHeroVisualForSpaces(snapshot.selected_space_codes);
    const spaceTitles = snapshot.selected_space_codes
        .map((code) => SPACE_VISUAL_ASSETS[code]?.spaceTitle[loc] || code)
        .join(' · ');

    const includesL1 = snapshot.selected_space_codes.includes('L1') || snapshot.selected_space_codes.includes('ALL');
    const includesL2 = snapshot.selected_space_codes.includes('L2') || snapshot.selected_space_codes.includes('ALL');
    const includeAcousticBalconyNote = includesL1 || includesL2;

    const halfEur = Number((snapshot.total_eur / 2).toFixed(2));
    const remainderEur = Number((snapshot.total_eur - halfEur).toFixed(2));
    const firstEurFormatted = formatDocumentEur(halfEur, loc);
    const secondEurFormatted = formatDocumentEur(remainderEur, loc);

    const setupSpan = formatDateSpan(snapshot.setup_start_date, snapshot.setup_end_date, loc);
    const eventSpan = formatDateSpan(snapshot.event_start_date, snapshot.event_end_date, loc);
    const teardownSpan = formatDateSpan(snapshot.teardown_start_date, snapshot.teardown_end_date, loc);

    // Aggregate strictly into the 6 approved main pricing groups; hide zero/unused groups.
    const rows: Array<{ group: string; details: string; amount: number }> = [];

    if (snapshot.space_subtotal_eur > 0) {
        const spaceDetailParts = snapshot.items
            .filter((it) => it.item_type === 'space_event_days')
            .map((it) => {
                const spName = it.space_code ? SPACE_VISUAL_ASSETS[it.space_code]?.spaceTitle[loc] || it.space_code : it.label;
                return `${escapeHtml(spName)} (${escapeHtml(t.eventDaysUnit(it.quantity))} × ${escapeHtml(formatDocumentEur(it.unit_price_eur, loc))})`;
            });
        const includedNote = `<div class="inc-note">${escapeHtml(t.includedDaysBadge(snapshot.included_setup_days, snapshot.included_teardown_days))}</div>`;
        rows.push({
            group: t.groupVenueHire,
            details: `${spaceDetailParts.join('<br/>')}${includedNote}`,
            amount: snapshot.space_subtotal_eur,
        });
    }

    if (snapshot.extra_days_subtotal_eur > 0) {
        const extraSetup = Math.max(0, snapshot.setup_days - snapshot.included_setup_days);
        const extraTeardown = Math.max(0, snapshot.teardown_days - snapshot.included_teardown_days);
        rows.push({
            group: t.groupExtraDays,
            details: escapeHtml(t.extraDaysDesc(extraSetup, extraTeardown, snapshot.extra_day_rate_pct)),
            amount: snapshot.extra_days_subtotal_eur,
        });
    }

    const serviceOrder: ServiceGroupKey[] = ['energy_tech', 'extra_security', 'cleaning', 'other'];
    for (const grp of serviceOrder) {
        const matched = snapshot.items.filter(
            (it) => it.item_type === 'service' && it.service_group === grp && it.line_total_eur > 0
        );
        if (matched.length === 0) continue;
        const sum = Number(matched.reduce((acc, it) => acc + it.line_total_eur, 0).toFixed(2));
        const desc = matched
            .map((it) => escapeHtml(it.description || it.label))
            .filter(Boolean)
            .join(' · ');
        rows.push({
            group: t.groupServices[grp],
            details: desc || '—',
            amount: sum,
        });
    }

    const pricingRowsHtml = rows
        .map(
            (r) => `
            <tr>
                <td class="col-group">${escapeHtml(r.group)}</td>
                <td class="col-details">${r.details}</td>
                <td class="col-amount">${escapeHtml(formatDocumentEur(r.amount, loc))}</td>
            </tr>`
        )
        .join('');

    const inlineLogo = CORPORATE_IDENTITY.officialEmblemSvg.replace(
        '<svg ',
        '<svg class="brand-emblem" aria-label="Galata Rum Okulu 1885" '
    );

    const toolbarHtml = options.hideScreenToolbar
        ? ''
        : `
    <div class="screen-toolbar">
        <div class="toolbar-meta">
            <strong>${escapeHtml(t.fileNameHintLabel)}:</strong>
            <code>${escapeHtml(snapshot.file_name)}</code>
        </div>
        <button type="button" class="toolbar-btn" onclick="window.print()">${escapeHtml(t.printBtnLabel)}</button>
    </div>`;

    const draftRibbon = snapshot.is_draft
        ? `<div class="draft-strip"><span class="draft-pill">${escapeHtml(t.draftBadge)}</span><span>${escapeHtml(t.draftNotice)}</span></div>`
        : '';

    const testRibbon = snapshot.is_synthetic_test
        ? `<div class="test-strip">${escapeHtml(t.syntheticTestNotice)}</div>`
        : '';

    const notesSectionHtml = snapshot.commercial_terms_note
        ? `
        <section class="terms-block">
            <h3>${escapeHtml(t.termsNotesTitle)}</h3>
            <p class="custom-note">${escapeHtml(snapshot.commercial_terms_note)}</p>
        </section>`
        : '';

    const instName = CORPORATE_IDENTITY.institutionName[loc];
    const fullAddress = CORPORATE_IDENTITY.contact.fullAddress[loc];

    return `<!doctype html>
<html lang="${loc}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="gro-document-standard" content="${escapeHtml(snapshot.document_standard_version)}" />
<meta name="gro-quote-ref" content="${escapeHtml(snapshot.reference_code)}-${escapeHtml(verLabel)}" />
<title>${escapeHtml(docTitleBase)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="${CORPORATE_TYPOGRAPHY.googleFontsHref}" rel="stylesheet" />
<style>
  @page {
    size: A4 portrait;
    margin: 11mm 14mm 11mm 14mm;
  }

  * { box-sizing: border-box; }

  html, body {
    margin: 0;
    padding: 0;
    background: #ece8e0;
    color: ${c.ink};
    font-family: ${CORPORATE_TYPOGRAPHY.sansStack};
    font-size: 9.2pt;
    line-height: 1.48;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  .screen-toolbar {
    position: sticky;
    top: 0;
    z-index: 100;
    background: ${c.charcoal};
    color: #fff;
    padding: 10px 24px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    font-size: 12.5px;
    border-bottom: 2px solid ${c.brassGold};
  }
  .toolbar-meta code {
    background: rgba(255,255,255,0.12);
    padding: 2px 7px;
    border-radius: 4px;
    margin-left: 6px;
    color: #f5e6c8;
  }
  .toolbar-btn {
    background: ${c.brassGold};
    color: ${c.charcoal};
    border: none;
    border-radius: 6px;
    padding: 7px 14px;
    font-weight: 700;
    font-size: 12.5px;
    cursor: pointer;
    font-family: inherit;
  }

  .doc-sheet {
    width: 210mm;
    min-height: 297mm;
    margin: 18px auto;
    background: ${c.white};
    padding: 11mm 14mm 11mm 14mm;
    box-shadow: 0 12px 40px rgba(0, 0, 0, 0.12);
    display: flex;
    flex-direction: column;
    position: relative;
  }

  .doc-sheet--page2 {
    page-break-before: always;
    break-before: page;
  }

  /* Header */
  .letterhead {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 14px;
    padding-bottom: 8px;
    border-bottom: 1.5px solid ${c.brassGold};
    margin-bottom: 9px;
  }
  .brand-lockup {
    display: flex;
    align-items: center;
    gap: 11px;
  }
  .brand-emblem {
    width: 40px;
    height: 41px;
    flex-shrink: 0;
  }
  .brand-emblem .cls-1 {
    fill: ${c.charcoal};
  }
  .brand-eyebrow {
    font-size: 6.9pt;
    font-weight: 600;
    letter-spacing: 0.16em;
    color: ${c.brassGoldText};
    text-transform: uppercase;
    margin-bottom: 2px;
  }
  .brand-name {
    font-family: ${serifFont};
    font-size: 13.5pt;
    font-weight: 600;
    color: ${c.charcoal};
    margin: 0;
    line-height: 1.18;
  }
  .doc-heading-right {
    text-align: right;
  }
  .doc-eyebrow {
    font-size: 6.9pt;
    font-weight: 700;
    letter-spacing: 0.18em;
    color: ${c.brassGoldText};
    text-transform: uppercase;
  }
  .doc-title {
    font-family: ${serifFont};
    font-size: 16pt;
    font-weight: 600;
    color: ${c.charcoal};
    margin: 2px 0 0;
    line-height: 1.15;
  }

  /* Notices */
  .draft-strip {
    display: flex;
    align-items: center;
    gap: 8px;
    background: ${c.draftBg};
    border: 1px solid ${c.draftBorder};
    border-radius: 3px;
    padding: 5px 10px;
    margin-bottom: 7px;
    font-size: 7.5pt;
    color: ${c.draftText};
    line-height: 1.35;
  }
  .draft-pill {
    display: inline-block;
    background: ${c.charcoal};
    color: #f4e7c8;
    font-weight: 700;
    font-size: 6.7pt;
    letter-spacing: 0.1em;
    padding: 2px 6px;
    border-radius: 2px;
    white-space: nowrap;
  }
  .test-strip {
    background: #f5f5f5;
    border-left: 3px solid #6b7280;
    padding: 4px 9px;
    margin-bottom: 7px;
    font-size: 7.3pt;
    color: #4b5563;
  }

  /* Metadata strip */
  .meta-strip {
    display: grid;
    grid-template-columns: 1.25fr 1.1fr 1.1fr 0.7fr;
    gap: 10px;
    background: ${c.parchmentCream};
    border-top: 1px solid ${c.hairline};
    border-bottom: 1px solid ${c.hairline};
    padding: 7px 10px;
    margin-bottom: 10px;
  }
  .meta-item label {
    display: block;
    font-size: 6.7pt;
    font-weight: 600;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: ${c.inscription};
    margin-bottom: 1px;
  }
  .meta-item span {
    font-size: 8.8pt;
    font-weight: 600;
    color: ${c.charcoal};
  }

  /* Editorial Venue Photo */
  .hero-figure {
    margin: 0 0 11px;
    border: 1px solid ${c.hairline};
    border-radius: 3px;
    overflow: hidden;
    background: ${c.stoneGray};
  }
  .hero-figure img {
    display: block;
    width: 100%;
    height: 35mm;
    object-fit: cover;
    object-position: center 55%;
  }
  .hero-figure figcaption {
    font-size: 7.2pt;
    color: ${c.inscription};
    padding: 4.5px 10px;
    background: ${c.parchmentCream};
    border-top: 1px solid ${c.hairline};
  }

  /* Light Editorial 2-Col Info Grid (reduced visual density) */
  .info-grid {
    display: grid;
    grid-template-columns: 0.92fr 1.28fr;
    gap: 18px;
    margin-bottom: 12px;
    padding-bottom: 10px;
    border-bottom: 1px solid ${c.hairline};
  }
  .info-panel {
    padding: 2px 0;
  }
  .panel-title {
    font-size: 7.1pt;
    font-weight: 700;
    letter-spacing: 0.15em;
    text-transform: uppercase;
    color: ${c.brassGoldText};
    margin: 0 0 7px;
  }
  .kv-row {
    display: grid;
    grid-template-columns: 82px 1fr;
    gap: 8px;
    font-size: 8.2pt;
    line-height: 1.4;
    margin-bottom: 3.5px;
    align-items: baseline;
  }
  .kv-row:last-child { margin-bottom: 0; }
  .kv-k {
    color: ${c.inscription};
    font-size: 7.7pt;
  }
  .kv-v {
    color: ${c.charcoal};
    font-weight: 400;
    word-break: break-word;
  }
  .kv-v strong { font-weight: 600; }

  /* Pricing Table */
  .pricing-title {
    font-family: ${serifFont};
    font-size: 11.5pt;
    font-weight: 600;
    color: ${c.charcoal};
    margin: 0 0 7px;
  }
  table.pricing {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 10px;
  }
  table.pricing thead {
    display: table-header-group;
  }
  table.pricing th {
    text-align: left;
    font-size: 7.1pt;
    font-weight: 700;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: ${c.brassGoldText};
    background: ${c.stoneGray};
    border-top: 1px solid ${c.brassGold};
    border-bottom: 1px solid ${c.brassGold};
    padding: 6.5px 9px;
  }
  table.pricing th.col-amount,
  table.pricing td.col-amount {
    text-align: right;
    white-space: nowrap;
  }
  table.pricing td {
    padding: 6px 9px;
    border-bottom: 1px solid ${c.hairline};
    vertical-align: top;
    font-size: 8.2pt;
  }
  table.pricing td.col-group {
    width: 27%;
    font-weight: 600;
    color: ${c.charcoal};
  }
  table.pricing td.col-details {
    color: ${c.ink};
    line-height: 1.38;
  }
  table.pricing td.col-amount {
    width: 20%;
    font-weight: 700;
    color: ${c.charcoal};
    font-variant-numeric: lining-nums tabular-nums;
  }
  .inc-note {
    margin-top: 3px;
    font-size: 7.5pt;
    color: ${c.brassGoldText};
    font-weight: 600;
  }

  /* Grand Total */
  .total-box {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 14px;
    background: ${c.charcoal};
    color: ${c.white};
    padding: 10px 14px;
    border-radius: 3px;
    border-left: 4px solid ${c.brassGold};
    margin-bottom: 8px;
    break-inside: avoid;
  }
  .total-label {
    font-size: 7.6pt;
    font-weight: 700;
    letter-spacing: 0.14em;
    color: #e6d5b2;
  }
  .total-sub {
    font-size: 7.3pt;
    color: #cbd5e1;
    margin-top: 2px;
  }
  .total-value {
    font-family: ${serifFont};
    font-size: 16pt;
    font-weight: 700;
    color: ${c.white};
    white-space: nowrap;
    font-variant-numeric: lining-nums tabular-nums;
  }

  /* Page 2 Terms */
  .p2-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding-bottom: 8px;
    border-bottom: 1px solid ${c.brassGold};
    margin-bottom: 15px;
  }
  .p2-header-left {
    display: flex;
    align-items: center;
    gap: 9px;
  }
  .p2-header .brand-emblem {
    width: 28px;
    height: 29px;
  }
  .p2-header-title {
    font-family: ${serifFont};
    font-size: 10.5pt;
    font-weight: 600;
    color: ${c.charcoal};
  }
  .p2-header-ref {
    font-size: 8pt;
    color: ${c.inscription};
    font-weight: 600;
  }
  .p2-main-title {
    font-family: ${serifFont};
    font-size: 15.5pt;
    font-weight: 600;
    color: ${c.charcoal};
    margin: 2px 0 14px;
  }
  .terms-block {
    margin-bottom: 14px;
    break-inside: avoid;
  }
  .terms-block h3 {
    font-family: ${serifFont};
    font-size: 10.5pt;
    font-weight: 600;
    color: ${c.charcoal};
    margin: 0 0 6px;
    padding-bottom: 3px;
    border-bottom: 1px solid ${c.hairline};
  }
  .terms-block ul {
    margin: 0;
    padding-left: 16px;
  }
  .terms-block li {
    margin-bottom: 5px;
    font-size: 8.6pt;
    color: ${c.ink};
    line-height: 1.5;
  }
  .custom-note {
    margin: 0;
    padding: 9px 12px;
    background: ${c.parchmentCream};
    border-left: 3px solid ${c.brassGold};
    font-size: 8.6pt;
    color: ${c.ink};
    white-space: pre-wrap;
  }

  .contact-card {
    margin-top: 10px;
    background: ${c.parchmentCream};
    border: 1px solid ${c.hairline};
    border-top: 2px solid ${c.brassGold};
    border-radius: 3px;
    padding: 12px 14px;
    break-inside: avoid;
  }
  .contact-grid {
    display: grid;
    grid-template-columns: 1.5fr 1fr;
    gap: 10px 18px;
    font-size: 8.4pt;
  }
  .contact-grid label {
    display: block;
    font-size: 6.8pt;
    font-weight: 700;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: ${c.brassGoldText};
    margin-bottom: 1px;
  }

  /* Running Footer */
  .doc-footer {
    margin-top: auto;
    padding-top: 8px;
    border-top: 1px solid ${c.hairline};
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 7.4pt;
    color: ${c.inscription};
  }

  @media print {
    html, body {
      background: #ffffff;
    }
    .screen-toolbar {
      display: none !important;
    }
    .doc-sheet {
      width: auto;
      min-height: 266mm;
      margin: 0;
      padding: 0;
      box-shadow: none;
    }
  }
</style>
</head>
<body>
  ${toolbarHtml}

  <!-- PAGE 1: VENUE HIRE PROPOSAL -->
  <article class="doc-sheet doc-sheet--page1">
    <header class="letterhead">
      <div class="brand-lockup">
        ${inlineLogo}
        <div>
          <div class="brand-eyebrow">${escapeHtml(CORPORATE_IDENTITY.establishedLabel[loc])}</div>
          <h1 class="brand-name">${escapeHtml(instName)}</h1>
        </div>
      </div>
      <div class="doc-heading-right">
        <div class="doc-eyebrow">${escapeHtml(t.docEyebrow)}</div>
        <div class="doc-title">${escapeHtml(t.docTitle)}</div>
      </div>
    </header>

    ${draftRibbon}
    ${testRibbon}

    <section class="meta-strip">
      <div class="meta-item">
        <label>${escapeHtml(t.refLabel)}</label>
        <span>${escapeHtml(snapshot.reference_code)} · ${escapeHtml(verLabel)}</span>
      </div>
      <div class="meta-item">
        <label>${escapeHtml(t.dateLabel)}</label>
        <span>${escapeHtml(formatDocumentDate(snapshot.quote_date, loc))}</span>
      </div>
      <div class="meta-item">
        <label>${escapeHtml(t.validUntilLabel)}</label>
        <span>${snapshot.valid_until ? escapeHtml(formatDocumentDate(snapshot.valid_until, loc)) : '—'}</span>
      </div>
      <div class="meta-item">
        <label>${escapeHtml(t.currencyLabel)}</label>
        <span>${escapeHtml(t.currencyValue)}</span>
      </div>
    </section>

    <figure class="hero-figure">
      <img src="${escapeHtml(resolvedPhotoSrc)}" alt="${escapeHtml(heroMeta.spaceTitle[loc])}" />
      <figcaption>${escapeHtml(heroMeta.caption[loc])}</figcaption>
    </figure>

    <section class="info-grid">
      <div class="info-panel">
        <h2 class="panel-title">${escapeHtml(t.clientSection)}</h2>
        <div class="kv-row">
          <div class="kv-k">${escapeHtml(t.clientContact)}</div>
          <div class="kv-v"><strong>${escapeHtml(snapshot.customer_name)}</strong></div>
        </div>
        ${
            snapshot.company_name
                ? `<div class="kv-row"><div class="kv-k">${escapeHtml(t.companyAgency)}</div><div class="kv-v">${escapeHtml(snapshot.company_name)}</div></div>`
                : ''
        }
        ${
            snapshot.end_client_name && snapshot.end_client_name !== snapshot.company_name
                ? `<div class="kv-row"><div class="kv-k">${escapeHtml(t.endBrand)}</div><div class="kv-v">${escapeHtml(snapshot.end_client_name)}</div></div>`
                : ''
        }
        ${
            snapshot.customer_email
                ? `<div class="kv-row"><div class="kv-k">${escapeHtml(t.emailLabel)}</div><div class="kv-v">${escapeHtml(snapshot.customer_email)}</div></div>`
                : ''
        }
        ${
            snapshot.customer_phone
                ? `<div class="kv-row"><div class="kv-k">${escapeHtml(t.phoneLabel)}</div><div class="kv-v">${escapeHtml(snapshot.customer_phone)}</div></div>`
                : ''
        }
      </div>

      <div class="info-panel">
        <h2 class="panel-title">${escapeHtml(t.eventSection)}</h2>
        <div class="kv-row">
          <div class="kv-k">${escapeHtml(t.eventTitleLabel)}</div>
          <div class="kv-v"><strong>${escapeHtml(snapshot.event_title || snapshot.event_type || t.notSpecified)}</strong></div>
        </div>
        <div class="kv-row">
          <div class="kv-k">${escapeHtml(t.spacesLabel)}</div>
          <div class="kv-v">${escapeHtml(spaceTitles)}</div>
        </div>
        ${
            setupSpan
                ? `<div class="kv-row"><div class="kv-k">${escapeHtml(t.setupDatesLabel)}</div><div class="kv-v">${escapeHtml(setupSpan)}</div></div>`
                : ''
        }
        <div class="kv-row">
          <div class="kv-k">${escapeHtml(t.eventDatesLabel)}</div>
          <div class="kv-v"><strong>${escapeHtml(eventSpan || t.notSpecified)}</strong></div>
        </div>
        ${
            teardownSpan
                ? `<div class="kv-row"><div class="kv-k">${escapeHtml(t.teardownDatesLabel)}</div><div class="kv-v">${escapeHtml(teardownSpan)}</div></div>`
                : ''
        }
        ${
            snapshot.event_purpose
                ? `<div class="kv-row"><div class="kv-k">${escapeHtml(t.scopeLabel)}</div><div class="kv-v">${escapeHtml(snapshot.event_purpose)}</div></div>`
                : ''
        }
      </div>
    </section>

    <section>
      <h2 class="pricing-title">${escapeHtml(t.pricingHeading)}</h2>
      <table class="pricing">
        <thead>
          <tr>
            <th>${escapeHtml(t.colGroup)}</th>
            <th>${escapeHtml(t.colDetails)}</th>
            <th class="col-amount">${escapeHtml(t.colAmount)}</th>
          </tr>
        </thead>
        <tbody>
          ${pricingRowsHtml}
        </tbody>
      </table>

      <div class="total-box">
        <div>
          <div class="total-label">${escapeHtml(t.grandTotalLabel)}</div>
          <div class="total-sub">${escapeHtml(t.grandTotalSubnote)}</div>
        </div>
        <div class="total-value">${escapeHtml(formatDocumentEur(snapshot.total_eur, loc))}</div>
      </div>
    </section>

    <footer class="doc-footer">
      <span>${escapeHtml(t.footerNote)} · ${escapeHtml(snapshot.reference_code)} · ${escapeHtml(verLabel)}</span>
      <span>${escapeHtml(t.pageOf(1, 2))}</span>
    </footer>
  </article>

  <!-- PAGE 2: TERMS & INSTITUTIONAL CONTACT -->
  <article class="doc-sheet doc-sheet--page2">
    <header class="p2-header">
      <div class="p2-header-left">
        ${inlineLogo}
        <span class="p2-header-title">${escapeHtml(instName)}</span>
      </div>
      <div class="p2-header-ref">${escapeHtml(snapshot.reference_code)} · ${escapeHtml(verLabel)}</div>
    </header>

    <div class="doc-eyebrow">${escapeHtml(t.page2Eyebrow)}</div>
    <h2 class="p2-main-title">${escapeHtml(t.page2Title)}</h2>

    <section class="terms-block">
      <h3>${escapeHtml(t.termsPaymentTitle)}</h3>
      <ul>
        ${t.termsPaymentBullets(firstEurFormatted, secondEurFormatted).map((b) => `<li>${escapeHtml(b)}</li>`).join('')}
      </ul>
    </section>

    <section class="terms-block">
      <h3>${escapeHtml(t.termsScopeTitle)}</h3>
      <ul>
        ${t.termsScopeBullets(snapshot.included_setup_days, snapshot.included_teardown_days, snapshot.extra_day_rate_pct, spaceTitles, includesL1).map((b) => `<li>${escapeHtml(b)}</li>`).join('')}
      </ul>
    </section>

    <section class="terms-block">
      <h3>${escapeHtml(t.termsHeritageTitle)}</h3>
      <ul>
        ${t.termsHeritageBullets(includeAcousticBalconyNote).map((b) => `<li>${escapeHtml(b)}</li>`).join('')}
      </ul>
    </section>

    ${notesSectionHtml}

    <section class="contact-card">
      <h3 class="panel-title" style="margin-bottom:8px;">${escapeHtml(t.contactTitle)}</h3>
      <div class="contact-grid">
        <div>
          <label>${escapeHtml(t.addressLabel)}</label>
          <div><strong>${escapeHtml(instName)}</strong><br/>${escapeHtml(fullAddress)}</div>
        </div>
        <div>
          <label>${escapeHtml(t.phoneLabel)}</label>
          <div>${escapeHtml(CORPORATE_IDENTITY.contact.phone)}</div>
          <label style="margin-top:6px;">${escapeHtml(t.emailLabel)} / ${escapeHtml(t.webLabel)}</label>
          <div>${escapeHtml(CORPORATE_IDENTITY.contact.email)} · ${escapeHtml(CORPORATE_IDENTITY.contact.website)}</div>
        </div>
      </div>
    </section>

    <footer class="doc-footer">
      <span>${escapeHtml(t.footerNote)} · ${escapeHtml(snapshot.reference_code)} · ${escapeHtml(verLabel)}</span>
      <span>${escapeHtml(t.pageOf(2, 2))}</span>
    </footer>
  </article>
</body>
</html>`;
}
