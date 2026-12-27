import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PRODUCTION_SITE_ORIGIN = 'https://galatarumokulu.org';
const DEFAULT_OG_IMAGE = `${PRODUCTION_SITE_ORIGIN}/og-image.jpg`;
const ARCHIVE_PUBLIC_ENABLED = false;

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

const STATIC_PAGES = [
    {
        basePath: '/',
        changefreq: 'weekly',
        priority: '1.0',
        title: {
            tr: 'Galata Rum Okulu Vakfı - Kültür Merkezi | İstanbul',
            en: 'Galata Greek School | Cultural Center & Venue, Istanbul',
            el: 'Αστική Σχολή Γαλατά – Πολιτιστικό Κέντρο Κωνσταντινούπολη',
        },
        h1: {
            tr: 'Galata Rum Okulu Vakfı - Kültür Merkezi — The Modern Past',
            en: 'Galata Greek School Foundation — Cultural Center, Istanbul',
            el: 'Αστική Σχολή Γαλατά – Πολιτιστικό Κέντρο Κωνσταντινούπολης',
        },
        description: {
            tr: 'Karaköy’de 1910 tarihli neoklasik simge yapı Galata Rum Okulu Vakfı - Kültür Merkezi; çağdaş sanat sergileri, bienaller, tarihçe ve etkinlik mekanı.',
            en: 'Galata Greek School Foundation - Cultural Center in Karaköy, Istanbul: 1910 neoclassical landmark hosting contemporary art exhibitions, biennials, and events.',
            el: 'Αστική Σχολή Γαλατά – Πολιτιστικό Κέντρο στην Κωνσταντινούπολη: νεοκλασικό τοπόσημο του 1910 για σύγχρονη τέχνη, μπιενάλε, ιστορία και εκδηλώσεις.',
        },
    },
    {
        basePath: '/tarihce',
        changefreq: 'monthly',
        priority: '0.8',
        title: {
            tr: 'Tarihçe (1885–Günümüz) & Mimari | Galata Rum Okulu',
            en: 'History (1885–Present) & Architecture | Galata Greek School',
            el: 'Ιστορία (1885–Σήμερα) & Αρχιτεκτονική | Σχολή Γαλατά',
        },
        h1: {
            tr: '140 Yıllık Tarihçe (1885–Günümüz)',
            en: '140 Years of History (1885–Present)',
            el: '140 Χρόνια Ιστορίας (1885–Σήμερα)',
        },
        description: {
            tr: '1885 kuruluşundan 1910 neoklasik binanın açılışına, 2012 iadesinden AMMF restorasyonuna Galata Rum Okulu’nun kronolojisi, mimarları ve eğitim mirası.',
            en: 'Explore the 1885–present timeline of Galata Greek School in Istanbul: 1910 neoclassical architecture, 2012 community restitution, and the AMMF restoration.',
            el: 'Η ιστορία της Αστικής Σχολής Γαλατά από το 1885 και τα εγκαίνια του 1910 έως την απόδοση του 2012, την αποκατάσταση AMMF και το εκπαιδευτικό της έργο.',
        },
    },
    {
        basePath: '/arsiv',
        changefreq: 'weekly',
        priority: '0.9',
        title: {
            tr: 'Dijital Arşiv & Bellek | Galata Rum Okulu',
            en: 'Digital Archive & Memory | Galata Greek School',
            el: 'Ψηφιακό Αρχείο & Μνήμη | Αστική Σχολή Γαλατά',
        },
        h1: {
            tr: 'Arşiv — Galata Rum Okulu & İstanbul Rum Cemaatleri',
            en: 'Archive — Galata Greek School & Istanbul Greek Communities',
            el: 'Αρχείο — Αστική Σχολή Γαλατά & Ρωμαίικες Κοινότητες της Πόλης',
        },
        description: {
            tr: 'Galata Rum Okulu Vakfı - Kültür Merkezi ve İstanbul Rum toplumuna ait tarihi belge, fotoğraf ve eserlerin açık erişimli dijital arşivi.',
            en: 'Open-access digital archive of historical documents, photographs, and artifacts belonging to the Galata Greek School and the Istanbul Greek community.',
            el: 'Ψηφιακό αρχείο ανοιχτής πρόσβασης ιστορικών εγγράφων, φωτογραφιών και τεκμηρίων της Αστικής Σχολής Γαλατά και της Ρωμιοσύνης της Κωνσταντινούπολης.',
        },
    },
    {
        basePath: '/arsiv/koleksiyon',
        changefreq: 'weekly',
        priority: '0.8',
        title: {
            tr: 'Okul Arşiv Koleksiyonu | Galata Rum Okulu',
            en: 'School Archive Collection | Galata Greek School',
            el: 'Αρχειακή Συλλογή Σχολής | Αστική Σχολή Γαλατά',
        },
        h1: {
            tr: 'Koleksiyon — Okul Arşivi',
            en: 'Collection — School Archive',
            el: 'Συλλογή — Αρχείο Σχολής',
        },
        description: {
            tr: 'Galata Rum Okulu dijital arşiv koleksiyonu: tarihi belgeler, diplomalar, fotoğraflar, öğrenci kayıtları ve eğitim araçları.',
            en: 'Digital archive collection of Galata Greek School: historical documents, diplomas, photographs, student records, and educational tools.',
            el: 'Ψηφιακή αρχειακή συλλογή της Αστικής Σχολής Γαλατά: ιστορικά έγγραφα, διπλώματα, φωτογραφίες, μαθητολόγια και εποπτικά μέσα διδασκαλίας.',
        },
    },
    {
        basePath: '/arsiv/istanbul-rum',
        changefreq: 'weekly',
        priority: '0.8',
        title: {
            tr: 'İstanbul Rumları Koleksiyonu | Galata Rum Okulu',
            en: 'Istanbul Greeks Collection | Galata Greek School',
            el: 'Συλλογή Ρωμιών της Πόλης | Σχολή Γαλατά',
        },
        h1: {
            tr: 'İstanbul Rumları',
            en: 'Istanbul Greeks',
            el: 'Ρωμιοί της Κωνσταντινούπολης',
        },
        description: {
            tr: 'İstanbul Rum toplumunun tarihine ışık tutan arşiv koleksiyonu: fotoğraflar, belgeler, haritalar ve kültürel miras objeleri.',
            en: 'Archive collection illuminating the history of the Istanbul Greek community: photographs, documents, maps, and cultural heritage objects.',
            el: 'Αρχειακή συλλογή που φωτίζει την ιστορία της Ελληνορθόδοξης Κοινότητας της Κωνσταντινούπολης: φωτογραφίες, έγγραφα, χάρτες και κειμήλια.',
        },
    },
    {
        basePath: '/mekan-kiralama',
        changefreq: 'weekly',
        priority: '0.9',
        title: {
            tr: 'Tarihi Mekan Kiralama & Etkinlik Alanı | Galata Rum Okulu',
            en: 'Heritage Venue & Cultural Event Space | Galata Greek School',
            el: 'Ιστορικός Χώρος Εκδηλώσεων & Ενοικίαση | Σχολή Γαλατά',
        },
        h1: {
            tr: 'Asırlık Mirasın Kalbinde Tarihi Mekan Kiralama ve Etkinlik Alanı',
            en: 'Heritage Event Space & Historic Venue Hire in Karaköy, Istanbul',
            el: 'Ενοικίαση Ιστορικού Χώρου Εκδηλώσεων & Πολιτισμού στον Γαλατά',
        },
        description: {
            tr: 'Karaköy’de 1910 tarihli 1.060 m² etkinlik ve sergi mekanı kiralama. Konferans, lansman, gala ve sergiler için 3 kat, 850 kişi kapasite ve kat planları.',
            en: 'Hire a 1910 neoclassical heritage venue in Karaköy, Istanbul. 1,060 m² across 3 restored floors (up to 850 guests) for exhibitions, conferences, and galas.',
            el: 'Ενοικίαση ιστορικού νεοκλασικού χώρου 1.060 m² στον Γαλατά (έως 850 άτομα) για εκθέσεις σύγχρονης τέχνης, συνέδρια, εταιρικές παρουσιάσεις και γκαλά.',
        },
    },
    {
        basePath: '/gecmis-etkinlikler',
        changefreq: 'weekly',
        priority: '0.8',
        title: {
            tr: 'Sergiler, Bienaller & Etkinlik Arşivi | Galata Rum Okulu',
            en: 'Exhibitions, Biennials & Past Events | Galata Greek School',
            el: 'Εκθέσεις, Μπιενάλε & Αρχείο Εκδηλώσεων | Σχολή Γαλατά',
        },
        h1: {
            tr: 'Sergiler, Bienaller ve Geçmiş Etkinlikler',
            en: 'Exhibitions, Biennials & Past Events',
            el: 'Εκθέσεις, Μπιενάλε & Παρελθούσες Εκδηλώσεις',
        },
        description: {
            tr: 'İstanbul Bienali, 212 Photography Istanbul, çağdaş sanat sergileri, konserler ve sempozyumlar dahil 100’den fazla geçmiş etkinlik ve sergi kaydını inceleyin.',
            en: 'Browse 100+ past exhibitions and events at Galata Greek School in Istanbul, including the Istanbul Biennial, 212 Photography Istanbul, concerts, and talks.',
            el: 'Εξερευνήστε 100+ εκθέσεις και εκδηλώσεις στην Αστική Σχολή Γαλατά: Μπιενάλε Κωνσταντινούπολης, σύγχρονη τέχνη, συναυλίες, συμπόσια και παρουσιάσεις.',
        },
    },
    {
        basePath: '/bize-ulasin',
        changefreq: 'monthly',
        priority: '0.8',
        title: {
            tr: 'Bize Ulaşın & Ziyaret Günleri | Galata Rum Okulu',
            en: 'Contact Us & Visiting Days | Galata Greek School',
            el: 'Επικοινωνία & Ημέρες Επίσκεψης | Σχολή Γαλατά',
        },
        h1: {
            tr: 'Bize Ulaşın',
            en: 'Contact Us',
            el: 'Επικοινωνία',
        },
        description: {
            tr: 'Galata Rum Okulu Vakfı - Kültür Merkezi iletişim ve tarihi mekan kullanımı talep formu. Ziyaret günleri: Salı–Cumartesi açık, Pazar ve Pazartesi kapalıdır.',
            en: 'Contact and heritage venue inquiry form for the Galata Greek School Foundation - Cultural Center. Open Tuesday–Saturday; closed Sunday and Monday.',
            el: 'Φόρμα επικοινωνίας και αιτήματος φιλοξενίας εκδηλώσεων για την Αστική Σχολή Γαλατά – Πολιτιστικό Κέντρο. Ανοιχτά Τρίτη–Σάββατο, κλειστά Κυριακή & Δευτέρα.',
        },
    },
    {
        basePath: '/ammf',
        changefreq: 'monthly',
        priority: '0.7',
        title: {
            tr: 'AMMF Vakfı & Restorasyon | Galata Rum Okulu',
            en: 'AMMF Foundation & Restoration | Galata Greek School',
            el: 'Ίδρυμα AMMF & Αποκατάσταση | Σχολή Γαλατά',
        },
        h1: {
            tr: 'Athanasios ve Marina Martinou Vakfı (AMMF)',
            en: 'Athanasios and Marina Martinou Foundation (AMMF)',
            el: 'Ίδρυμα Αθανασίου και Μαρίνας Μαρτίνου (AMMF)',
        },
        description: {
            tr: 'Athanasios ve Marina Martinou Vakfı (AMMF) ile Galata Rum Okulu Vakfı - Kültür Merkezi ortaklığı ve 1910 neoklasik binanın tarihi restorasyon projesi.',
            en: 'Partnership between the Athanasios and Marina Martinou Foundation (AMMF) and Galata Greek School Foundation for architectural restoration in Istanbul.',
            el: 'Συνεργασία του Ιδρύματος Αθανασίου και Μαρίνας Μαρτίνου (AMMF) με την Αστική Σχολή Γαλατά για την ιστορική αποκατάσταση του νεοκλασικού κτιρίου.',
        },
    },
    {
        basePath: '/kvkk',
        changefreq: 'yearly',
        priority: '0.4',
        title: {
            tr: 'KVKK Aydınlatma Metni | Galata Rum Okulu',
            en: 'PDPL (KVKK) Disclosure Text | Galata Greek School',
            el: 'Προστασία Δεδομένων (KVKK) | Σχολή Γαλατά',
        },
        h1: {
            tr: 'KVKK Aydınlatma Metni',
            en: 'PDPL (KVKK) Disclosure Text',
            el: 'Ενημερωτικό Κείμενο Προστασίας Δεδομένων (KVKK)',
        },
        description: {
            tr: '6698 Sayılı Kişisel Verilerin Korunması Kanunu kapsamında Galata Rum Okulu Vakfı - Kültür Merkezi ziyaretçi ve başvuru aydınlatma ve bilgilendirme metni.',
            en: 'Official visitor and inquiry data protection disclosure notice by the Galata Greek School Foundation - Cultural Center under Turkish Law No. 6698 (KVKK).',
            el: 'Επίσημη ενημέρωση από την Αστική Σχολή Γαλατά – Πολιτιστικό Κέντρο σύμφωνα με τον Νόμο 6698 περί Προστασίας Δεδομένων Προσωπικού Χαρακτήρα.',
        },
    },
    {
        basePath: '/gizlilik-politikasi',
        changefreq: 'yearly',
        priority: '0.4',
        title: {
            tr: 'Gizlilik Politikası & Güvenlik | Galata Rum Okulu',
            en: 'Privacy Policy & Data Security | Galata Greek School',
            el: 'Πολιτική Απορρήτου | Αστική Σχολή Γαλατά',
        },
        h1: {
            tr: 'Gizlilik Politikası',
            en: 'Privacy Policy',
            el: 'Πολιτική Απορρήτου',
        },
        description: {
            tr: 'Galata Rum Okulu Vakfı - Kültür Merkezi ziyaretçi bilgilerinizin güvenliği, kurumsal iletişim gizliliği ve dijital arşiv koleksiyonlarımızın kullanım ilkeleri.',
            en: 'Principles governing visitor data security, corporate venue inquiry confidentiality, and open-access digital archive usage at Galata Greek School Foundation.',
            el: 'Οι αρχές μας σχετικά με την ασφάλεια των δεδομένων επισκεπτών, την εμπιστευτικότητα επικοινωνίας και τη χρήση του ψηφιακού αρχείου της Σχολής Γαλατά.',
        },
    },
    {
        basePath: '/cerez-politikasi',
        changefreq: 'yearly',
        priority: '0.4',
        title: {
            tr: 'Çerez (Cookie) Politikası | Galata Rum Okulu',
            en: 'Cookie Policy & Preferences | Galata Greek School',
            el: 'Πολιτική Cookies | Αστική Σχολή Γαλατά',
        },
        h1: {
            tr: 'Çerez Politikası',
            en: 'Cookie Policy',
            el: 'Πολιτική Cookies',
        },
        description: {
            tr: 'Galata Rum Okulu Vakfı - Kültür Merkezi web sitesinde kullanılan zorunlu, işlevsel ve analitik çerezler ile ziyaretçi tercih yönetimi hakkında bilgilendirme.',
            en: 'Detailed information regarding essential, functional, and analytical cookies used on the Galata Greek School website and how to manage your preferences.',
            el: 'Αναλυτικές πληροφορίες σχετικά με τα απαραίτητα, λειτουργικά και αναλυτικά cookies που χρησιμοποιούνται στον επίσημο ιστότοπο της Αστικής Σχολής Γαλατά.',
        },
    },
];

