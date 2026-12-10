import { formatDateTr, formatSpacesTr } from './domain';
import type { EmailTemplateCode, VenueLocale, VenueRequest } from './types';

export type SmartEventCategory = 'shoot' | 'exhibition' | 'conference' | 'general';

export const SMART_CATEGORY_LABELS_TR: Record<SmartEventCategory, string> = {
    shoot: 'Çekim / Prodüksiyon',
    exhibition: 'Sergi / Sanat',
    conference: 'Konferans / Lansman / Davet',
    general: 'Genel Etkinlik',
};

export interface SmartQuestionOption {
    id: string;
    labelTr: string;
    bulletTr: string;
    bulletEn: string;
    bulletEl: string;
    defaultChecked: boolean;
}

export function detectSmartEventCategory(request: VenueRequest): SmartEventCategory {
    const hay = [request.event_type, request.event_title, request.raw_inquiry_text]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

    if (/çekim|cekim|prodüksiyon|produksiyon|film|fotoğraf|fotograf|dergi|klip|shoot|photo|video|cinema|reklam|editorial|φωτογρ|κινηματογρ/.test(hay)) {
        return 'shoot';
    }
    if (/sergi|bienal|galeri|sanat|enstalasyon|exhibition|gallery|art|biennial|έκθεση|τέχνη/.test(hay)) {
        return 'exhibition';
    }
    if (/konferans|seminer|zirve|panel|söyleşi|soylesi|lansman|toplantı|toplanti|konser|resital|davet|gala|conference|seminar|summit|launch|concert|συνέδριο|εκδήλωση/.test(hay)) {
        return 'conference';
    }
    return 'general';
}