function escapeHtml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function escapeXml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
}

function localizeRoute(basePath, lang) {
    if (lang === 'tr') return basePath;
    if (basePath === '/') return `/${lang}`;
    return `/${lang}${basePath}`;
}

function normalizePrerenderMediaUrl(rawUrl) {
    if (!rawUrl) return DEFAULT_OG_IMAGE;
    const trimmed = String(rawUrl).trim();
    if (/^https?:\/\/tvloakrlqazcadokliaf\.supabase\.co\/storage\/v1\/object\/public\/media\//i.test(trimmed)) {
        return trimmed.replace(
            /^https?:\/\/tvloakrlqazcadokliaf\.supabase\.co\/storage\/v1\/object\/public\/media\//i,
            `${PRODUCTION_SITE_ORIGIN}/supabase-media/`
        );
    }
    if (trimmed.startsWith('/')) {
        return `${PRODUCTION_SITE_ORIGIN}${trimmed}`;
    }
    return trimmed;
}

/**
 * Ensures every <title> is strictly 30..60 chars (passes both OpenSEO 10..60 and Claude-SEO 30..60)
 * and 100% unique across the entire site.
 */
function ensureUniqueBoundedTitle(rawTitle, lang, disambiguator, usedTitles) {
    const suffix = ` | ${BRAND_SHORT[lang]}`;
    const base = String(rawTitle || '')
        .replace(/\s+/g, ' ')
        .trim();

    const padOptions =
        lang === 'tr'
            ? [' — Sergi & Dijital Arşiv', ' — Sergi & Arşiv', ' — Kültür Arşivi']
            : lang === 'el'
              ? [' — Έκθεση & Ψηφιακό Αρχείο', ' — Έκθεση & Αρχείο', ' — Αρχείο']
              : [' — Exhibition & Heritage Archive', ' — Exhibition & Archive', ' — Archive'];

    const buildCandidate = (tagStr) => {
        const tag = tagStr ? ` (${tagStr})` : '';
        const maxBase = 60 - suffix.length - tag.length;
        let workingBase = base;
        if (workingBase.length + tag.length + suffix.length < 30) {
            for (const pad of padOptions) {
                if (
                    workingBase.length + pad.length + tag.length + suffix.length >= 30 &&
                    workingBase.length + pad.length <= maxBase
                ) {
                    workingBase = `${workingBase}${pad}`;
                    break;
                }
            }
            if (workingBase.length + tag.length + suffix.length < 30) {
                const fallbackPad = padOptions[0];
                workingBase = `${workingBase}${fallbackPad}`;
            }
        }
        if (workingBase.length <= maxBase) {
            return `${workingBase}${tag}${suffix}`;
        }
        const cut = Math.max(12, maxBase - 1);
        const wordTrimmed = workingBase.slice(0, cut).replace(/\s+\S*$/, '').trim();
        const minBaseFor30 = Math.max(8, 30 - suffix.length - tag.length - 1);
        const truncated = wordTrimmed.length >= minBaseFor30 ? wordTrimmed : workingBase.slice(0, cut).trim();
        return `${truncated}…${tag}${suffix}`;
    };

    let candidate = buildCandidate('');
    if (usedTitles.has(candidate.toLowerCase())) {
        candidate = buildCandidate(disambiguator);
    }
    let counter = 2;
    while (usedTitles.has(candidate.toLowerCase())) {
        candidate = buildCandidate(`${disambiguator}-${counter}`);
        counter++;
    }
    usedTitles.add(candidate.toLowerCase());
    return candidate;
}

/**
 * Ensures every <meta name="description"> is strictly 120..160 chars (passes both OpenSEO 70..160
 * and Claude-SEO 120..160) and 100% unique across the entire site.
 */
function ensureUniqueBoundedDescription(rawDesc, rawTitle, lang, disambiguator, usedDescriptions) {
    const cleanRaw = String(rawDesc || '')
        .replace(/\s+/g, ' ')
        .trim();
    const cleanTitle = String(rawTitle || '')
        .replace(/\s+/g, ' ')
        .trim();

    const contextTail =
        lang === 'tr'
            ? `İstanbul Karaköy’deki tarihi ${INSTITUTION_NAME.tr} dijital arşivi, sergi ve kültürel miras koleksiyonu (${disambiguator}).`
            : lang === 'el'
              ? `Αρχειακό τεκμήριο, εκθέσεις και πολιτιστική κληρονομιά στην ${INSTITUTION_NAME.el} στην Κωνσταντινούπολη (${disambiguator}).`
              : `Archival record, exhibitions, and cultural heritage preserved at ${INSTITUTION_NAME.en} in Karaköy, Istanbul (${disambiguator}).`;

    let desc = cleanRaw;
    if (!desc) {
        desc = `${cleanTitle} — ${contextTail}`;
    } else if (desc.length < 124) {
        const sep = desc.endsWith('.') ? ' ' : '. ';
        desc = `${desc}${sep}${contextTail}`;
    }

    const clamp160 = (str, tagStr) => {
        const tag = tagStr ? ` [${tagStr}]` : '';
        const maxLen = 160 - tag.length;
        const minBase = Math.max(80, 120 - tag.length);
        if (str.length <= maxLen) {
            return `${str}${tag}`;
        }
        const cut = Math.max(minBase, maxLen - 1);
        const wordTrimmed = str.slice(0, cut).replace(/\s+\S*$/, '').trim();
        const truncated = wordTrimmed.length >= minBase ? wordTrimmed : str.slice(0, cut).trim();
        return `${truncated}…${tag}`;
    };

    let candidate = clamp160(desc, '');
    if (candidate.length < 120) {
        candidate = clamp160(`${candidate} ${contextTail}`, '');
    }
    if (usedDescriptions.has(candidate.toLowerCase())) {
        candidate = clamp160(desc, disambiguator);
    }
    let counter = 2;
    while (usedDescriptions.has(candidate.toLowerCase())) {
        candidate = clamp160(desc, `${disambiguator}-${counter}`);
        counter++;
    }
    usedDescriptions.add(candidate.toLowerCase());
    return candidate;
}

function buildInstitutionalSchema(canonicalUrl, basePath = '', lang = 'tr', pageTitle = '', pageDescription = '') {
    const localizedHomeUrl = `${PRODUCTION_SITE_ORIGIN}${localizeRoute('/', lang)}`;
    const localizedVenueUrl = `${PRODUCTION_SITE_ORIGIN}${localizeRoute('/mekan-kiralama', lang)}`;
    const alternateInstitutionalNames = Array.from(
        new Set([
            INSTITUTION_NAME.tr,
            INSTITUTION_NAME.en,
            INSTITUTION_NAME.el,
            BRAND_SHORT.tr,
            BRAND_SHORT.en,
            BRAND_SHORT.el,
            'Galata Rum Okulu Kültür Merkezi',
            'Galata Greek School Cultural Center',
        ])
    ).filter((n) => n !== INSTITUTION_NAME[lang]);

    const localizedVenueDesc = {
        tr: 'İstanbul Karaköy’de 1910 tarihli neoklasik yapı; 3 katta toplam 1.060 m² MICE, marka lansmanı, konferans, gala ve çağdaş sanat sergisi alanı (850 kişiye kadar kapasite) sunan tarihi kültür merkezi. Ziyaret günleri: Salı–Cumartesi açık, Pazar ve Pazartesi kapalıdır.',
        en: 'Historic 1910 neoclassical Greek school building in Karaköy, Istanbul, offering 1,060 m² of MICE, brand launch, conference, gala, fashion show, and exhibition event spaces across 3 floors (up to 850 guests), alongside a cultural center. Public visiting days: Tuesday through Saturday (closed Sunday and Monday).',
        el: 'Ιστορικό νεοκλασικό κτίριο του 1910 στο Καράκιοϊ Κωνσταντινούπολης με 1.060 m² χώρων εκδηλώσεων, συνεδρίων, παρουσιάσεων και εκθέσεων σύγχρονης τέχνης σε 3 ορόφους (έως 850 άτομα). Ημέρες επίσκεψης: Τρίτη–Σάββατο ανοιχτά, Κυριακή και Δευτέρα κλειστά.',
    };

    const schoolPostalAddress = {
        '@type': 'PostalAddress',
        streetAddress: 'Kemankeş Karamustafa Paşa Mh., Kemeraltı Caddesi No:25, Karaköy',
        addressLocality: 'İstanbul',
        addressRegion: 'Beyoğlu',
        postalCode: '34425',
        addressCountry: 'TR',
    };

    const archiveEntity = {
        '@type': 'Archive',
        '@id': `${PRODUCTION_SITE_ORIGIN}/#archive`,
        name: 'Galata Rum Okulu & İstanbul Rum Cemaati Dijital Arşivi',
        alternateName: 'Istanbul Greek Community Archive',
        url: `${PRODUCTION_SITE_ORIGIN}/arsiv`,
        description:
            'Historical archive preserving documents, photographs, diplomas, and educational records of the Galata Greek School and the Greek community of Istanbul.',
    };

    const webPageType =
        basePath === '/tarihce'
            ? ['WebPage', 'AboutPage']
            : basePath === '/gecmis-etkinlikler'
              ? ['WebPage', 'CollectionPage']
              : basePath === '/bize-ulasin'
                ? ['WebPage', 'ContactPage']
                : 'WebPage';

    const graph = [
        ...(basePath === '/'
            ? [
                  {
                      '@type': 'WebSite',
                      '@id': `${PRODUCTION_SITE_ORIGIN}/#website`,
                      url: localizedHomeUrl,
                      name: INSTITUTION_NAME[lang],
                      alternateName: alternateInstitutionalNames,
                      inLanguage: lang,
                      publisher: { '@id': `${PRODUCTION_SITE_ORIGIN}/#organization` },
                  },
              ]
            : []),
        {
            '@type': webPageType,
            '@id': `${canonicalUrl}#webpage`,
            url: canonicalUrl,
            name: pageTitle || INSTITUTION_NAME[lang],
            description: pageDescription || localizedVenueDesc[lang],
            inLanguage: lang,
            isPartOf: { '@id': `${PRODUCTION_SITE_ORIGIN}/#website` },
            about: { '@id': `${PRODUCTION_SITE_ORIGIN}/#organization` },
        },
        {
            '@type': 'Organization',
            '@id': `${PRODUCTION_SITE_ORIGIN}/#organization`,
            url: localizedHomeUrl,
            name: INSTITUTION_NAME[lang],
            alternateName: alternateInstitutionalNames,
            email: 'info@galatarumokulu.org',
            telephone: '+90 212 244 86 36',
            address: schoolPostalAddress,
            contactPoint: [
                {
                    '@type': 'ContactPoint',
                    telephone: '+90-212-244-86-36',
                    email: 'info@galatarumokulu.org',
                    contactType: 'customer service',
                    availableLanguage: ['Turkish', 'English', 'Greek'],
                    areaServed: 'TR',
                },
                {
                    '@type': 'ContactPoint',
                    telephone: '+90-212-244-86-36',
                    email: 'info@galatarumokulu.org',
                    contactType: 'reservations',
                    availableLanguage: ['Turkish', 'English', 'Greek'],
                    areaServed: 'TR',
                },
            ],
            knowsAbout: [
                'Galata Rum Okulu Kültür Merkezi',
                'Galata Greek School Cultural Center',
                'Historic Event Venue Hire Istanbul',
                'Istanbul Greek Community Digital Archive',
                'Contemporary Art Exhibitions & Biennials',
            ],
            sameAs: [
                'https://www.instagram.com/galatarumokulukulturmerkezi/',
                'https://www.youtube.com/@GalataRumOkulu',
                'https://www.facebook.com/galatarumokulu/',
                'https://x.com/GalataRum',
                'https://tr.wikipedia.org/wiki/Galata_Rum_Okulu',
                'https://www.wikidata.org/wiki/Q131902781',
                'https://maps.app.goo.gl/PjFPYqEuqGoSXb178',
                'https://www.google.com/maps?cid=5985796472069547113',
            ],
        },
        {
            '@type': ['Place', 'LandmarksOrHistoricalBuildings', 'CivicStructure', 'EventVenue'],
            '@id': `${PRODUCTION_SITE_ORIGIN}/#school-venue`,
            url: basePath === '/mekan-kiralama' ? localizedVenueUrl : localizedHomeUrl,
            name: INSTITUTION_NAME[lang],
            alternateName: alternateInstitutionalNames,
            inLanguage: lang,
            description: localizedVenueDesc[lang],
            openingHours: 'Tu-Sa 10:00-18:00',
            maximumAttendeeCapacity: 850,
            hasMap: 'https://maps.app.goo.gl/PjFPYqEuqGoSXb178',
            image: `${PRODUCTION_SITE_ORIGIN}/images/venue/kat1-01-buyuk-salon.webp`,
            photo: [
                {
                    '@type': 'ImageObject',
                    contentUrl: `${PRODUCTION_SITE_ORIGIN}/images/venue/kat1-01-buyuk-salon.webp`,
                    name: 'Level 1 Multipurpose Grand Hall — Galata Greek School Cultural Center',
                },
                {
                    '@type': 'ImageObject',
                    contentUrl: `${PRODUCTION_SITE_ORIGIN}/images/venue/kat1-02-ana-fuaye-cini-zemin.webp`,
                    name: 'Level 1 Main Foyer & Mosaic Tiles',
                },
                {
                    '@type': 'ImageObject',
                    contentUrl: `${PRODUCTION_SITE_ORIGIN}/images/venue/kat1-05-sanatci-odasi-kulis.webp`,
                    name: 'Level 1 Artist Green Room & Backstage Lounge',
                },
                {
                    '@type': 'ImageObject',
                    contentUrl: `${PRODUCTION_SITE_ORIGIN}/images/venue/kat2-01-ust-balkon-buyuk-salon-panorama.webp`,
                    name: 'Level 2 U-Shaped Upper Gallery Balcony',
                },
                {
                    '@type': 'ImageObject',
                    contentUrl: `${PRODUCTION_SITE_ORIGIN}/images/venue/kat3-01-sergi-salonlari-enfilade.webp`,
                    name: 'Level 3 Enfilade Exhibition Galleries',
                },
                {
                    '@type': 'ImageObject',
                    contentUrl: `${PRODUCTION_SITE_ORIGIN}/images/venue/asmakat-01-galeri-ek-alan-perspektif.webp`,
                    name: 'Optional Mezzanine Gallery Extension',
                },
                {
                    '@type': 'ImageObject',
                    contentUrl: `${PRODUCTION_SITE_ORIGIN}/images/venue/buyout-01-tarihi-ana-merdiven.webp`,
                    name: 'Historic Double-Flight Main Staircase',
                },
            ],
            subjectOf: {
                '@type': 'DigitalDocument',
                name: 'Galata Rum Okulu — Press & Venue Hire Media Kit (High-Resolution Photos)',
                description:
                    'Official high-resolution architectural and event space photography archive of all rentable floors for MICE agencies, event planners, curators, and press.',
                url: `${PRODUCTION_SITE_ORIGIN}/medya-kiti`,
                inLanguage: ['tr', 'en', 'el'],
            },
            floorSize: {
                '@type': 'QuantitativeValue',
                value: 1060,
                unitCode: 'MTK',
            },
            telephone: '+90 212 244 86 36',
            email: 'info@galatarumokulu.org',
            address: schoolPostalAddress,
            geo: {
                '@type': 'GeoCoordinates',
                latitude: '41.0258954',
                longitude: '28.9781318',
            },
            amenityFeature: [
                {
                    '@type': 'LocationFeatureSpecification',
                    name: 'Total Net Event Space (Levels 1–3 Buyout)',
                    value: '1,060 m² across 13 distinct halls, 3 foyers, and 2 open courtyards',
                },
                {
                    '@type': 'LocationFeatureSpecification',
                    name: 'Cocktail Reception Capacity',
                    value: '850 Guests (Buyout) / 450 (Level 3) / 350 (Level 1) / 250 (Level 2)',
                },
                {
                    '@type': 'LocationFeatureSpecification',
                    name: 'Theater & Conference Capacity',
                    value: '650 Guests (Buyout) / 320 (Level 3) / 250 (Level 1) / 140 (Level 2)',
                },
                {
                    '@type': 'LocationFeatureSpecification',
                    name: 'Seated Gala Dinner Capacity',
                    value: '450 Guests (Buyout) / 220 (Level 3) / 160 (Level 1) / 90 (Level 2)',
                },
                {
                    '@type': 'LocationFeatureSpecification',
                    name: 'AV & Three-Phase Power',
                    value: '3×63A (Levels 1 & 3) and 3×32A (Level 2) 3-Phase AV Panels',
                },
                {
                    '@type': 'LocationFeatureSpecification',
                    name: 'Catering & Backstage Facilities',
                    value: 'Rooftop Simone Restaurant catering, dedicated Level 1 external caterer prep kitchen, Level 1 artist green room with piano & lockers, and optional mezzanine gallery extension',
                },
                {
                    '@type': 'LocationFeatureSpecification',
                    name: 'Heritage Protection Classification',
                    value: '2nd-Degree Registered Historic Monument (2. Derece Tarihi Eser) — Sensitive Non-Invasive Setup Required',
                },
            ],
            hasOfferCatalog: {
                '@type': 'OfferCatalog',
                name: 'MICE, Brand Launch & Cultural Venue Hire Formats',
                itemListElement: [
                    { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'MICE Conferences, Congresses & Corporate Summits' } },
                    { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'Global Brand Launches, Press Previews & PR Showcases' } },
                    { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'Corporate Gala Dinners, Award Ceremonies & Diplomatic Receptions' } },
                    { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'Fashion Shows, Editorial Photo/Film Productions & Design Weeks' } },
                    { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'International Art Exhibitions, Biennials & Curatorial Programs' } },
                ],
            },
            ...(ARCHIVE_PUBLIC_ENABLED ? { containsPlace: archiveEntity } : {}),
            sameAs: [
                'https://www.instagram.com/galatarumokulukulturmerkezi/',
                'https://www.youtube.com/@GalataRumOkulu',
                'https://www.facebook.com/galatarumokulu/',
                'https://x.com/GalataRum',
                'https://tr.wikipedia.org/wiki/Galata_Rum_Okulu',
                'https://www.wikidata.org/wiki/Q131902781',
                'https://maps.app.goo.gl/PjFPYqEuqGoSXb178',
                'https://www.google.com/maps?cid=5985796472069547113',
            ],
        },
        {
            '@type': 'Restaurant',
            '@id': `${PRODUCTION_SITE_ORIGIN}/#simone-restaurant`,
            name: 'Simone Restaurant',
            url: 'https://www.simoneistanbul.com/',
            sameAs: ['https://www.simoneistanbul.com/'],
            description:
                'Independent rooftop restaurant located on the terrace level of the historic Galata building. Open Monday through Saturday from 17:00 to 00:00 (closed on Sunday), operating independently of the school’s public exhibition and archive visiting schedule.',
            openingHoursSpecification: [
                {
                    '@type': 'OpeningHoursSpecification',
                    dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
                    opens: '17:00',
                    closes: '00:00',
                },
            ],
            containedInPlace: {
                '@id': `${PRODUCTION_SITE_ORIGIN}/#school-venue`,
            },
            address: {
                '@type': 'PostalAddress',
                addressLocality: 'İstanbul',
                addressRegion: 'Beyoğlu',
                postalCode: '34425',
                addressCountry: 'TR',
            },
        },
    ];

    if (ARCHIVE_PUBLIC_ENABLED && basePath.startsWith('/arsiv')) {
        graph.push(archiveEntity);
    }

    if (basePath === '/mekan-kiralama') {
        const faqEntries =
            lang === 'tr'
                ? [
                      {
                          q: 'MICE ve marka etkinlikleri için toplam kiralanabilir alan ve maksimum kapasite nedir?',
                          a: 'Galata Rum Okulu, 1., 2. ve 3. etkinlik katlarında toplam 1.060 m² net (2.194 m² brüt) kiralanabilir alan sunar. Tüm etkinlik katlarının bütüncül kiralanmasında (Buyout) kokteyl düzeninde 850 kişi, tiyatro/konferans düzeninde 650 kişi, oturmalı gala düzeninde 450 kişi, sınıf düzeninde 300 kişi ve U-masa düzeninde 150 kişi ağırlanabilmektedir.',
                      },
                      {
                          q: 'Prodüksiyon, ses/ışık (AV), elektrik gücü ve 2. derece tarihi eser koruma kuralları nelerdir?',
                          a: 'Galata Rum Okulu Kültür Merkezi, 2. derece tescilli tarihi eser statüsünde koruma altında bir yapıdır; bu nedenle etkinlik öncesi tüm hazırlık, yükleme, dekor, ses/ışık (AV) ve sahne kurulum süreçlerinde tarihi dokuya karşı azami hassasiyet gösterilmesi zorunludur. Duvar, tavan ve zemin yüzeylerine çivi, vida veya yapıştırıcı uygulanamaz; tüm kurulumlar zeminden destekli sistemlerle gerçekleştirilir. 1. ve 3. katlarda 3×63A trifaze, 2. katta 3×32A trifaze enerji panoları ve çift yönlü engelli erişimli asansörler mevcuttur.',
                      },
                      {
                          q: 'Gala yemekleri ve kurumsal davetlerde catering hizmeti nasıl sağlanır?',
                          a: '1. katta profesyonel servis mutfağı (11,10 m²) ve iki açık hava fuaye avlusu (28 m² + 37 m²) yer almaktadır. Ayrıca binanın teras katında bağımsız olarak hizmet veren Simone Restaurant’tan (simoneistanbul.com) etkinlik ve lansmanlar için doğrudan catering hizmeti alınabilmektedir.',
                      },
                  ]
                : lang === 'el'
                  ? [
                        {
                            q: 'Ποιος είναι ο συνολικός διαθέσιμος χώρος και η μέγιστη χωρητικότητα για εκδηλώσεις MICE;',
                            a: 'Η Αστική Σχολή Γαλατά προσφέρει 1.060 m² καθαρού χώρου εκδηλώσεων στους Ορόφους 1, 2 και 3. Σε αποκλειστική χρήση (Buyout) φιλοξενεί έως 850 άτομα σε κοκτέιλ, 650 σε θεατρική διάταξη, 450 σε δείπνο γκαλά, 300 σε σχολική διάταξη και 150 σε διάταξη συνεδρίασης.',
                        },
                        {
                            q: 'Ποιες είναι οι τεχνικές προδιαγραφές ηλεκτρικής ισχύος, AV και προστασίας του διατηρητέου μνημείου Β΄ κατηγορίας;',
                            a: 'Η Αστική Σχολή Γαλατά – Πολιτιστικό Κέντρο είναι διατηρητέο ιστορικό μνημείο Β΄ κατηγορίας και απαιτείται μέγιστη προσοχή και ευαισθησία σε όλες τις προετοιμασίες και εγκαταστάσεις με αποκλειστική χρήση επιδαπέδιων συστημάτων. Οι Όροφοι 1 και 3 διαθέτουν τριφασικούς πίνακες 3×63A και ο 2ος Όροφος 3×32A και διπλούς ανελκυστήρες ΑμεΑ.',
                        },
                    ]
                  : [
                        {
                            q: 'What is the total rentable event space and maximum capacity for MICE and brand events?',
                            a: 'Galata Greek School Cultural Center offers 1,060 m² of net rentable event space (2,194 m² gross) across Levels 1, 2, and 3. When all 3 event floors are rented together, the venue accommodates up to 850 guests for cocktail receptions, 650 in theater/conference setup, 450 for seated gala dinners, 300 in classroom setup, and 150 in boardroom setup.',
                        },
                        {
                            q: 'What are the AV production, power supply, and 2nd-degree listed heritage building rules?',
                            a: 'Galata Greek School Cultural Center is a protected 2nd-degree registered historic monument; all pre-event preparations, load-in/load-out logistics, and AV/staging setups must be executed with the utmost sensitivity using non-invasive ground-support systems. Levels 1 and 3 provide 3×63A three-phase power panels and Level 2 provides a 3×32A three-phase panel, complemented by dual accessible elevators.',
                        },
                        {
                            q: 'How is catering handled for corporate galas, brand launches, and receptions?',
                            a: 'Level 1 includes a dedicated catering service kitchen (11.10 m²) and two open-air foyer courtyards (28 m² + 37 m²), with direct in-house catering available via rooftop Simone Restaurant (simoneistanbul.com).',
                        },
                    ];

        graph.push({
            '@type': 'FAQPage',
            '@id': `${canonicalUrl}#faq`,
            mainEntity: faqEntries.map((item) => ({
                '@type': 'Question',
                name: item.q,
                acceptedAnswer: {
                    '@type': 'Answer',
                    text: item.a,
                },
            })),
        });
    }

    if (basePath === '/bize-ulasin') {
        const contactFaqEntries =
            lang === 'tr'
                ? [
                      {
                          q: 'Galata Rum Okulu Kültür Merkezi hangi günler ziyarete açıktır?',
                          a: 'Galata Rum Okulu Vakfı - Kültür Merkezi sergiler ve kültür-sanat programları kapsamında Salı’dan Cumartesi’ye ziyarete açıktır; Pazar ve Pazartesi günleri kapalıdır. Güncel ziyaret saatleri için +90 212 244 86 36 veya info@galatarumokulu.org üzerinden iletişime geçebilirsiniz.',
                      },
                      {
                          q: 'Galata Rum Okulu nerede ve ulaşım nasıl sağlanır?',
                          a: 'Adres: Kemankeş Karamustafa Paşa Mh., Kemeraltı Caddesi No:25, 34425 Karaköy, Beyoğlu / İstanbul. Tophane T1 Tramvay İstasyonu’na 250 m (3 dk), Galataport İstanbul’a 400 m (5 dk) ve Karaköy İskelesi’ne 500 m (6 dk) yürüme mesafesindedir.',
                      },
                      {
                          q: 'Teras katındaki Simone Restaurant ile okulun çalışma düzeni aynı mıdır?',
                          a: 'Hayır. Teras katındaki Simone Restaurant (simoneistanbul.com) bağımsız bir işletmedir ve Pazar hariç Pazartesi–Cumartesi 17.00–00.00 saatleri arasında hizmet verir. Pazartesi günü restoranın açık olması okul sergilerinin açık olduğu anlamına gelmez.',
                      },
                  ]
                : lang === 'el'
                  ? [
                        {
                            q: 'Ποιες ημέρες είναι ανοιχτή για το κοινό η Αστική Σχολή Γαλατά – Πολιτιστικό Κέντρο;',
                            a: 'Η Αστική Σχολή Γαλατά είναι ανοιχτή από Τρίτη έως Σάββατο και παραμένει κλειστή Κυριακή και Δευτέρα. Για το ωράριο των εκθέσεων επικοινωνήστε στο +90 212 244 86 36 ή στο info@galatarumokulu.org.',
                        },
                        {
                            q: 'Πού βρίσκεται η Αστική Σχολή Γαλατά;',
                            a: 'Βρίσκεται στην οδό Kemeraltı Caddesi No:25, 34425 Καράκιοϊ, Μπέγιογλου / Κωνσταντινούπολη, 250 m από τον σταθμό τραμ T1 Tophane και 400 m από το Galataport.',
                        },
                    ]
                  : [
                        {
                            q: 'What are the public visiting days for Galata Greek School Cultural Center?',
                            a: 'The Cultural Center and exhibition halls are open Tuesday through Saturday and closed on Sunday and Monday. Please contact +90 212 244 86 36 or info@galatarumokulu.org for current daily exhibition hours.',
                        },
                        {
                            q: 'Where is Galata Greek School located in Istanbul?',
                            a: 'It is located at Kemankeş Karamustafa Paşa Mh., Kemeraltı Caddesi No:25, 34425 Karaköy, Beyoğlu, Istanbul — 250 m from Tophane T1 Tram Station, 400 m from Galataport Istanbul, and 500 m from Karaköy Ferry Pier.',
                        },
                        {
                            q: 'Does rooftop Simone Restaurant follow the same schedule as the school exhibitions?',
                            a: 'No. Simone Restaurant (simoneistanbul.com) operates independently on the rooftop terrace Monday through Saturday from 17:00 to 00:00 (closed Sunday). Monday restaurant hours do not indicate that school exhibitions are open.',
                        },
                    ];

        graph.push({
            '@type': 'FAQPage',
            '@id': `${canonicalUrl}#faq`,
            mainEntity: contactFaqEntries.map((item) => ({
                '@type': 'Question',
                name: item.q,
                acceptedAnswer: {
                    '@type': 'Answer',
                    text: item.a,
                },
            })),
        });
    }

    return {
        '@context': 'https://schema.org',
        '@graph': graph,
    };
}