export function getSmartQuestionOptions(
    category: SmartEventCategory,
    request: VenueRequest
): SmartQuestionOption[] {
    const hasCompany = Boolean(request.company_name?.trim() || request.organizer_name?.trim());
    const hasDate = Boolean(request.event_start_date);
    const hasGuests = Boolean(request.estimated_guests || request.guest_count_label?.trim());
    const hasSpaces = request.selected_space_codes.length > 0;
    const hasTech = Boolean(request.technical_needs?.trim());

    if (category === 'shoot') {
        return [
            {
                id: 'shoot_brief',
                labelTr: 'Çekim brief’i & çekim yapılacak katlar',
                bulletTr: hasSpaces
                    ? `Çekim kapsamı ve kısa brief (fotoğraf/video içeriği ve ${formatSpacesTr(request.selected_space_codes)} içinde öncelikli kullanılacak bölümler)`
                    : 'Çekim kapsamı, kısa brief (fotoğraf/video içeriği) ve çekim yapmayı planladığınız katlar',
                bulletEn: 'Brief shoot overview (photo/video format and preferred floors/areas)',
                bulletEl: 'Σύντομη περιγραφή της φωτογράφισης/κινηματογράφησης και των επιθυμητών χώρων',
                defaultChecked: true,
            },
            {
                id: 'shoot_hours',
                labelTr: 'Giriş–çıkış saat aralığı',
                bulletTr: hasDate
                    ? `${formatDateTr(request.event_start_date)} günü için öngörülen giriş–çıkış saat aralığı (hazırlık, çekim ve toparlanma dahil)`
                    : 'Öngörülen çekim tarihi ve giriş–çıkış saat aralığı (hazırlık ve toparlanma dahil)',
                bulletEn: 'Proposed arrival and wrap hours (including setup and pack-down)',
                bulletEl: 'Προβλεπόμενο ωράριο εισόδου και αποχώρησης (μαζί με προετοιμασία και αποξήλωση)',
                defaultChecked: true,
            },
            {
                id: 'shoot_crew',
                labelTr: 'Ekip ve oyuncu/model sayısı',
                bulletTr: 'Çekim ekibi, oyuncu/model ve prodüksiyon toplam kişi sayısı',
                bulletEn: 'Total crew, talent, and production team headcount',
                bulletEl: 'Συνολικός αριθμός συνεργείου και συμμετεχόντων',
                defaultChecked: !hasGuests,
            },
            {
                id: 'shoot_equipment',
                labelTr: 'Işık, jeneratör ve ekipman listesi',
                bulletTr: 'Kullanılacak ışık, kamera, jeneratör veya set/dekor ekipmanları (tescilli tarihi yapı koruma kontrolü için)',
                bulletEn: 'Lighting, camera, generator, or set equipment list (for heritage building protection review)',
                bulletEl: 'Εξοπλισμός φωτισμού, γεννήτριας ή σκηνικών (για τον έλεγχο προστασίας του διατηρητέου κτηρίου)',
                defaultChecked: true,
            },
            {
                id: 'shoot_brand',
                labelTr: 'Yayın mecrası / marka bilgisi',
                bulletTr: 'Çekimin yayınlanacağı mecra, marka veya kurum bilgisi',
                bulletEn: 'Publishing outlet, brand, or commissioning organization details',
                bulletEl: 'Φορέας, επωνυμία ή μέσο δημοσίευσης της παραγωγής',
                defaultChecked: !hasCompany,
            },
        ];
    }

    if (category === 'exhibition') {
        return [
            {
                id: 'exh_concept',
                labelTr: 'Sergi konsepti & küratör/sanatçı bilgisi',
                bulletTr: 'Sergi konsepti, sanatçı/küratör bilgisi ve varsa kısa sunum/brief dosyası',
                bulletEn: 'Exhibition concept, artist/curator details, and brief if available',
                bulletEl: 'Περιεχόμενο έκθεσης, επιμελητής/καλλιτέχνες και σύντομη παρουσίαση',
                defaultChecked: true,
            },
            {
                id: 'exh_dates',
                labelTr: 'Kurulum – sergi – söküm tarihleri',
                bulletTr: hasDate
                    ? `${formatDateTr(request.event_start_date)} etrafında planlanan kurulum, sergi ve söküm gün sayısı ile ziyaret saatleri`
                    : 'Öngörülen kurulum, sergi ve söküm tarih aralığı ile ziyaret saatleri',
                bulletEn: 'Setup, exhibition, and teardown dates along with visiting hours',
                bulletEl: 'Ημερομηνίες στησίματος, έκθεσης, αποξήλωσης και ωράριο επισκέψεων',
                defaultChecked: true,
            },
            {
                id: 'exh_install',
                labelTr: 'Duvara müdahalesiz kurulum & aydınlatma',
                bulletTr: 'Eserlerin sergilenme biçimi (tarihi duvar/zemine müdahalesiz pano, kaide ve aydınlatma ihtiyacı)',
                bulletEn: 'Installation method (non-invasive display panels, plinths, and lighting needs for our heritage walls)',
                bulletEl: 'Τρόπος εγκατάστασης έργων (χωρίς παρεμβάσεις στους ιστορικούς τοίχους, πάνελ και φωτισμός)',
                defaultChecked: true,
            },
            {
                id: 'exh_opening',
                labelTr: 'Açılış daveti & ziyaretçi yoğunluğu',
                bulletTr: 'Açılış resepsiyonu planlanıyorsa tahmini katılımcı sayısı ve catering tercihi',
                bulletEn: 'Expected opening reception attendance and catering preference, if any',
                bulletEl: 'Εκτιμώμενος αριθμός επισκεπτών σε τυχόν εγκαίνια και ανάγκες catering',
                defaultChecked: !hasGuests,
            },
        ];
    }

    if (category === 'conference') {
        return [
            {
                id: 'conf_program',
                labelTr: 'Program akışı & konuşmacılar',
                bulletTr: 'Etkinlik programı, saat akışı ve varsa konuşmacı/iş ortağı bilgileri',
                bulletEn: 'Event schedule, program outline, and speakers/partners if applicable',
                bulletEl: 'Πρόγραμμα εκδήλωσης, ωράριο και ομιλητές/συνεργάτες',
                defaultChecked: true,
            },
            {
                id: 'conf_dates',
                labelTr: 'Kurulum – etkinlik – söküm saatleri',
                bulletTr: hasDate
                    ? `${formatDateTr(request.event_start_date)} tarihi için kurulum, etkinlik ve söküm saat aralığı`
                    : 'Planlanan kurulum, etkinlik ve söküm tarihleri ile saatleri',
                bulletEn: 'Setup, event, and teardown dates and hours',
                bulletEl: 'Ημερομηνίες και ώρες προετοιμασίας, εκδήλωσης και αποξήλωσης',
                defaultChecked: true,
            },
            {
                id: 'conf_guests',
                labelTr: 'Katılımcı sayısı & oturma düzeni',
                bulletTr: 'Tahmini katılımcı sayısı, davetli profili ve öngörülen oturma/yerleşim düzeni',
                bulletEn: 'Estimated attendance, guest profile, and preferred seating layout',
                bulletEl: 'Εκτιμώμενος αριθμός συμμετεχόντων και διάταξη χώρου',
                defaultChecked: !hasGuests,
            },
            {
                id: 'conf_av',
                labelTr: 'Ses/ışık (AV) ve catering ihtiyacı',
                bulletTr: 'Ses, ışık, projeksiyon/LED ekran ve catering ihtiyaçları',
                bulletEn: 'Audio-visual (AV), staging, and catering requirements',
                bulletEl: 'Ανάγκες ήχου/φωτισμού (AV) και catering',
                defaultChecked: !hasTech,
            },
            {
                id: 'conf_org',
                labelTr: 'Organizatör / kurum bilgisi',
                bulletTr: 'Organizasyonu yürüten kurum veya marka bilgisi',
                bulletEn: 'Organizing agency and host brand/institution details',
                bulletEl: 'Στοιχεία διοργανωτή και φορέα',
                defaultChecked: !hasCompany,
            },
        ];
    }

    return [
        {
            id: 'gen_concept',
            labelTr: 'Etkinlik amacı & kısa konsept',
            bulletTr: 'Etkinliğin amacı, kısa konsept özeti ve varsa brief dosyası',
            bulletEn: 'Event purpose, brief concept overview, and deck if available',
            bulletEl: 'Σκοπός και σύντομη περιγραφή της εκδήλωσης',
            defaultChecked: true,
        },
        {
            id: 'gen_dates',
            labelTr: 'Kurulum – etkinlik – söküm saatleri',
            bulletTr: hasDate
                ? `${formatDateTr(request.event_start_date)} günü için kurulum, etkinlik ve söküm saatleri`
                : 'Öngörülen kurulum, etkinlik ve söküm tarihleri ile saatleri',
            bulletEn: 'Proposed setup, event, and teardown dates and hours',
            bulletEl: 'Προβλεπόμενες ημερομηνίες και ώρες προετοιμασίας, εκδήλωσης και αποξήλωσης',
            defaultChecked: true,
        },
        {
            id: 'gen_guests',
            labelTr: 'Tahmini katılımcı sayısı',
            bulletTr: 'Tahmini katılımcı sayısı ve kullanım düzeni',
            bulletEn: 'Estimated attendance and preferred spatial layout',
            bulletEl: 'Εκτιμώμενος αριθμός συμμετεχόντων',
            defaultChecked: !hasGuests,
        },
        {
            id: 'gen_tech',
            labelTr: 'Teknik ve operasyonel ihtiyaçlar',
            bulletTr: 'Teknik (ses/ışık), dekorasyon veya catering ihtiyaçları',
            bulletEn: 'Technical (AV), decor, or catering requirements',
            bulletEl: 'Τεχνικές ανάγκες και τυχόν απαιτήσεις catering',
            defaultChecked: !hasTech,
        },
        {
            id: 'gen_org',
            labelTr: 'Kurum / organizatör bilgisi',
            bulletTr: 'Etkinliği düzenleyen kurum/marka bilgisi',
            bulletEn: 'Host institution or brand details',
            bulletEl: 'Στοιχεία φορέα ή διοργανωτή',
            defaultChecked: !hasCompany,
        },
    ];
}