/**
 * Generates page-intent-specific semantic prerendered HTML content (valid H1->H2 hierarchy,
 * unique topical copy per route to prevent cross-page cannibalization, Heritage SEO semantic
 * proximity on venue pages, internal navigation links, and 0 fabricated clock hours).
 * Replaced automatically on client hydration by React root.
 */
function buildRouteSpecificSections(basePath, lang) {
    const historyHref = localizeRoute('/tarihce', lang);
    const venueHref = localizeRoute('/mekan-kiralama', lang);
    const eventsHref = localizeRoute('/gecmis-etkinlikler', lang);
    const contactHref = localizeRoute('/bize-ulasin', lang);
    const ammfHref = localizeRoute('/ammf', lang);

    if (basePath === '/') {
        if (lang === 'tr') {
            return `
        <section>
          <h2>Karaköy’de 1910 Tarihli Kültür ve Sanat Merkezi</h2>
          <p>1885 yılında temelleri atılan ve 1910 yılında neoklasik mimarisiyle kapılarını açan Galata Rum Okulu Vakfı - Kültür Merkezi, İstanbul Beyoğlu ve Karaköy’de çağdaş sanat sergileri, uluslararası bienaller, akademik sempozyumlar ve klasik müzik konserlerine ev sahipliği yapar. Yapının <a href="${escapeHtml(historyHref)}">140 yıllık tarihçesini</a> ve <a href="${escapeHtml(ammfHref)}">AMMF restorasyon ortaklığını</a> keşfedebilir, <a href="${escapeHtml(eventsHref)}">geçmiş sergiler ve etkinlikler</a> arşivini inceleyebilirsiniz.</p>
        </section>
        <section>
          <h2>Ziyaret Günleri ve Tarihi Mekan Kullanımı</h2>
          <p>Sergi ve kültür merkezi alanları Salı–Cumartesi ziyarete açıktır; Pazar ve Pazartesi kapalıdır. Ziyaret saatleri ve ulaşım için <a href="${escapeHtml(contactHref)}">Bize Ulaşın</a> sayfasından bilgi alabilirsiniz. Kurumsal konferans, sergi ve özel davetler için 3 katta 1.060 m² alan sunan <a href="${escapeHtml(venueHref)}">tarihi mekan kiralama</a> detaylarını inceleyebilirsiniz.</p>
        </section>`;
        }
        if (lang === 'el') {
            return `
        <section>
          <h2>Πολιτιστικό Κέντρο Σύγχρονης Τέχνης και Κληρονομιάς στον Γαλατά</h2>
          <p>Η Αστική Σχολή Γαλατά – Πολιτιστικό Κέντρο, νεοκλασικό τοπόσημο του 1910 στο Καράκιοϊ Κωνσταντινούπολης, φιλοξενεί εκθέσεις σύγχρονης τέχνης, διεθνείς μπιενάλε, ακαδημαϊκά συνέδρια και συναυλίες. Ανακαλύψτε την <a href="${escapeHtml(historyHref)}">ιστορία 140 ετών</a>, τη σύμπραξη αποκατάστασης με το <a href="${escapeHtml(ammfHref)}">Ίδρυμα AMMF</a> και το αρχείο <a href="${escapeHtml(eventsHref)}">παρελθουσών εκδηλώσεων</a>.</p>
        </section>
        <section>
          <h2>Ημέρες Επίσκεψης και Ιστορικός Χώρος Εκδηλώσεων</h2>
          <p>Το Πολιτιστικό Κέντρο είναι ανοιχτό Τρίτη–Σάββατο και κλειστό Κυριακή και Δευτέρα (για ώρες επίσκεψης δείτε τη σελίδα <a href="${escapeHtml(contactHref)}">Επικοινωνία</a>). Για εκθέσεις, συνέδρια και δεξιώσεις έως 850 άτομα, δείτε τις προδιαγραφές <a href="${escapeHtml(venueHref)}">ενοικίασης χώρου</a>.</p>
        </section>`;
        }
        return `
        <section>
          <h2>1910 Neoclassical Cultural Center in Karaköy, Istanbul</h2>
          <p>Founded in 1885 and inaugurated in 1910, the Galata Greek School Foundation - Cultural Center in Karaköy, Beyoğlu is a landmark neoclassical venue for contemporary art exhibitions, international biennials, academic symposia, and concerts. Explore our <a href="${escapeHtml(historyHref)}">140-year history and architecture</a>, the <a href="${escapeHtml(ammfHref)}">AMMF restoration partnership</a>, and over 100 <a href="${escapeHtml(eventsHref)}">past exhibitions and events</a>.</p>
        </section>
        <section>
          <h2>Visiting Days and Heritage Event Hosting</h2>
          <p>Exhibition and cultural center halls are open Tuesday–Saturday and closed on Sunday and Monday; please see <a href="${escapeHtml(contactHref)}">Contact Us</a> for current visiting hours. For conferences, exhibitions, and receptions across 1,060 m² of restored space, view our <a href="${escapeHtml(venueHref)}">Heritage Venue Hire</a> guide.</p>
        </section>`;
    }

    if (basePath === '/tarihce') {
        if (lang === 'tr') {
            return `
        <section>
          <h2>1885’ten 1910’a: Kuruluş ve Neoklasik Mimari</h2>
          <p>Galata Rum Okulu, 1885 yılında İstanbul Rum cemaatinin eğitim kurumu olarak temelleri atılmış ve 2 Haziran 1910 tarihinde mimarlar Patroklos Kampanakis ile Stavros Hristidis’in tasarladığı neoklasik binasında resmi açılışını yapmıştır. Kemeraltı Caddesi’ndeki bu 2. derece tescilli tarihi yapı, erken 20. yüzyıl İstanbul mimarisinin seçkin örneklerinden biridir.</p>
        </section>
        <section>
          <h2>2012 İadesi, AMMF Restorasyonu ve Kültür Merkezine Dönüşüm</h2>
          <p>1955 olaylarının ardından cemaat tarafından onarılan, 2000–2007 arasında anaokulu olarak hizmet veren okul binası 2012 yılında Rum toplumuna iade edilmiştir. <a href="${escapeHtml(ammfHref)}">Athanasios ve Marina Martinou Vakfı (AMMF)</a> desteğiyle tamamlanan kapsamlı restorasyon sonrasında yapı, bugün İstanbul’un önde gelen kültür ve sanat merkezlerinden biri olarak <a href="${escapeHtml(eventsHref)}">sergilere ve bienallere</a> ev sahipliği yapmaktadır.</p>
        </section>`;
        }
        if (lang === 'el') {
            return `
        <section>
          <h2>Από το 1885 στο 1910: Ίδρυση και Νεοκλασική Αρχιτεκτονική</h2>
          <p>Η Αστική Σχολή Γαλατά ιδρύθηκε το 1885 και εγκαινιάστηκε επίσημα στις 2 Ιουνίου 1910 στο εμβληματικό νεοκλασικό διδακτήριο που σχεδίασαν οι αρχιτέκτονες Πάτροκλος Καμπανάκης και Σταύρος Χρηστίδης στην οδό Kemeraltı του Γαλατά.</p>
        </section>
        <section>
          <h2>Απόδοση του 2012, Αποκατάσταση AMMF και Πολιτιστική Αναγέννηση</h2>
          <p>Έπειτα από τη λειτουργία της ως Νηπιαγωγείο (2000–2007) και την απόδοση του κτιρίου στην Ελληνορθόδοξη Κοινότητα το 2012, το ιστορικό μνημείο αποκαταστάθηκε σε σύμπραξη με το <a href="${escapeHtml(ammfHref)}">Ίδρυμα Αθανασίου και Μαρίνας Μαρτίνου (AMMF)</a>, φιλοξενώντας σήμερα <a href="${escapeHtml(eventsHref)}">διεθνείς εκθέσεις και πολιτιστικές εκδηλώσεις</a>.</p>
        </section>`;
        }
        return `
        <section>
          <h2>1885 to 1910: Founding and Neoclassical Architecture</h2>
          <p>Established in 1885 as a flagship educational institution of the Istanbul Greek community, the Galata Greek School inaugurated its monumental neoclassical building on June 2, 1910, designed by architects Patroklos Kampanakis and Stavros Hristidis on Kemeraltı Caddesi in Karaköy.</p>
        </section>
        <section>
          <h2>2012 Restitution, AMMF Restoration, and Cultural Revival</h2>
          <p>Restored by the community after 1955 and operated as a kindergarten from 2000 to 2007, the landmark was returned to the Greek community foundation in 2012. Following architectural restoration supported by the <a href="${escapeHtml(ammfHref)}">Athanasios and Marina Martinou Foundation (AMMF)</a>, it now operates as a vibrant cultural center hosting <a href="${escapeHtml(eventsHref)}">exhibitions and international biennials</a>.</p>
        </section>`;
    }

    if (basePath === '/mekan-kiralama') {
        if (lang === 'tr') {
            return `
        <section>
          <h2>Tarihi Mirasın Korunmasına Katkı Sağlayan Etkinlik Mekanı</h2>
          <p>Galata Rum Okulu Vakfı - Kültür Merkezi bünyesinde gerçekleştirdiğiniz her sergi, konferans, marka lansmanı ve gala daveti, 1885’ten günümüze ulaşan 2. derece tescilli tarihi yapının ve kültürel mirasın korunmasına doğrudan destek sağlar. <a href="${escapeHtml(historyHref)}">Yapının 140 yıllık tarihçesi</a> ve <a href="${escapeHtml(eventsHref)}">ev sahipliği yaptığımız seçkin organizasyonlar</a> hakkında daha fazla bilgi alabilirsiniz.</p>
        </section>`;
        }
        if (lang === 'el') {
            return `
        <section>
          <h2>Ενοικίαση Ιστορικού Χώρου που Στηρίζει τη Διατήρηση της Κληρονομιάς</h2>
          <p>Κάθε έκθεση, συνέδριο, εταιρική παρουσίαση ή δεξίωση στην Αστική Σχολή Γαλατά – Πολιτιστικό Κέντρο στηρίζει άμεσα τη διατήρηση του διατηρητέου νεοκλασικού μνημείου του 1885–1910 και της πολιτιστικής κληρονομιάς της Κοινότητας. Δείτε την <a href="${escapeHtml(historyHref)}">ιστορία του κτιρίου</a> και τις <a href="${escapeHtml(eventsHref)}">παρελθούσες εκθέσεις</a>.</p>
        </section>`;
        }
        return `
        <section>
          <h2>Heritage Venue Hire Supporting Cultural Preservation</h2>
          <p>Every exhibition, conference, brand launch, or gala dinner hosted at the Galata Greek School Foundation - Cultural Center directly funds the preservation of our 1885–1910 registered historic monument and Istanbul Greek cultural heritage. Explore the <a href="${escapeHtml(historyHref)}">building’s 140-year history</a> and our <a href="${escapeHtml(eventsHref)}">past exhibitions track record</a>.</p>
        </section>`;
    }

    if (basePath === '/gecmis-etkinlikler') {
        if (lang === 'tr') {
            return `
        <section>
          <h2>İstanbul Bienali, Çağdaş Sanat Sergileri ve Kültür Programları</h2>
          <p>Galata Rum Okulu Vakfı - Kültür Merkezi, 18. İstanbul Bienali ve 212 Photography Istanbul başta olmak üzere 100’den fazla çağdaş sanat sergisi, akademik sempozyum, konser, tiyatro performansı ve kurumsal lansmana ev sahipliği yapmıştır. Yeni bir sergi veya etkinlik planlıyorsanız <a href="${escapeHtml(venueHref)}">mekan kiralama kat planlarını</a> inceleyebilirsiniz.</p>
        </section>`;
        }
        if (lang === 'el') {
            return `
        <section>
          <h2>Μπιενάλε Κωνσταντινούπολης, Εκθέσεις Σύγχρονης Τέχνης &amp; Εκδηλώσεις</h2>
          <p>Η Αστική Σχολή Γαλατά – Πολιτιστικό Κέντρο έχει φιλοξενήσει περισσότερες από 100 εκθέσεις σύγχρονης τέχνης, διεθνείς μπιενάλε (18η Μπιενάλε Κωνσταντινούπολης, 212 Photography Istanbul), συναυλίες, συμπόσια και ομιλίες. Για διοργάνωση εκδήλωσης δείτε τη σελίδα <a href="${escapeHtml(venueHref)}">Ενοικίαση Χώρου</a>.</p>
        </section>`;
        }
        return `
        <section>
          <h2>Istanbul Biennial, Contemporary Art Exhibitions &amp; Cultural Programs</h2>
          <p>The Galata Greek School Foundation - Cultural Center has hosted over 100 cultural programs including the 18th Istanbul Biennial, 212 Photography Istanbul, solo and group contemporary art exhibitions, academic symposia, and concerts. Planning an exhibition or conference? Explore our <a href="${escapeHtml(venueHref)}">Heritage Venue Hire</a> specifications.</p>
        </section>`;
    }

    if (basePath === '/bize-ulasin') {
        if (lang === 'tr') {
            return `
        <section>
          <h2>Adres, Telefon ve Ziyaret Günleri</h2>
          <p>Resmi adres: Kemankeş Karamustafa Paşa Mh., Kemeraltı Caddesi No:25, 34425 Karaköy, Beyoğlu / İstanbul. Telefon: <a href="tel:+902122448636">+90 212 244 86 36</a> · E-posta: <a href="mailto:info@galatarumokulu.org">info@galatarumokulu.org</a>. Sergi ve kültür merkezi alanları Salı–Cumartesi ziyarete açıktır; Pazar ve Pazartesi kapalıdır. Ziyaret saatleri için lütfen bizimle iletişime geçin.</p>
        </section>
        <section>
          <h2>Ulaşım ve Teras Katı Simone Restaurant Bilgilendirmesi</h2>
          <p>Tophane T1 Tramvay İstasyonu’na 250 m (3 dk), Galataport İstanbul’a 400 m (5 dk) ve Karaköy İskelesi’ne 500 m (6 dk) mesafededir. Teras katında bağımsız olarak hizmet veren <a href="https://www.simoneistanbul.com/" target="_blank" rel="noopener noreferrer">Simone Restaurant</a> Pazartesi–Cumartesi 17.00–00.00 saatleri arasında açıktır (Pazar kapalıdır); restoranın çalışma saatleri okulun sergi ziyaret düzeninden bağımsızdır.</p>
        </section>`;
        }
        if (lang === 'el') {
            return `
        <section>
          <h2>Διεύθυνση, Τηλέφωνο και Ημέρες Επίσκεψης</h2>
          <p>Διεύθυνση: Kemankeş Karamustafa Paşa, Οδός Kemeraltı αρ. 25, 34425 Καράκιοϊ, Μπέγιογλου / Κωνσταντινούπολη. Τηλέφωνο: <a href="tel:+902122448636">+90 212 244 86 36</a> · Email: <a href="mailto:info@galatarumokulu.org">info@galatarumokulu.org</a>. Οι εκθεσιακοί χώροι είναι ανοιχτοί Τρίτη–Σάββατο και κλειστοί Κυριακή και Δευτέρα. Για τις ώρες επίσκεψης επικοινωνήστε μαζί μας.</p>
        </section>
        <section>
          <h2>Πρόσβαση και Ανεξάρτητο Simone Restaurant</h2>
          <p>Σε απόσταση 250 m από το τραμ T1 Tophane, 400 m από το Galataport και 500 m από την αποβάθρα Καράκιοϊ. Το ανεξάρτητο <a href="https://www.simoneistanbul.com/" target="_blank" rel="noopener noreferrer">Simone Restaurant</a> στην ταράτσα λειτουργεί Δευτέρα–Σάββατο 17:00–00:00 (Κυριακή κλειστό), ανεξάρτητα από το πρόγραμμα της Σχολής.</p>
        </section>`;
        }
        return `
        <section>
          <h2>Address, Telephone, and Visiting Days</h2>
          <p>Official address: Kemankeş Karamustafa Paşa Mh., Kemeraltı Caddesi No:25, 34425 Karaköy, Beyoğlu / Istanbul. Telephone: <a href="tel:+902122448636">+90 212 244 86 36</a> · Email: <a href="mailto:info@galatarumokulu.org">info@galatarumokulu.org</a>. Exhibition and cultural center spaces are open Tuesday–Saturday and closed on Sunday and Monday; please contact us for current visiting hours.</p>
        </section>
        <section>
          <h2>Transport Access and Independent Rooftop Simone Restaurant</h2>
          <p>Located 250 m (3-min walk) from Tophane T1 Tram Station, 400 m (5-min walk) from Galataport Istanbul, and 500 m (6-min walk) from Karaköy Ferry Pier. Independent rooftop <a href="https://www.simoneistanbul.com/" target="_blank" rel="noopener noreferrer">Simone Restaurant</a> operates Monday–Saturday from 17:00 to 00:00 (closed Sunday), separate from school exhibition visiting days.</p>
        </section>`;
    }

    if (basePath === '/ammf') {
        if (lang === 'tr') {
            return `
        <section>
          <h2>Athanasios ve Marina Martinou Vakfı (AMMF) Restorasyon Ortaklığı</h2>
          <p>1910 tarihli neoklasik Galata Rum Okulu binasının özgün mimari dokusunu koruyarak çağdaş bir kültür merkezine dönüştüren kapsamlı restorasyon projesi, <a href="https://www.iamm.gr/en/" target="_blank" rel="noopener noreferrer">Athanasios ve Marina Martinou Vakfı (AMMF)</a> iş birliği ve desteğiyle hayata geçirilmiştir. Yapının kuruluş öyküsünü <a href="${escapeHtml(historyHref)}">Tarihçe</a> sayfamızda inceleyebilirsiniz.</p>
        </section>`;
        }
        if (lang === 'el') {
            return `
        <section>
          <h2>Σύμπραξη Αποκατάστασης με το Ίδρυμα Αθανασίου και Μαρίνας Μαρτίνου (AMMF)</h2>
          <p>Η ολοκληρωμένη αρχιτεκτονική αποκατάσταση του νεοκλασικού διδακτηρίου του 1910 της Αστικής Σχολής Γαλατά υλοποιήθηκε με τη γενναιόδωρη στήριξη του <a href="https://www.iamm.gr/en/" target="_blank" rel="noopener noreferrer">Ιδρύματος Αθανασίου και Μαρίνας Μαρτίνου (AMMF)</a>. Διαβάστε περισσότερα στη σελίδα <a href="${escapeHtml(historyHref)}">Ιστορία</a>.</p>
        </section>`;
        }
        return `
        <section>
          <h2>Architectural Restoration Partnership with AMMF</h2>
          <p>The comprehensive architectural restoration preserving the 1910 neoclassical fabric of the Galata Greek School and transforming it into a contemporary cultural center was realized in partnership with the <a href="https://www.iamm.gr/en/" target="_blank" rel="noopener noreferrer">Athanasios and Marina Martinou Foundation (AMMF)</a>. Explore the full institutional timeline on our <a href="${escapeHtml(historyHref)}">History</a> page.</p>
        </section>`;
    }

    if (basePath === '/gecmis-etkinlikler/:slug') {
        if (lang === 'tr') {
            return `
        <section>
          <h2>Etkinlik Mekânı ve Sergi Arşivi</h2>
          <p>Bu etkinlik İstanbul Karaköy’deki <a href="${escapeHtml(localizeRoute('/', lang))}">Galata Rum Okulu Vakfı - Kültür Merkezi</a> bünyesinde düzenlenmiştir. Tüm sergi ve program kayıtları için <a href="${escapeHtml(eventsHref)}">Geçmiş Etkinlikler</a> arşivine göz atabilir veya benzer bir organizasyon için <a href="${escapeHtml(venueHref)}">Mekan Kiralama</a> sayfamızı inceleyebilirsiniz.</p>
        </section>`;
        }
        if (lang === 'el') {
            return `
        <section>
          <h2>Χώρος Διοργάνωσης και Αρχείο Εκθέσεων</h2>
          <p>Η εκδήλωση φιλοξενήθηκε στην <a href="${escapeHtml(localizeRoute('/', lang))}">Αστική Σχολή Γαλατά – Πολιτιστικό Κέντρο</a> στο Καράκιοϊ Κωνσταντινούπολης. Εξερευνήστε όλες τις <a href="${escapeHtml(eventsHref)}">Παρελθούσες Εκδηλώσεις</a> ή δείτε τις προδιαγραφές <a href="${escapeHtml(venueHref)}">Ενοικίασης Χώρου</a>.</p>
        </section>`;
        }
        return `
        <section>
          <h2>Venue Context &amp; Exhibition Archive</h2>
          <p>Hosted at the <a href="${escapeHtml(localizeRoute('/', lang))}">Galata Greek School Foundation - Cultural Center</a> in Karaköy, Istanbul. Browse all cultural programs in our <a href="${escapeHtml(eventsHref)}">Past Events &amp; Exhibitions</a> archive or explore <a href="${escapeHtml(venueHref)}">Heritage Venue Hire</a> specifications.</p>
        </section>`;
    }

    if (lang === 'tr') {
        return `
        <section>
          <h2>Kurumsal Bilgilendirme ve İletişim</h2>
          <p>Galata Rum Okulu Vakfı - Kültür Merkezi · Kemeraltı Caddesi No:25, 34425 Karaköy, Beyoğlu / İstanbul · <a href="tel:+902122448636">+90 212 244 86 36</a> · <a href="mailto:info@galatarumokulu.org">info@galatarumokulu.org</a> · <a href="${escapeHtml(contactHref)}">Bize Ulaşın</a>.</p>
        </section>`;
    }
    if (lang === 'el') {
        return `
        <section>
          <h2>Θεσμικές Πληροφορίες &amp; Επικοινωνία</h2>
          <p>Αστική Σχολή Γαλατά – Πολιτιστικό Κέντρο · Οδός Kemeraltı αρ. 25, 34425 Καράκιοϊ, Κωνσταντινούπολη · <a href="tel:+902122448636">+90 212 244 86 36</a> · <a href="mailto:info@galatarumokulu.org">info@galatarumokulu.org</a> · <a href="${escapeHtml(contactHref)}">Επικοινωνία</a>.</p>
        </section>`;
    }
    return `
        <section>
          <h2>Institutional Notice &amp; Contact</h2>
          <p>Galata Greek School Foundation - Cultural Center · Kemeraltı Caddesi No:25, 34425 Karaköy, Beyoğlu / Istanbul · <a href="tel:+902122448636">+90 212 244 86 36</a> · <a href="mailto:info@galatarumokulu.org">info@galatarumokulu.org</a> · <a href="${escapeHtml(contactHref)}">Contact Us</a>.</p>
        </section>`;
}

function buildSemanticPrerenderMain({
    lang,
    basePath = '/',
    h1,
    description,
    canonicalPath,
    trPath,
    enPath,
    elPath,
    heroImage = '',
    heroImageAlt = '',
    extraBodyText = '',
    hubLinksHtml = '',
}) {
    const navItems = [
        { path: '/', label: { tr: 'Ana Sayfa', en: 'Home', el: 'Αρχική Σελίδα' } },
        { path: '/tarihce', label: { tr: 'Tarihçe / Hakkımızda (About)', en: 'About & History', el: 'Ιστορία & Σχετικά με εμάς (About)' } },
        ...(ARCHIVE_PUBLIC_ENABLED
            ? [
                  { path: '/arsiv', label: { tr: 'Dijital Arşiv', en: 'Digital Archive', el: 'Ψηφιακό Αρχείο' } },
                  { path: '/arsiv/koleksiyon', label: { tr: 'Okul Koleksiyonu', en: 'School Collection', el: 'Συλλογή της Σχολής' } },
                  { path: '/arsiv/istanbul-rum', label: { tr: 'İstanbul Rumları Arşivi', en: 'Istanbul Greeks Archive', el: 'Αρχείο Ρωμιών της Πόλης' } },
              ]
            : []),
        { path: '/mekan-kiralama', label: { tr: 'Mekan Kiralama', en: 'Historic Venue Hire', el: 'Ενοικίαση Χώρου' } },
        { path: '/gecmis-etkinlikler', label: { tr: 'Geçmiş Etkinlikler', en: 'Past Events', el: 'Παρελθούσες Εκδηλώσεις' } },
        { path: '/ammf', label: { tr: 'AMMF Vakfı', en: 'AMMF Foundation', el: 'Ίδρυμα AMMF' } },
        { path: '/bize-ulasin', label: { tr: 'Bize Ulaşın (Contact)', en: 'Contact Us', el: 'Επικοινωνία' } },
        { path: '/kvkk', label: { tr: 'KVKK', en: 'PDPL (KVKK)', el: 'Προστασία Δεδομένων (KVKK)' } },
        { path: '/gizlilik-politikasi', label: { tr: 'Gizlilik Politikası (Privacy Policy)', en: 'Privacy Policy', el: 'Πολιτική Απορρήτου' } },
        { path: '/cerez-politikasi', label: { tr: 'Çerez Politikası', en: 'Cookie Policy', el: 'Πολιτική Cookies' } },
    ];

    const navLinks = navItems
        .map((item) => {
            const href = localizeRoute(item.path, lang);
            return `<li><a href="${escapeHtml(href)}">${escapeHtml(item.label[lang])}</a></li>`;
        })
        .join('');

    const langSwitchLinks = `
      <ul>
        <li><a href="${escapeHtml(trPath)}" hreflang="tr">Türkçe</a></li>
        <li><a href="${escapeHtml(enPath)}" hreflang="en">English</a></li>
        <li><a href="${escapeHtml(elPath)}" hreflang="el">Ελληνικά</a></li>
      </ul>`;

    const navHeading =
        lang === 'tr'
            ? 'Kurumsal Bağlantılar'
            : lang === 'el'
              ? 'Πλοήγηση Ιστοτόπου'
              : 'Site Navigation';

    const routeSectionsHtml = buildRouteSpecificSections(basePath, lang);

    return `<div id="root"><main data-prerender-shell="true" style="position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0;">
      <article>
        <h1>${escapeHtml(h1)}</h1>
        ${heroImage ? `<img src="${escapeHtml(heroImage)}" alt="${escapeHtml(heroImageAlt || h1)}" width="1200" height="675" fetchpriority="high" decoding="async" />` : ''}
        <p>${escapeHtml(description)}</p>
        ${extraBodyText ? `<p>${escapeHtml(extraBodyText)}</p>` : ''}
        ${routeSectionsHtml}
        ${hubLinksHtml}
        <nav aria-label="${escapeHtml(navHeading)}">
          <h2>${escapeHtml(navHeading)}</h2>
          <ul>${navLinks}</ul>
          ${langSwitchLinks}
        </nav>
      </article>
    </main></div>`;
}