export function composeHumanReplyEmail(params: {
    request: VenueRequest;
    locale: VenueLocale;
    templateCode: EmailTemplateCode;
    category: SmartEventCategory;
    selectedQuestionIds: string[];
}): { subject: string; body: string } {
    const { request, locale, templateCode, category, selectedQuestionIds } = params;
    const options = getSmartQuestionOptions(category, request);
    const chosen = options.filter((o) => selectedQuestionIds.includes(o.id));
    const dateTr = request.event_start_date ? formatDateTr(request.event_start_date) : '';
    const company = request.company_name?.trim() || '';
    const customer = request.customer_name.trim();
    const isE01 = templateCode === 'E01';

    const categoryNounTr: Record<SmartEventCategory, string> = {
        shoot: 'çekim prodüksiyonu',
        exhibition: 'sergi',
        conference: 'etkinlik',
        general: 'etkinlik',
    };

    const categoryNounEn: Record<SmartEventCategory, string> = {
        shoot: 'production/shoot',
        exhibition: 'exhibition',
        conference: 'event',
        general: 'event',
    };

    const categoryNounEl: Record<SmartEventCategory, string> = {
        shoot: 'φωτογράφιση/παραγωγή',
        exhibition: 'έκθεση',
        conference: 'εκδήλωση',
        general: 'εκδήλωση',
    };

    if (locale === 'en') {
        const refCtx = [
            dateTr ? `on ${dateTr}` : '',
            company ? `on behalf of ${company}` : '',
        ]
            .filter(Boolean)
            .join(' ');
        const subject = isE01
            ? `Galata Greek School — Regarding Your Inquiry (${request.reference_code})`
            : `Galata Greek School — Quick Follow-Up Details (${request.reference_code})`;
        const intro = isE01
            ? `Thank you for reaching out to Galata Greek School regarding your planned ${categoryNounEn[category]}${refCtx ? ` ${refCtx}` : ''}. We would be glad to review your request for our historic building in Karaköy.`
            : `Thank you again for your inquiry (${request.reference_code}). To finalize our suitability and availability review for your planned ${categoryNounEn[category]}${refCtx ? ` ${refCtx}` : ''}, could you share the remaining details below?`;
        const bullets = chosen.length
            ? `\n\n${isE01 ? 'To evaluate space suitability and availability promptly, could you share the following details?\n' : ''}${chosen.map((o) => `• ${o.bulletEn}`).join('\n')}`
            : '';
        const closing = isE01
            ? '\n\nPlease also find our corporate venue presentation attached for your review. Once we receive these details, we will confirm availability and get back to you promptly.'
            : '\n\nOnce we receive these details, we will complete our evaluation and get back to you promptly.';
        return {
            subject,
            body: `Dear ${customer},\n\n${intro}${bullets}${closing}\n\nKind regards,\nGalata Greek School Foundation – Cultural Center\n+90 212 244 86 36 | info@galatarumokulu.org | galatarumokulu.org`,
        };
    }

    if (locale === 'el') {
        const refCtx = [
            dateTr ? `στις ${dateTr}` : '',
            company ? `εκ μέρους του φορέα ${company}` : '',
        ]
            .filter(Boolean)
            .join(' ');
        const subject = isE01
            ? `Αστική Σχολή Γαλατά — Σχετικά με το Αίτημά σας (${request.reference_code})`
            : `Αστική Σχολή Γαλατά — Συμπληρωματικά Στοιχεία (${request.reference_code})`;
        const intro = isE01
            ? `Σας ευχαριστούμε για το ενδιαφέρον σας για την Αστική Σχολή Γαλατά σχετικά με τη σχεδιαζόμενη ${categoryNounEl[category]}${refCtx ? ` ${refCtx}` : ''}. Με χαρά θα αξιολογήσουμε το αίτημά σας.`
            : `Σχετικά με το αίτημά σας (${request.reference_code}), προκειμένου να ολοκληρώσουμε την αξιολόγηση διαθεσιμότητας και καταλληλότητας, θα θέλαμε να μοιραστείτε μαζί μας τα εξής στοιχεία:`;
        const bullets = chosen.length
            ? `\n\n${isE01 ? 'Για να αξιολογήσουμε έγκαιρα τη διαθεσιμότητα και τις προϋποθέσεις, θα μπορούσατε να μοιραστείτε τα παρακάτω στοιχεία;\n' : ''}${chosen.map((o) => `• ${o.bulletEl}`).join('\n')}`
            : '';
        const closing = isE01
            ? '\n\nΣας αποστέλλουμε επίσης συνημμένα την παρουσίαση των χώρων μας. Μόλις λάβουμε τα στοιχεία, θα επικοινωνήσουμε άμεσα μαζί σας.'
            : '\n\nΜόλις λάβουμε τα στοιχεία, θα επικοινωνήσουμε άμεσα μαζί σας.';
        return {
            subject,
            body: `Αξιότιμε/η ${customer},\n\n${intro}${bullets}${closing}\n\nΜε εκτίμηση,\nΑστική Σχολή Γαλατά – Πολιτιστικό Κέντρο\n+90 212 244 86 36 | info@galatarumokulu.org | galatarumokulu.org`,
        };
    }

    // Primary Turkish natural human reply
    const contextParts = [
        dateTr ? `${dateTr} tarihinde` : '',
        company ? `${company} adına` : '',
    ].filter(Boolean);
    const contextPhrase = contextParts.length ? `${contextParts.join(' ')} ` : '';
    const subject = isE01
        ? `Galata Rum Okulu — ${company ? `${company} ` : ''}Mekân Talebiniz Hakkında (${request.reference_code})`
        : `Galata Rum Okulu — Ek Bilgi Ricası (${request.reference_code})`;

    const intro = isE01
        ? `${contextPhrase}Galata Rum Okulu’nda gerçekleştirmeyi planladığınız ${categoryNounTr[category]} talebiniz için teşekkür ederiz (Ref: ${request.reference_code}).`
        : `${request.reference_code} numaralı ${categoryNounTr[category]} talebiniz için tekrar teşekkür ederiz.`;

    const leadQuestion =
        category === 'shoot'
            ? 'Karaköy’deki tescilli tarihi yapımızda çekim uygunluğunu ve koşulları hızla değerlendirebilmemiz için aşağıdaki detayları paylaşabilir misiniz?'
            : 'Karaköy’deki tescilli tarihi yapımızda mekân ve tarih uygunluğunu doğru şekilde değerlendirebilmemiz için aşağıdaki detayları paylaşabilir misiniz?';

    const bullets = chosen.length
        ? `\n\n${leadQuestion}\n${chosen.map((o) => `• ${o.bulletTr}`).join('\n')}`
        : '';

    const closing = isE01
        ? '\n\nEkte kurumsal mekân tanıtım kataloğumuzu da bilginize sunarız. Detayları paylaştığınızda tarih ve mekân uygunluğunu teyit ederek size en kısa sürede dönüş yapacağız.'
        : '\n\nBu bilgileri paylaştığınızda değerlendirmemizi tamamlayıp size en kısa sürede dönüş yapacağız.';

    return {
        subject,
        body: `Sayın ${customer},\n\n${intro}${bullets}${closing}\n\nSaygılarımızla,\nGalata Rum Okulu Vakfı – Kültür Merkezi\n+90 212 244 86 36 | info@galatarumokulu.org | galatarumokulu.org`,
    };
}