function buildRouteHtml(templateHtml, meta) {
    const {
        lang,
        basePath = '/',
        title,
        description,
        h1,
        canonicalPath,
        trPath,
        enPath,
        elPath,
        ogImage = DEFAULT_OG_IMAGE,
        heroImage = '',
        heroImageAlt = '',
        noindex = false,
        schema = null,
        extraBodyText = '',
        hubLinksHtml = '',
    } = meta;

    const canonicalUrl = `${PRODUCTION_SITE_ORIGIN}${canonicalPath}`;
    const trUrl = `${PRODUCTION_SITE_ORIGIN}${trPath}`;
    const enUrl = `${PRODUCTION_SITE_ORIGIN}${enPath}`;
    const elUrl = `${PRODUCTION_SITE_ORIGIN}${elPath}`;
    const ogLocale = lang === 'tr' ? 'tr_TR' : lang === 'el' ? 'el_GR' : 'en_US';
    const robotsValue = noindex ? 'noindex, nofollow' : 'index, follow';

    const isHomeRoute = canonicalPath === '/' || canonicalPath === '/en' || canonicalPath === '/el';
    const headInjection = [
        `<title>${escapeHtml(title)}</title>`,
        isHomeRoute
            ? `<link rel="preload" as="image" imagesrcset="/images/homepage/hero-facade-mobile.webp 840w, /images/homepage/hero-facade-desktop.webp 1600w" imagesizes="100vw" fetchpriority="high" />`
            : '',
        `<meta name="description" content="${escapeHtml(description)}" />`,
        `<meta name="robots" content="${robotsValue}" />`,
        `<meta name="prerender-route" content="${escapeHtml(canonicalPath)}" />`,
        `<meta name="prerender-title" content="${escapeHtml(title)}" />`,
        `<meta name="prerender-description" content="${escapeHtml(description)}" />`,
        !noindex ? `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />` : '',
        !noindex ? `<link rel="alternate" hreflang="tr" href="${escapeHtml(trUrl)}" />` : '',
        !noindex ? `<link rel="alternate" hreflang="en" href="${escapeHtml(enUrl)}" />` : '',
        !noindex ? `<link rel="alternate" hreflang="el" href="${escapeHtml(elUrl)}" />` : '',
        !noindex ? `<link rel="alternate" hreflang="x-default" href="${escapeHtml(trUrl)}" />` : '',
        !noindex && canonicalPath === '/'
            ? `<link rel="alternate" type="text/markdown" href="/index.md" title="Markdown" />`
            : '',
        !noindex && heroImage
            ? `<link rel="preload" as="image" href="${escapeHtml(heroImage)}" fetchpriority="high" />`
            : '',
        `<meta property="og:type" content="website" />`,
        `<meta property="og:site_name" content="${escapeHtml(INSTITUTION_NAME[lang])}" />`,
        `<meta property="og:title" content="${escapeHtml(title)}" />`,
        `<meta property="og:description" content="${escapeHtml(description)}" />`,
        `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
        `<meta property="og:image" content="${escapeHtml(ogImage)}" />`,
        `<meta property="og:locale" content="${ogLocale}" />`,
        `<meta name="twitter:card" content="summary_large_image" />`,
        `<meta name="twitter:title" content="${escapeHtml(title)}" />`,
        `<meta name="twitter:description" content="${escapeHtml(description)}" />`,
        `<meta name="twitter:image" content="${escapeHtml(ogImage)}" />`,
        schema ? `<script type="application/ld+json" data-prerender-ld="true">${JSON.stringify(schema)}</script>` : '',
    ]
        .filter(Boolean)
        .join('\n  ');

    let html = templateHtml.replace(/<html\s+lang="[^"]*"/i, `<html lang="${lang}"`);
    html = html.replace(/<title>[\s\S]*?<\/title>/i, headInjection);

    const ssrFallback = buildSemanticPrerenderMain({
        lang,
        basePath,
        h1,
        description,
        canonicalPath,
        trPath,
        enPath,
        elPath,
        heroImage,
        heroImageAlt,
        extraBodyText,
        hubLinksHtml,
    });
    html = html.replace('<div id="root"></div>', ssrFallback);

    return html;
}

function writeRouteFile(distDir, routePath, htmlContent) {
    const cleanRoute = routePath === '/' ? '' : routePath.replace(/^\/+/, '');
    const targetDir = cleanRoute ? path.join(distDir, cleanRoute) : distDir;
    fs.mkdirSync(targetDir, { recursive: true });
    const outPath = path.join(targetDir, 'index.html');
    fs.writeFileSync(outPath, htmlContent, 'utf8');
}

async function fetchLiveSupabaseEventsForBuild(existingEvents) {
    const supabaseUrl = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || 'https://tvloakrlqazcadokliaf.supabase.co').replace(/\/+$/, '');
    const supabaseKey =
        process.env.VITE_SUPABASE_ANON_KEY ||
        process.env.SUPABASE_ANON_KEY ||
        'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR2bG9ha3JscWF6Y2Fkb2tsaWFmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzI5NTMwODcsImV4cCI6MjA4ODUyOTA4N30.yU2-aCCeVG9nuSAYQba04LZjVBIHsL64Mae0HckzZRo';

    try {
        const selectCols =
            'id,slug,title_tr,title_en,title_el,event_date,cover_image_url,type_tr,type_en,type_el,description_tr,description_en,description_el,created_at';
        const res = await fetch(
            `${supabaseUrl}/rest/v1/past_events?status=eq.published&select=${selectCols}&order=event_date.desc,created_at.desc`,
            {
                headers: {
                    apikey: supabaseKey,
                    Authorization: `Bearer ${supabaseKey}`,
                    Accept: 'application/json',
                },
                signal: AbortSignal.timeout(6000),
            }
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const liveRows = await res.json();
        if (!Array.isArray(liveRows) || liveRows.length === 0) return existingEvents;

        const existingIds = new Set(existingEvents.map((e) => e.id));
        const livePublishedIds = new Set(liveRows.map((r) => r.id));
        const kept = existingEvents.filter((e) => livePublishedIds.has(e.id));
        const cleanLf = (s) => (typeof s === 'string' ? s.replace(/\r\n/g, '\n').trim() : '');

        let addedCount = 0;
        for (const r of liveRows) {
            if (!existingIds.has(r.id)) {
                addedCount++;
                kept.push({
                    id: r.id,
                    slug: cleanLf(r.slug) || r.id,
                    title_tr: cleanLf(r.title_tr),
                    title_en: cleanLf(r.title_en),
                    title_el: cleanLf(r.title_el),
                    event_date: r.event_date,
                    cover_image_url: r.cover_image_url,
                    type_tr: cleanLf(r.type_tr),
                    type_en: cleanLf(r.type_en),
                    type_el: cleanLf(r.type_el),
                    description_tr: cleanLf(r.description_tr),
                    description_en: cleanLf(r.description_en),
                    description_el: cleanLf(r.description_el),
                });
            }
        }
        if (addedCount > 0) {
            console.log(`Live Supabase build sync: auto-merged ${addedCount} newly published /admin event(s).`);
        }
        return kept;
    } catch (err) {
        console.warn(`Live Supabase build sync skipped (using bundled snapshot): ${err instanceof Error ? err.message : String(err)}`);
        return existingEvents;
    }
}

async function run() {
    const distDir = path.join(__dirname, 'dist');
    const indexHtmlPath = path.join(distDir, 'index.html');
    const appHtmlPath = path.join(distDir, 'app.html');

    if (!fs.existsSync(indexHtmlPath)) {
        console.error('dist/index.html not found! Run vite build first.');
        process.exit(1);
    }

    // Read clean Vite-generated template by stripping any previously injected head tags or prerender shell
    let rawIndexHtml = fs.readFileSync(indexHtmlPath, 'utf8');
    // Reconstruct clean base template if index.html was already pre-rendered
    rawIndexHtml = rawIndexHtml
        .replace(
            /<title>[\s\S]*?<meta name="twitter:image"[^>]*>\s*(?:<script type="application\/ld\+json">[\s\S]*?<\/script>)?/i,
            '<title>Galata Rum Okulu Vakfı - Kültür Merkezi</title>'
        )
        .replace(/<div id="root">[\s\S]*?<\/main><\/div>/i, '<div id="root"></div>');

    const baseTemplate = rawIndexHtml;

    const adminSpecs = {
        tr: {
            path: '/admin',
            title: 'Galata CMS — Yönetici Paneli | Galata Rum Okulu',
            description:
                'Galata Rum Okulu Vakfı - Kültür Merkezi kurumsal içerik, sergi ve dijital arşiv yönetim paneli giriş ekranı.',
            h1: 'Galata CMS — Yönetici Paneli',
        },
        en: {
            path: '/en/admin',
            title: 'Galata CMS — Admin Portal | Galata Greek School',
            description:
                'Galata Greek School Foundation - Cultural Center institutional content, exhibition, and digital archive management portal.',
            h1: 'Galata CMS — Admin Portal',
        },
        el: {
            path: '/el/admin',
            title: 'Galata CMS — Πύλη Διαχείρισης | Σχολή Γαλατά',
            description:
                'Πύλη διαχείρισης περιεχομένου, εκθέσεων και ψηφιακού αρχείου της Αστικής Σχολής Γαλατά – Πολιτιστικού Κέντρου.',
            h1: 'Galata CMS — Πύλη Διαχείρισης',
        },
    };
    for (const lang of ['tr', 'en', 'el']) {
        const spec = adminSpecs[lang];
        const html = buildRouteHtml(baseTemplate, {
            lang,
            basePath: '/admin',
            title: spec.title,
            description: spec.description,
            h1: spec.h1,
            canonicalPath: spec.path,
            trPath: '/admin',
            enPath: '/en/admin',
            elPath: '/el/admin',
            noindex: true,
            schema: null,
        });
        if (lang === 'tr') {
            fs.writeFileSync(appHtmlPath, html, 'utf8');
        }
        writeRouteFile(distDir, spec.path, html);
    }
    console.log('Generated dist/app.html and localized /admin, /en/admin, /el/admin with noindex, nofollow');

    const snapshotPath = path.join(__dirname, 'src', 'data', 'seoRouteSnapshot.json');
    const snapshot = JSON.parse(fs.readFileSync(snapshotPath, 'utf8'));
    const events = await fetchLiveSupabaseEventsForBuild(snapshot.events || []);
    const artifacts = snapshot.artifacts || [];

    const usedTitles = new Set();
    const usedDescriptions = new Set();

    const sitemapEntries = [];
    const seenLocs = new Set();
    let writtenCount = 0;

    const addSitemapEntry = (loc, trPath, enPath, elPath, changefreq, priority) => {
        if (seenLocs.has(loc)) return;
        seenLocs.add(loc);
        sitemapEntries.push({
            loc,
            trUrl: `${PRODUCTION_SITE_ORIGIN}${trPath}`,
            enUrl: `${PRODUCTION_SITE_ORIGIN}${enPath}`,
            elUrl: `${PRODUCTION_SITE_ORIGIN}${elPath}`,
            changefreq,
            priority,
        });
    };

    const chunkUlLists = (liItems, size = 40) => {
        const chunks = [];
        for (let i = 0; i < liItems.length; i += size) {
            chunks.push(`<ul>${liItems.slice(i, i + size).join('')}</ul>`);
        }
        return chunks.join('');
    };

    // Pre-build hub directory links for /, /gecmis-etkinlikler and /arsiv* so dynamic routes are linked in static HTML
    const buildHomeLatestEventsSection = (lang) => {
        const latest = [...events]
            .sort((a, b) => String(b.event_date || '').localeCompare(String(a.event_date || '')))
            .slice(0, 3);
        if (latest.length === 0) return '';
        const items = latest
            .map((evt) => {
                const href = localizeRoute(`/gecmis-etkinlikler/${evt.slug}`, lang);
                const t = (lang === 'tr' ? evt.title_tr : lang === 'el' ? evt.title_el : evt.title_en) || evt.title_tr;
                const d = evt.event_date ? ` (${evt.event_date})` : '';
                return `<li><a href="${escapeHtml(href)}">${escapeHtml(t)}</a>${escapeHtml(d)}</li>`;
            })
            .join('');
        const heading =
            lang === 'tr'
                ? 'Son Etkinlikler ve Sergiler'
                : lang === 'el'
                  ? 'Πρόσφατες Εκδηλώσεις και Εκθέσεις'
                  : 'Latest Events and Exhibitions';
        return `<section><h2>${heading}</h2><ul>${items}</ul></section>`;
    };

    const buildEventHubLinks = (lang) => {
        const items = events.map((evt) => {
            const href = localizeRoute(`/gecmis-etkinlikler/${evt.slug}`, lang);
            const t = (lang === 'tr' ? evt.title_tr : lang === 'el' ? evt.title_el : evt.title_en) || evt.title_tr;
            return `<li><a href="${escapeHtml(href)}">${escapeHtml(t)}</a></li>`;
        });
        return `<section><h2>${lang === 'tr' ? 'Tüm Sergi ve Etkinlik Kayıtları' : lang === 'el' ? 'Όλες οι Εκθέσεις και Εκδηλώσεις' : 'All Exhibition and Event Records'}</h2>${chunkUlLists(items, 40)}</section>`;
    };

    const buildArtifactHubLinks = (lang) => {
        const items = artifacts.map((art) => {
            const href = localizeRoute(`/arsiv/eser/${art.id}`, lang);
            const t = (lang === 'tr' ? art.title_tr : lang === 'el' ? art.title_el : art.title_en) || art.title_tr;
            return `<li><a href="${escapeHtml(href)}">${escapeHtml(t)} (${escapeHtml(art.id.slice(0, 8))})</a></li>`;
        });
        return `<section><h2>${lang === 'tr' ? 'Dijital Arşiv Eser Dizini' : lang === 'el' ? 'Κατάλογος Ψηφιακών Τεκμηρίων' : 'Digital Archive Artifact Directory'}</h2>${chunkUlLists(items, 40)}</section>`;
    };

    const buildVenueMicePrerenderSection = (lang) => {
        if (lang === 'tr') {
            return `<section>
              <h2>Etkinlik, Sergi ve Kurumsal Organizasyon Alanları</h2>
              <p>Karaköy Kemeraltı Caddesi No:25 adresinde yer alan 1910 tarihli Galata Rum Okulu Kültür Merkezi; sergiler, konferanslar, marka lansmanları, gala yemekleri ve özel davetler için 3 katta toplam 1.060 m² etkinlik alanı ve 850 kişiye varan kapasite sunar.</p>
              <h3>Kat Bazlı Alan ve Kapasite Tablosu</h3>
              <table>
                <thead>
                  <tr><th>Etkinlik Katı</th><th>Alan</th><th>Kokteyl</th><th>Tiyatro / Konferans</th><th>Gala Yemeği</th><th>Sınıf / Toplantı</th><th>Tavan Yüksekliği</th></tr>
                </thead>
                <tbody>
                  <tr><td>Kat 1 — Çok Amaçlı Büyük Salon &amp; Fuaye</td><td>227 + 100 m²</td><td>350</td><td>250</td><td>160</td><td>120 / 60</td><td>6,26 m</td></tr>
                  <tr><td>Kat 2 — 3 Sergi ve Toplantı Salonu, Fuaye &amp; Balkon</td><td>275 m²</td><td>250</td><td>140</td><td>90</td><td>100 / 75</td><td>4,11 m</td></tr>
                  <tr><td>Kat 3 — 9 Sergi Salonu &amp; Merkez Fuaye</td><td>458 m²</td><td>450</td><td>320</td><td>220</td><td>180 / 80</td><td>3,97 m</td></tr>
                  <tr><td>Tüm Etkinlik Katları (Kat 1 + 2 + 3)</td><td>1.060 m²</td><td>850</td><td>650</td><td>450</td><td>300 / 150</td><td>3,97 – 6,26 m</td></tr>
                </tbody>
              </table>
              <h3>Konum ve Ulaşım Mesafeleri</h3>
              <p>Galataport İstanbul liman ve otoparkına 400 m (5 dk yürüyüş), Tophane T1 Tramvay İstasyonu’na 250 m (3 dk yürüyüş), Karaköy İskelesi ve Tarihi Tünel hattına 500 m (6 dk yürüyüş) mesafededir. Mekan ziyareti ve teklif için <a href="/bize-ulasin">Bize Ulaşın</a> sayfasından başvurabilirsiniz.</p>
              <h3>Destek Alanları, Basın &amp; Medya Kiti</h3>
              <p>1. katta piyanolu sanatçı odası/kulis ve Simone Restaurant dışında harici catering ile çalışıldığında kullanılabilen hazırlık mutfağı alanı bulunur; ayrıca kiralama için opsiyonel asma kat galeri ek alanı sunulmaktadır. Tüm kiralanabilir katların yüksek çözünürlüklü profesyonel fotoğraflarına <a href="/medya-kiti">Galata Rum Okulu Basın &amp; Medya Kiti (Google Drive)</a> üzerinden erişebilirsiniz.</p>
            </section>`;
        }
        if (lang === 'el') {
            return `<section>
              <h2>Χώροι Εκδηλώσεων, Εκθέσεων &amp; Εταιρικών Διοργανώσεων</h2>
              <p>Το ιστορικό νεοκλασικό τοπόσημο του 1910 της Αστικής Σχολής Γαλατά – Πολιτιστικού Κέντρου στην οδό Kemeraltı αρ. 25 στο Καράκιοϊ Κωνσταντινούπολης προσφέρει 1.060 m² σε 3 ορόφους εκδηλώσεων με χωρητικότητα έως 850 επισκέπτες για εκθέσεις, συνέδρια, εταιρικές παρουσιάσεις και δεξιώσεις.</p>
              <h3>Πίνακας Χώρων &amp; Χωρητικότητας ανά Όροφο</h3>
              <table>
                <thead>
                  <tr><th>Όροφος Εκδηλώσεων</th><th>Εμβαδόν</th><th>Κοκτέιλ</th><th>Θέατρο / Συνέδριο</th><th>Δείπνο Γκαλά</th><th>Σεμινάριο / Σύσκεψη</th><th>Ύψος Οροφής</th></tr>
                </thead>
                <tbody>
                  <tr><td>1ος Όροφος — Μεγάλη Αίθουσα &amp; Φουαγιέ</td><td>227 + 100 m²</td><td>350</td><td>250</td><td>160</td><td>120 / 60</td><td>6,26 m</td></tr>
                  <tr><td>2ος Όροφος — 3 Αίθουσες, Φουαγιέ &amp; Εξώστης</td><td>275 m²</td><td>250</td><td>140</td><td>90</td><td>100 / 75</td><td>4,11 m</td></tr>
                  <tr><td>3ος Όροφος — 9 Αίθουσες Εκθέσεων &amp; Φουαγιέ</td><td>458 m²</td><td>450</td><td>320</td><td>220</td><td>180 / 80</td><td>3,97 m</td></tr>
                  <tr><td>Όλοι οι Όροφοι Εκδηλώσεων (1 + 2 + 3)</td><td>1.060 m²</td><td>850</td><td>650</td><td>450</td><td>300 / 150</td><td>3,97 – 6,26 m</td></tr>
                </tbody>
              </table>
              <h3>Τοποθεσία &amp; Πρόσβαση</h3>
              <p>Σε απόσταση 400 m από το Galataport, 250 m από τον σταθμό τραμ T1 Tophane και 500 m από την αποβάθρα Καράκιοϊ.</p>
              <h3>Βοηθητικοί Χώροι &amp; Press / Media Kit</h3>
              <p>Διατίθενται αίθουσα καλλιτεχνών/παρασκήνιο με πιάνο, χώρος προετοιμασίας για εξωτερικό catering και προαιρετική γκαλερί ημιωρόφου. Για φωτογραφίες υψηλής ανάλυσης των διαθέσιμων χώρων, επισκεφθείτε το <a href="/medya-kiti?lang=el">Press &amp; Media Kit (Google Drive)</a>.</p>
            </section>`;
        }
        return `<section>
          <h2>Event, Exhibition &amp; Corporate Venue Spaces</h2>
          <p>Located at Kemeraltı Caddesi No:25 in Karaköy, Istanbul, the 1910 neoclassical Galata Greek School Cultural Center offers 1,060 m² of event space across 3 floors with capacity for up to 850 guests — ideal for exhibitions, conferences, brand launches, and gala receptions.</p>
          <h3>Floor-by-Floor Space &amp; Capacity Table</h3>
          <table>
            <thead>
              <tr><th>Event Level &amp; Space</th><th>Area</th><th>Cocktail</th><th>Theater</th><th>Gala Dinner</th><th>Classroom / Boardroom</th><th>Ceiling Height</th></tr>
            </thead>
            <tbody>
              <tr><td>Level 1 — Grand Multipurpose Hall &amp; Foyer</td><td>227 + 100 m²</td><td>350</td><td>250</td><td>160</td><td>120 / 60</td><td>6.26 m</td></tr>
              <tr><td>Level 2 — 3 Exhibition &amp; Seminar Halls &amp; Balcony</td><td>275 m²</td><td>250</td><td>140</td><td>90</td><td>100 / 75</td><td>4.11 m</td></tr>
              <tr><td>Level 3 — 9 Exhibition Galleries &amp; Central Foyer</td><td>458 m²</td><td>450</td><td>320</td><td>220</td><td>180 / 80</td><td>3.97 m</td></tr>
              <tr><td>All Event Floors Combined (Levels 1 + 2 + 3)</td><td>1,060 m²</td><td>850</td><td>650</td><td>450</td><td>300 / 150</td><td>3.97 – 6.26 m</td></tr>
            </tbody>
          </table>
          <h3>Location &amp; Transport Distances</h3>
          <p>Situated 400 m (5-min walk) from Galataport Istanbul Cruise Terminal, 250 m (3-min walk) from Tophane T1 Tram Station, and 500 m (6-min walk) from Karaköy Ferry Terminal &amp; Tünel Funicular. Contact our team via <a href="/en/bize-ulasin">Contact Us</a> to schedule a venue visit or request a proposal.</p>
          <h3>Support Spaces &amp; Press / Media Kit</h3>
          <p>Level 1 includes a daylit artist green room with piano and lockers plus a dedicated prep kitchen for external caterers (alongside rooftop Simone Restaurant catering), with an optional mezzanine gallery rental extension. Download high-resolution venue photographs via our <a href="/medya-kiti?lang=en">Press &amp; Media Kit (Google Drive)</a>.</p>
        </section>`;
    };

    const assetsDir = path.join(distDir, 'assets');
    const builtHeroFacadeFile = fs.existsSync(assetsDir)
        ? fs.readdirSync(assetsDir).find((f) => /^hero-facade-wide-.*\.webp$/i.test(f))
        : null;
    const defaultHeroImage = builtHeroFacadeFile
        ? `/assets/${builtHeroFacadeFile}`
        : '/images/homepage/hero-facade.jpg';

    const getStaticHeroMeta = (basePath, lang) => {
        if (basePath === '/mekan-kiralama') {
            return {
                heroImage: '/images/homepage/venue-hero.webp',
                heroImageAlt:
                    lang === 'tr'
                        ? 'Galata Rum Okulu tarihi etkinlik, MICE ve sergi mekanı kiralama salonu — 1.060 m², 850 kişilik kapasite'
                        : lang === 'el'
                          ? 'Ιστορικός χώρος εκδηλώσεων, MICE και εκθέσεων της Αστικής Σχολής Γαλατά — 1.060 m², έως 850 προσκεκλημένοι'
                          : 'Galata Greek School historic heritage event space and exhibition venue hire in Karaköy, Istanbul — 1,060 m², up to 850 guests',
            };
        }
        if (basePath === '/tarihce') {
            return {
                heroImage: '/images/architecture/tabanlioglu-1905-tarihi-cephe.jpg',
                heroImageAlt:
                    lang === 'tr'
                        ? 'Galata Rum Okulu 1905–1910 tarihi neoklasik dış cephesi, Karaköy Beyoğlu İstanbul'
                        : lang === 'el'
                          ? 'Ιστορική νεοκλασική πρόσοψη της Αστικής Σχολής Γαλατά (1905–1910) στην Κωνσταντινούπολη'
                          : 'Historic 1905–1910 neoclassical facade of the Galata Greek School in Karaköy, Istanbul',
            };
        }
        if (basePath === '/ammf') {
            return {
                heroImage: '/images/ammf/acilis.webp',
                heroImageAlt:
                    lang === 'tr'
                        ? 'Athanasios ve Marina Martinou Vakfı (AMMF) ile Galata Rum Okulu tarihi restorasyon açılışı'
                        : lang === 'el'
                          ? 'Εγκαίνια αποκατάστασης της Αστικής Σχολής Γαλατά σε σύμπραξη με το Ίδρυμα AMMF'
                          : 'Galata Greek School architectural restoration inauguration in partnership with AMMF',
            };
        }
        return {
            heroImage: defaultHeroImage,
            heroImageAlt:
                lang === 'tr'
                    ? 'Galata Rum Okulu Vakfı - Kültür Merkezi 1910 tarihi neoklasik cephe ve etkinlik mekanı, Karaköy İstanbul'
                    : lang === 'el'
                      ? 'Αστική Σχολή Γαλατά – Πολιτιστικό Κέντρο, ιστορικό νεοκλασικό κτίριο του 1910 και χώρος εκδηλώσεων στην Κωνσταντινούπολη'
                      : 'Galata Greek School Foundation - Cultural Center 1910 neoclassical landmark and heritage event venue in Karaköy, Istanbul',
        };
    };

    // 1. Static Pages
    for (const page of STATIC_PAGES) {
        if (!ARCHIVE_PUBLIC_ENABLED && page.basePath.startsWith('/arsiv')) {
            continue;
        }
        const trPath = localizeRoute(page.basePath, 'tr');
        const enPath = localizeRoute(page.basePath, 'en');
        const elPath = localizeRoute(page.basePath, 'el');

        for (const lang of ['tr', 'en', 'el']) {
            const routePath = localizeRoute(page.basePath, lang);
            const title = page.title[lang];
            const description = page.description[lang];
            usedTitles.add(title.toLowerCase());
            usedDescriptions.add(description.toLowerCase());

            let hubLinksHtml = '';
            if (page.basePath === '/') {
                hubLinksHtml = buildHomeLatestEventsSection(lang);
            } else if (page.basePath === '/gecmis-etkinlikler') {
                hubLinksHtml = buildEventHubLinks(lang);
            } else if (page.basePath.startsWith('/arsiv')) {
                hubLinksHtml = buildArtifactHubLinks(lang);
            } else if (page.basePath === '/mekan-kiralama') {
                hubLinksHtml = buildVenueMicePrerenderSection(lang);
            }

            const { heroImage, heroImageAlt } = getStaticHeroMeta(page.basePath, lang);

            const html = buildRouteHtml(baseTemplate, {
                lang,
                basePath: page.basePath,
                title,
                description,
                h1: page.h1[lang],
                canonicalPath: routePath,
                trPath,
                enPath,
                elPath,
                heroImage,
                heroImageAlt,
                schema: buildInstitutionalSchema(
                    `${PRODUCTION_SITE_ORIGIN}${routePath}`,
                    page.basePath,
                    lang,
                    title,
                    description
                ),
                hubLinksHtml,
            });
            writeRouteFile(distDir, routePath, html);
            writtenCount++;
            addSitemapEntry(
                `${PRODUCTION_SITE_ORIGIN}${routePath}`,
                trPath,
                enPath,
                elPath,
                page.changefreq,
                page.priority
            );
        }
    }

    // 2. Dynamic Event Pages (100 x 3 = 300 stabilized slug routes + UUID alias routes)
    for (let i = 0; i < events.length; i++) {
        const evt = events[i];
        const slug = evt.slug;
        const basePath = `/gecmis-etkinlikler/${slug}`;
        const trPath = localizeRoute(basePath, 'tr');
        const enPath = localizeRoute(basePath, 'en');
        const elPath = localizeRoute(basePath, 'el');
        const yearStr = evt.event_date ? String(evt.event_date).slice(0, 4) : '';
        const shortDisambig = yearStr || slug.slice(0, 6);

        for (const lang of ['tr', 'en', 'el']) {
            const routePath = localizeRoute(basePath, lang);
            const rawTitle =
                (lang === 'tr' ? evt.title_tr : lang === 'el' ? evt.title_el : evt.title_en) || evt.title_tr;
            const fullTitle = ensureUniqueBoundedTitle(rawTitle, lang, shortDisambig, usedTitles);

            const rawEvtDesc =
                (lang === 'tr' ? evt.description_tr : lang === 'el' ? evt.description_el : evt.description_en) ||
                evt.description_tr ||
                '';
            const baseDescText =
                lang === 'tr'
                    ? `${rawTitle}${yearStr ? ` (${yearStr})` : ''} — ${INSTITUTION_NAME.tr} geçmiş sergi ve etkinlik arşivi kaydı.`
                    : lang === 'el'
                      ? `${rawTitle}${yearStr ? ` (${yearStr})` : ''} — Αρχείο εκθέσεων και εκδηλώσεων στην ${INSTITUTION_NAME.el}.`
                      : `${rawTitle}${yearStr ? ` (${yearStr})` : ''} — Past exhibition and cultural event hosted at ${INSTITUTION_NAME.en}.`;

            const desc = ensureUniqueBoundedDescription(
                baseDescText,
                rawTitle,
                lang,
                slug.slice(0, 8),
                usedDescriptions
            );

            const normalizedEventImage = normalizePrerenderMediaUrl(evt.cover_image_url);
            const eventUrl = `${PRODUCTION_SITE_ORIGIN}${routePath}`;
            const schemaStartDate =
                evt.id === '3dbe64d6-f936-4ae5-a8e3-3ad2390d6ded' && evt.event_date === '2016-03-23'
                    ? '2017-03-23'
                    : evt.event_date || '';
            const schemaEndDate = evt.end_date || schemaStartDate;
            const todayIso = new Date().toISOString().slice(0, 10);
            const isPastEvent = Boolean(schemaEndDate && schemaEndDate < todayIso);
            const performerName =
                (typeof evt.performer === 'string' && evt.performer.trim()) || INSTITUTION_NAME[lang];
            const eventSchema = {
                '@context': 'https://schema.org',
                '@type': 'Event',
                name: rawTitle,
                description: desc,
                url: eventUrl,
                startDate: schemaStartDate,
                ...(schemaEndDate ? { endDate: schemaEndDate } : {}),
                eventStatus: 'https://schema.org/EventScheduled',
                eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
                image: normalizedEventImage,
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
                    name: performerName,
                    url: PRODUCTION_SITE_ORIGIN,
                },
                organizer: {
                    '@type': 'Organization',
                    name: INSTITUTION_NAME[lang],
                    url: PRODUCTION_SITE_ORIGIN,
                },
                offers: {
                    '@type': 'Offer',
                    url: eventUrl,
                    price: '0',
                    priceCurrency: 'TRY',
                    availability: isPastEvent
                        ? 'https://schema.org/SoldOut'
                        : 'https://schema.org/InStock',
                    ...(schemaStartDate ? { validFrom: schemaStartDate } : {}),
                },
            };

            const html = buildRouteHtml(baseTemplate, {
                lang,
                basePath: '/gecmis-etkinlikler/:slug',
                title: fullTitle,
                description: desc,
                h1: rawTitle,
                canonicalPath: routePath,
                trPath,
                enPath,
                elPath,
                ogImage: normalizedEventImage,
                heroImage: normalizedEventImage,
                heroImageAlt: `${rawTitle} — ${INSTITUTION_NAME[lang]}`,
                schema: eventSchema,
                extraBodyText: rawEvtDesc
                    ? `${rawEvtDesc.slice(0, 600)} (${slug})`
                    : `${lang === 'tr' ? 'Etkinlik kodu' : lang === 'el' ? 'Κωδικός εκδήλωσης' : 'Event code'}: ${slug}`,
            });

            writeRouteFile(distDir, routePath, html);
            writtenCount++;
            addSitemapEntry(`${PRODUCTION_SITE_ORIGIN}${routePath}`, trPath, enPath, elPath, 'monthly', '0.6');

            // If this event's UUID differs from its stabilized slug, also write the UUID alias route pointing canonical to the stabilized slug
            if (evt.id && evt.id !== slug) {
                const uuidRoutePath = localizeRoute(`/gecmis-etkinlikler/${evt.id}`, lang);
                writeRouteFile(distDir, uuidRoutePath, html);
            }
        }
    }

    // 3. Verified Artifact Detail Pages (72 x 3 = 216 routes) — only generated when ARCHIVE_PUBLIC_ENABLED is true
    for (let i = 0; i < (ARCHIVE_PUBLIC_ENABLED ? artifacts.length : 0); i++) {
        const art = artifacts[i];
        const basePath = `/arsiv/eser/${art.id}`;
        const trPath = localizeRoute(basePath, 'tr');
        const enPath = localizeRoute(basePath, 'en');
        const elPath = localizeRoute(basePath, 'el');
        const shortCode = art.id.slice(0, 6).toUpperCase();

        for (const lang of ['tr', 'en', 'el']) {
            const routePath = localizeRoute(basePath, lang);
            const rawTitle =
                (lang === 'tr' ? art.title_tr : lang === 'el' ? art.title_el : art.title_en) || art.title_tr;
            const fullTitle = ensureUniqueBoundedTitle(rawTitle, lang, shortCode, usedTitles);
            const rawDesc =
                (lang === 'tr' ? art.description_tr : lang === 'el' ? art.description_el : art.description_en) || '';
            const desc = ensureUniqueBoundedDescription(rawDesc, rawTitle, lang, shortCode, usedDescriptions);

            const artifactSchema = {
                '@context': 'https://schema.org',
                '@type': 'CreativeWork',
                name: rawTitle,
                description: desc,
                identifier: art.id,
                url: `${PRODUCTION_SITE_ORIGIN}${routePath}`,
                isAccessibleForFree: true,
                isPartOf: {
                    '@type': ['Archive', 'ArchiveOrganization'],
                    name:
                        lang === 'tr'
                            ? `${INSTITUTION_NAME.tr} Arşivi`
                            : lang === 'el'
                              ? 'Αρχείο της Αστικής Σχολής Γαλατά – Πολιτιστικού Κέντρου'
                              : `${INSTITUTION_NAME.en} Archive`,
                    description:
                        'Historical archive preserving documents, photographs, and educational records of the Galata Greek School and the Greek community of Istanbul.',
                },
            };

            const html = buildRouteHtml(baseTemplate, {
                lang,
                basePath: '/arsiv/eser/:id',
                title: fullTitle,
                description: desc,
                h1: rawTitle,
                canonicalPath: routePath,
                trPath,
                enPath,
                elPath,
                schema: artifactSchema,
                extraBodyText: `${rawDesc} — ${lang === 'tr' ? 'Koleksiyon Envanter No' : lang === 'el' ? 'Αρ. Συλλογής' : 'Collection No.'}: ${art.id}.`,
            });

            writeRouteFile(distDir, routePath, html);
            writtenCount++;
            addSitemapEntry(`${PRODUCTION_SITE_ORIGIN}${routePath}`, trPath, enPath, elPath, 'monthly', '0.6');
        }
    }

    // 4. Write dist/404.html with noindex, nofollow
    const notFoundHtml = buildRouteHtml(baseTemplate, {
        lang: 'tr',
        basePath: '/404',
        title: '404 — Sayfa Bulunamadı | Galata Rum Okulu',
        description:
            'Aradığınız sayfa bulunamadı veya taşınmış olabilir. Galata Rum Okulu Vakfı - Kültür Merkezi ana sayfasına veya dijital arşive dönebilirsiniz.',
        h1: '404 — Sayfa Bulunamadı / Page Not Found / Η Σελίδα Δεν Βρέθηκε',
        canonicalPath: '/',
        trPath: '/',
        enPath: '/en',
        elPath: '/el',
        noindex: true,
        schema: null,
        extraBodyText:
            '# 404 Not Found — The requested URL does not exist on galatarumokulu.org. For AI agents and crawlers, consult https://galatarumokulu.org/llms.txt, https://galatarumokulu.org/index.md, or the full XML sitemap at https://galatarumokulu.org/sitemap.xml.',
    });
    fs.writeFileSync(path.join(distDir, '404.html'), notFoundHtml, 'utf8');

    // 6. Write public/sitemap.xml & dist/sitemap.xml
    const lastmod = new Date().toISOString().slice(0, 10);
    const xmlLines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"',
        '        xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ];

    for (const entry of sitemapEntries) {
        xmlLines.push('  <url>');
        xmlLines.push(`    <loc>${escapeXml(entry.loc)}</loc>`);
        xmlLines.push(`    <lastmod>${lastmod}</lastmod>`);
        xmlLines.push(`    <changefreq>${entry.changefreq}</changefreq>`);
        xmlLines.push(`    <priority>${entry.priority}</priority>`);
        xmlLines.push(`    <xhtml:link rel="alternate" hreflang="tr" href="${escapeXml(entry.trUrl)}" />`);
        xmlLines.push(`    <xhtml:link rel="alternate" hreflang="en" href="${escapeXml(entry.enUrl)}" />`);
        xmlLines.push(`    <xhtml:link rel="alternate" hreflang="el" href="${escapeXml(entry.elUrl)}" />`);
        xmlLines.push(`    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(entry.trUrl)}" />`);
        xmlLines.push('  </url>');
    }
    xmlLines.push('</urlset>');
    const sitemapXml = xmlLines.join('\n') + '\n';

    fs.writeFileSync(path.join(__dirname, 'public', 'sitemap.xml'), sitemapXml, 'utf8');
    fs.writeFileSync(path.join(distDir, 'sitemap-static.xml'), sitemapXml, 'utf8');
    if (fs.existsSync(path.join(distDir, 'sitemap.xml'))) {
        fs.unlinkSync(path.join(distDir, 'sitemap.xml'));
    }

    for (const staticFile of ['robots.txt', 'llms.txt', 'llms-full.txt', 'index.md', 'mekan-kiralama.md', 'speculation-rules.json']) {
        const srcFile = path.join(__dirname, 'public', staticFile);
        if (fs.existsSync(srcFile)) {
            fs.copyFileSync(srcFile, path.join(distDir, staticFile));
        }
    }

    console.log(
        `Static SEO pre-render complete: ${writtenCount} indexable route HTML files, dist/404.html, and ${sitemapEntries.length} deduplicated URLs in sitemap.xml.`
    );
}

run().catch((err) => {
    console.error('Prerender fatal error:', err);
    process.exit(1);
});
