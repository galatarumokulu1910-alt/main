/**
 * Galata Rum Okulu — Mekân Yönetimi MVP (GATE 2C Automated QA & Acceptance Suite)
 * Executes real TypeScript domain/defaults modules via Vite SSR loader + static SQL/security assertions
 * + read-only live anon RLS probe against tvloakrlqazcadokliaf (zero live writes).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');

const results = [];
async function test(id, name, fn) {
    try {
        await fn();
        results.push({ id, name, status: 'PASS' });
        console.log(`  [PASS] ${id} — ${name}`);
    } catch (err) {
        results.push({ id, name, status: 'FAIL', error: err instanceof Error ? err.message : String(err) });
        console.error(`  [FAIL] ${id} — ${name}\n         ${err instanceof Error ? err.message : String(err)}`);
    }
}

const vite = await createServer({
    root: projectRoot,
    logLevel: 'error',
    server: { middlewareMode: true },
    appType: 'custom',
});

try {
    const domain = await vite.ssrLoadModule('/src/services/venueManagement/domain.ts');
    const defaults = await vite.ssrLoadModule('/src/services/venueManagement/defaults.ts');

    console.log('\n=== GALATA RUM OKULU — MEKÂN YÖNETİMİ MVP TEST SUITE ===\n');

    await test('T-01', 'Standart tarife NULL iken sıfır fiyatlı teklif engellenir (AC-09)', () => {
        const res = domain.calculateEurQuote({
            selectedSpaceCodes: ['L1'],
            eventDays: 1,
            setupDays: 1,
            teardownDays: 1,
            rates: defaults.DEFAULT_RATES,
            services: [],
        });
        assert.equal(res.ok, false);
        assert.match(res.error, /Sıfır fiyatlı teklif oluşturulamaz/i);
    });

    await test('T-02', 'Standart tarife olmadan manuel pozitif özel günlük fiyat + gerekçe ile taslak teklif (GATE 2C)', () => {
        // Without reason -> blocked
        const noReason = domain.calculateEurQuote({
            selectedSpaceCodes: ['L1'],
            eventDays: 2,
            setupDays: 2,
            teardownDays: 1,
            rates: defaults.DEFAULT_RATES,
            customDailyRatesBySpace: { L1: 4000 },
            customRateReason: '',
            services: [],
        });
        assert.equal(noReason.ok, false);
        assert.match(noReason.error, /gerekçe/i);

        // With reason -> succeeds with 1+1 included and 1 extra setup day at 50%
        const okRes = domain.calculateEurQuote({
            selectedSpaceCodes: ['L1'],
            eventDays: 2,
            setupDays: 2,
            teardownDays: 1,
            rates: defaults.DEFAULT_RATES,
            customDailyRatesBySpace: { L1: 4000 },
            customRateReason: 'Yönetim kurulu ön onayı ile geçici özel günlük fiyat',
            services: [
                { service_group: 'energy_tech', label: 'Enerji ve Teknik Altyapı', description: 'Ek ses sistemi', amount_eur: 650 },
                { service_group: 'extra_security', label: 'Ek Güvenlik', description: '2 görevli', amount_eur: 400 },
                { service_group: 'cleaning', label: 'Temizlik', description: 'Etkinlik sonrası', amount_eur: 300 },
                { service_group: 'other', label: 'Diğer Hizmetler', description: 'Kuyruklu piyano akort', amount_eur: 250 },
            ],
        });
        assert.equal(okRes.ok, true);
        assert.equal(okRes.usesCustomRate, true);
        assert.equal(okRes.spaceSubtotalEur, 8000); // 2 * 4000
        assert.equal(okRes.extraDaysSubtotalEur, 2000); // 1 extra setup day * 50% of 4000
        assert.equal(okRes.servicesSubtotalEur, 1600); // 650+400+300+250
        assert.equal(okRes.totalEur, 11600);
    });

    await test('T-03', 'Çok katlı (L1 + L2) kiralama ve ilave kurulum/söküm %50 hesabı + immutable snapshot (AC-08, AC-10)', () => {
        const dynamicRates = defaults.DEFAULT_RATES.map((r) =>
            r.space_code === 'L1'
                ? { ...r, daily_rate_eur: 5000 }
                : r.space_code === 'L2'
                  ? { ...r, daily_rate_eur: 3000 }
                  : { ...r }
        );
        const calc = domain.calculateEurQuote({
            selectedSpaceCodes: ['L1', 'L2'],
            eventDays: 1,
            setupDays: 2,
            teardownDays: 2,
            rates: dynamicRates,
            services: [],
        });
        assert.equal(calc.ok, true);
        assert.equal(calc.spaceSubtotalEur, 8000); // 5000 + 3000
        // 1 extra setup + 1 extra teardown = 2 extra days per floor @ 50% => L1: 2*2500=5000, L2: 2*1500=3000 => 8000
        assert.equal(calc.extraDaysSubtotalEur, 8000);
        assert.equal(calc.totalEur, 16000);

        // Mutating tariff later must not alter computed quote snapshot
        const savedSnapshotTotal = calc.totalEur;
        dynamicRates[0].daily_rate_eur = 9999;
        assert.equal(calc.totalEur, savedSnapshotTotal);
        assert.equal(calc.items[0].unit_price_eur, 5000);
    });

    await test('T-04', 'Geçmiş kiralama kayıtları aktif pipeline ve Genel Bakış metriklerini bozmaz (GATE 2C)', () => {
        const seed = defaults.createDevSandboxSeed();
        const histCount = seed.requests.filter((r) => r.is_historical_record).length;
        assert.ok(histCount >= 1, 'Sandbox seed must contain at least one historical record');

        const summary = domain.computeOverviewSummary(seed.requests, seed.quotes, seed.payments, '2026-12-09');
        assert.equal(summary.stats.historicalCount, histCount);

        const allOverviewIds = [
            ...summary.unanswered.map((r) => r.id),
            ...summary.waitingInfo.map((r) => r.id),
            ...summary.followUpDue.map((r) => r.id),
            ...summary.quotesToPrepare.map((r) => r.id),
            ...summary.quotesAwaitingDecision.map((r) => r.id),
            ...summary.upcomingEvents.map((r) => r.id),
            ...summary.pendingPayments.map((x) => x.request.id),
        ];
        const historicalIds = new Set(seed.requests.filter((r) => r.is_historical_record).map((r) => r.id));
        for (const id of allOverviewIds) {
            assert.equal(historicalIds.has(id), false, `Historical record ${id} leaked into active Overview queues!`);
        }
    });

    await test('T-05', 'Teklif PDF HTML çıktısı GATE 2E iyileştirmeleri: temiz EUR, %50 EUR tutarları, Simone/Kat4/STD gizleme, koşullu akustik not ve XSS koruması', () => {
        const seed = defaults.createDevSandboxSeed();
        const reqL3 = {
            ...seed.requests[1],
            locale: 'tr',
            customer_name: 'Ayşe Yılmaz <script>alert(1)</script>',
            event_title: 'İstanbul Çağdaş Sanat Sergisi',
        };
        const quoteL3 = seed.quotes[0]; // L3 only, total 3450 EUR -> 1725 EUR each 50%
        const htmlTr = domain.buildQuotePdfHtml(reqL3, quoteL3, 'tr');
        assert.match(htmlTr, /TASLAK TEKLİF/);
        assert.match(htmlTr, /İstanbul Çağdaş Sanat Sergisi/);
        assert.match(htmlTr, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
        assert.doesNotMatch(htmlTr, /<script>alert\(1\)<\/script>/);
        // GATE 2E: No internal pricing label, no Simone/Kat 4 out-of-scope in customer PDF, no visible GRO-DOC-STD-1.0 in body
        assert.doesNotMatch(htmlTr, /İç Fiyatlandırma/);
        assert.doesNotMatch(htmlTr, /Simone Restaurant/);
        const bodyOnly = htmlTr.split('<body>')[1] || '';
        assert.doesNotMatch(bodyOnly, /GRO-DOC-STD-1\.0/);
        assert.match(htmlTr, /<meta name="gro-document-standard" content="GRO-DOC-STD-1\.0"/);
        // GATE 2E: 50% + 50% EUR installment amounts present
        assert.match(bodyOnly, /%50 — € 1\.725,00/);
        // GATE 2E: L3-only quote omits L1/L2 acoustic balcony note
        assert.doesNotMatch(bodyOnly, /akustik ilişki/);

        // L1 quote INCLUDES L1/L2 acoustic balcony note
        const quoteL1 = { ...quoteL3, selected_space_codes: ['L1'] };
        const htmlL1 = domain.buildQuotePdfHtml(reqL3, quoteL1, 'tr');
        assert.match(htmlL1, /akustik ilişki/);

        const htmlEn = domain.buildQuotePdfHtml(reqL3, quoteL3, 'en');
        assert.match(htmlEn, /DRAFT PROPOSAL/);
        assert.doesNotMatch(htmlEn, /Internal Pricing/);
        const htmlEl = domain.buildQuotePdfHtml(reqL3, quoteL3, 'el');
        assert.match(htmlEl, /ΠΡΟΣΧΕΔΙΟ ΠΡΟΣΦΟΡΑΣ/);
        assert.doesNotMatch(htmlEl, /Εσωτερική Τιμολόγηση/);
    });

    await test('T-06', '10 E-posta şablonu (E01..E10) TR/EN/EL desteği, TASLAK işareti ve eksik değişken kontrolü (AC-05, AC-06, GATE 2C)', () => {
        assert.equal(defaults.DEFAULT_EMAIL_TEMPLATES.length, 10);
        const codes = defaults.DEFAULT_EMAIL_TEMPLATES.map((t) => t.code);
        assert.deepEqual(codes, ['E01', 'E02', 'E03', 'E04', 'E05', 'E06', 'E07', 'E08', 'E09', 'E10']);

        for (const tpl of defaults.DEFAULT_EMAIL_TEMPLATES) {
            assert.equal(tpl.is_draft_content, true, `${tpl.code} must be marked TASLAK`);
            assert.ok(tpl.subject_tr && tpl.body_tr, `${tpl.code} TR missing`);
            assert.ok(tpl.subject_en && tpl.body_en, `${tpl.code} EN missing`);
            assert.ok(tpl.subject_el && tpl.body_el, `${tpl.code} EL missing`);
            // Greek Unicode verification
            assert.match(tpl.body_el, /[\u0370-\u03FF]/, `${tpl.code} EL must contain Greek characters`);
        }

        // Missing date/quote causes unresolved variables to be caught
        const seed = defaults.createDevSandboxSeed();
        const minimalReq = {
            ...seed.requests[0],
            event_start_date: null,
            event_end_date: null,
        };
        const e05 = defaults.DEFAULT_EMAIL_TEMPLATES.find((t) => t.code === 'E05');
        const renderedMissing = domain.renderEmailTemplate(e05, 'tr', minimalReq, null, defaults.DEFAULT_SPACES);
        assert.ok(renderedMissing.unresolved.includes('{{tarih_araligi}}'));
        assert.ok(renderedMissing.unresolved.includes('{{teklif_toplam_eur}}'));

        // Fully populated request resolves cleanly in EL
        const renderedEl = domain.renderEmailTemplate(e05, 'el', seed.requests[1], seed.quotes[0], defaults.DEFAULT_SPACES);
        assert.equal(renderedEl.unresolved.length, 0);
        assert.match(renderedEl.subject, /GRO-2026-0002/);
    });

    await test('T-07', 'Takvim kat kombinasyonları, ALL çakışma engeli, opsiyonel Asma Kat ve Kat 1/Kat 2 akustik uyarısı (AC-13, GATE 2C)', () => {
        const seed = defaults.createDevSandboxSeed();
        const internalL1 = seed.calendarBlocks.find(
            (b) => b.space_code === 'L1' && b.hold_status === 'internal'
        );
        const confirmedL3 = seed.calendarBlocks.find(
            (b) => b.space_code === 'L3' && b.hold_status === 'confirmed'
        );
        assert.ok(internalL1, 'Sandbox seed must include an internal L1 foundation event block');
        assert.ok(confirmedL3, 'Sandbox seed must include a confirmed L3 block');

        const conflictSameL1 = domain.findCalendarHardConflicts(
            { space_code: 'L1', start_date: internalL1.start_date, end_date: internalL1.end_date, request_id: 'other' },
            seed.calendarBlocks
        );
        assert.ok(conflictSameL1.length > 0, 'Same space L1 must hard-conflict with foundation event');

        const conflictAllL3 = domain.findCalendarHardConflicts(
            { space_code: 'ALL', start_date: confirmedL3.start_date, end_date: confirmedL3.end_date, request_id: 'other' },
            seed.calendarBlocks
        );
        assert.ok(conflictAllL3.length > 0, 'ALL must hard-conflict with confirmed L3');

        const noConflictL1OnL3 = domain.findCalendarHardConflicts(
            { space_code: 'L1', start_date: confirmedL3.start_date, end_date: confirmedL3.end_date, request_id: 'other' },
            seed.calendarBlocks
        );
        assert.equal(noConflictL1OnL3.length, 0, 'L1 should not hard-conflict with L3');

        // Kat 2 concurrent with Kat 1 triggers acoustic balcony warning
        const acousticWarn = domain.findAcousticBalconyWarnings(
            { space_code: 'L2', start_date: internalL1.start_date, end_date: internalL1.end_date, request_id: 'other' },
            seed.calendarBlocks
        );
        assert.ok(acousticWarn.length > 0, 'L2 on same date as L1 must trigger acoustic balcony warning');

        // Space catalog excludes Simone Restaurant and Kat 4; MEZZ is optional addon
        const spaceCodes = defaults.DEFAULT_SPACES.map((s) => s.code);
        assert.deepEqual(spaceCodes, ['L1', 'L2', 'L3', 'ALL', 'MEZZ']);
        const mezz = defaults.DEFAULT_SPACES.find((s) => s.code === 'MEZZ');
        assert.equal(mezz.is_optional_addon, true);
        const l1 = defaults.DEFAULT_SPACES.find((s) => s.code === 'L1');
        assert.equal(l1.support_areas_confirmed, false, 'Kat 1 support areas must NOT be marked confirmed');
    });

    await test('T-08', 'EUR teklif / TL tahsilat ayrımı ve kesin rezervasyon ön koşul kontrolü (AC-11, AC-12)', () => {
        const seed = defaults.createDevSandboxSeed();
        const reqPending = { ...seed.requests[1], contract_status: 'draft_sent' };
        const paysPending = seed.payments.filter((p) => p.request_id === reqPending.id);
        const check1 = domain.evaluateConfirmedReadiness(reqPending, paysPending);
        assert.equal(check1.ready, false);
        assert.equal(check1.missing.length, 2);

        const reqReady = { ...seed.requests[2] };
        const paysReady = seed.payments.filter((p) => p.request_id === reqReady.id);
        const check2 = domain.evaluateConfirmedReadiness(reqReady, paysReady);
        assert.equal(check2.ready, true);
        assert.equal(check2.missing.length, 0);
    });

    await test('T-09', 'OD-04 geriye uyumlu preferred_levels normalizasyonu (canonical + legacy TR/EN/EL)', () => {
        assert.deepEqual(domain.normalizePreferredLevelsToSpaceCodes(['level1', 'level3']), ['L1', 'L3']);
        assert.deepEqual(domain.normalizePreferredLevelsToSpaceCodes(['level4']), ['ALL']);
        assert.deepEqual(
            domain.normalizePreferredLevelsToSpaceCodes([
                'Kat 1 — Çok Amaçlı Büyük Salon & Fuaye (227 + 100 m²)',
                'Level 2 — 3 Exhibition Halls, Foyer & Balcony (275 m²)',
                'Όροφος 3 — 9 Αίθουσες Εκθέσεων & Φουαγιέ (458 m²)',
            ]),
            ['L1', 'L2', 'L3']
        );
        assert.deepEqual(
            domain.normalizePreferredLevelsToSpaceCodes(['Tüm Etkinlik Katları (Kat 1, 2 ve 3 — 1.060 m²)']),
            ['ALL']
        );
    });

    await test('T-10', 'SQL Migration güvenlik, RLS, private bucket, mükerrer engel ve KVKK Md. 6 denetimi (AC-01, AC-14, AC-15, AC-18)', () => {
        const sql = fs.readFileSync(
            path.join(projectRoot, 'supabase/migrations/20261209000000_venue_management_mvp.sql'),
            'utf8'
        );
        const expectedTables = [
            'venue_spaces',
            'venue_space_rates',
            'venue_service_catalog',
            'venue_requests',
            'venue_email_templates',
            'venue_correspondences',
            'venue_quotes',
            'venue_quote_items',
            'venue_payments',
            'venue_calendar_blocks',
            'venue_files',
            'venue_shared_documents',
            'venue_activity_logs',
        ];
        for (const t of expectedTables) {
            assert.match(sql, new RegExp(`'${t}'`), `Missing ${t} in RLS hardening array`);
        }
        assert.match(sql, /ALTER TABLE public\.%I ENABLE ROW LEVEL SECURITY;/);
        assert.match(sql, /ALTER TABLE public\.%I FORCE ROW LEVEL SECURITY;/);
        assert.match(sql, /REVOKE ALL ON public\.%I FROM PUBLIC, anon, authenticated;/);
        assert.match(sql, /source_inquiry_id\s+uuid\s+UNIQUE\s+REFERENCES\s+public\.venue_inquiries/i);
        assert.match(sql, /channel\s+text\s+NOT NULL\s+DEFAULT 'email'/i);
        assert.match(sql, /'venue-documents'.*false/i);
        assert.match(sql, /trg_venue_calendar_no_overlap/);
        assert.match(sql, /pg_advisory_xact_lock/);
        assert.match(sql, /public\.is_admin\(\)/);
        const sqlNoComments = sql.replace(/--.*$/gm, '');
        assert.doesNotMatch(sqlNoComments, /political|siyasi_gorus|party_affiliation/i);
        // Append-only activity log: SELECT + INSERT only (no UPDATE/DELETE grant or policy)
        assert.match(sql, /IF tbl = 'venue_activity_logs' THEN[\s\S]*GRANT SELECT, INSERT ON public\.%I TO authenticated;/);
    });

    await test('T-11', 'Copy & Paste sınır kontrolü: Gmail/SMTP/Resend/SendGrid veya otomatik gönderim kodu YOK (AC-07)', () => {
        const dirs = [
            path.join(projectRoot, 'src/services/venueManagement'),
            path.join(projectRoot, 'src/pages/AdminPage/components/VenueManagement'),
        ];
        for (const dir of dirs) {
            for (const file of fs.readdirSync(dir)) {
                if (!file.endsWith('.ts') && !file.endsWith('.tsx')) continue;
                const content = fs.readFileSync(path.join(dir, file), 'utf8');
                assert.doesNotMatch(content, /from\s+['"](nodemailer|resend|@sendgrid|googleapis)['"]/i, `Forbidden email SDK in ${file}`);
                assert.doesNotMatch(content, /gmail\.googleapis\.com|api\.resend\.com|api\.sendgrid\.com/i, `Forbidden email API URL in ${file}`);
            }
        }
    });

    await test('T-12', 'Canlı Supabase (tvloakrlqazcadokliaf) salt okunur yetkisiz anon erişim reddi kontrolü (AC-14)', async () => {
        const envPath = path.join(projectRoot, '.env');
        const envRaw = fs.readFileSync(envPath, 'utf8');
        const urlMatch = envRaw.match(/^VITE_SUPABASE_URL=(.+)$/m);
        const keyMatch = envRaw.match(/^VITE_SUPABASE_ANON_KEY=(.+)$/m);
        assert.ok(urlMatch && keyMatch, '.env must contain VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY');
        const url = urlMatch[1].trim().replace(/^["']|["']$/g, '');
        const key = keyMatch[1].trim().replace(/^["']|["']$/g, '');
        assert.ok(url.includes('tvloakrlqazcadokliaf'), 'Target must be tvloakrlqazcadokliaf');

        const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
        const rpcRes = await fetch(`${url}/rest/v1/rpc/is_admin`, { method: 'POST', headers, body: '{}' });
        assert.equal(rpcRes.status, 200);
        const isAdminVal = await rpcRes.json();
        assert.equal(isAdminVal, false, 'Anonymous is_admin() MUST return false');

        const inqRes = await fetch(`${url}/rest/v1/venue_inquiries?select=id&limit=1`, { headers });
        assert.equal(inqRes.status, 401, 'Anonymous read of venue_inquiries MUST be denied (401)');

        const admRes = await fetch(`${url}/rest/v1/admin_users?select=user_id&limit=1`, { headers });
        assert.equal(admRes.status, 401, 'Anonymous read of admin_users MUST be denied (401)');
    });

    await test('T-13', 'Gerçek binary PDF (%PDF- başlığı + application/pdf) doğrulaması ve SHA-256 bütünlük özeti (GATE 2E)', async () => {
        // Real binary PDF bytes
        const validPdfBytes = new TextEncoder().encode('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF\n');
        const okRes = await domain.validateAndHashBinaryPdf(validPdfBytes, 'application/pdf', 'GRO-2026-0001_Test_Teklif_V01_TR.pdf');
        assert.equal(okRes.ok, true);
        assert.match(okRes.sha256, /^[a-f0-9]{64}$/);
        // Deterministic hash check
        const okRes2 = await domain.validateAndHashBinaryPdf(validPdfBytes, 'application/pdf', 'GRO-2026-0001_Test_Teklif_V01_TR.pdf');
        assert.equal(okRes.sha256, okRes2.sha256);

        // Disguised HTML renamed to .pdf MUST be rejected
        const fakeHtmlAsPdf = new TextEncoder().encode('<!doctype html><html><body>Fake PDF</body></html>');
        const badHeader = await domain.validateAndHashBinaryPdf(fakeHtmlAsPdf, 'application/pdf', 'fake.pdf');
        assert.equal(badHeader.ok, false);
        assert.match(badHeader.error, /%PDF-/);

        // Wrong MIME type MUST be rejected
        const badMime = await domain.validateAndHashBinaryPdf(validPdfBytes, 'text/html', 'doc.pdf');
        assert.equal(badMime.ok, false);

        // Non-.pdf extension MUST be rejected
        const badExt = await domain.validateAndHashBinaryPdf(validPdfBytes, 'application/pdf', 'doc.html');
        assert.equal(badExt.ok, false);
    });

    await test('T-14', 'Türkçe durum/ek etiketleri ve DD.MM.YYYY tarih biçimlendirme (GATE 2E)', () => {
        assert.equal(domain.QUOTE_STATUS_LABELS_TR.draft.label, 'Taslak');
        assert.equal(domain.QUOTE_STATUS_LABELS_TR.sent.label, 'Gönderildi');
        assert.equal(domain.QUOTE_STATUS_LABELS_TR.accepted.label, 'Kabul Edildi');
        assert.equal(domain.QUOTE_STATUS_LABELS_TR.superseded.label, 'Eski Sürüm');
        assert.equal(domain.formatAttachmentLabelTr('quote_pdf'), 'Teklif PDF Belgesi (.pdf)');
        assert.equal(domain.formatDateTr('2026-12-09'), '09.12.2026');
        assert.equal(domain.formatDateTimeTr('2026-12-09T14:35:00Z'), '09.12.2026 14:35');
    });

    await test('T-15', 'Çok dilli Marketing Deck (TR/EN/EL) kesin dil eşleşmesi ve eksik dilde sıfır fallback (GATE 4+5)', () => {
        const docs = [
            {
                id: 'd-tr',
                doc_key: 'corporate_marketing_deck_tr',
                title_tr: 'TR',
                description_tr: null,
                file_name: 'GRO_Venue_Collection_TR.pdf',
                storage_bucket: 'venue-documents',
                storage_path: 'shared/corporate_marketing_deck_tr/v2.pdf',
                external_url: null,
                version_label: '2026-v2',
                updated_by: null,
                updated_at: '2026-12-09T00:00:00Z',
            },
            {
                id: 'd-en',
                doc_key: 'corporate_marketing_deck_en',
                title_tr: 'EN',
                description_tr: null,
                file_name: 'GRO_Venue_Collection_EN.pdf',
                storage_bucket: 'venue-documents',
                storage_path: 'shared/corporate_marketing_deck_en/v2.pdf',
                external_url: null,
                version_label: '2026-v2',
                updated_by: null,
                updated_at: '2026-12-09T00:00:00Z',
            },
            // Legacy unlocalized key must NEVER be silently returned as fallback for missing EL
            {
                id: 'd-legacy',
                doc_key: 'corporate_marketing_deck',
                title_tr: 'Legacy',
                description_tr: null,
                file_name: 'Old_Deck.pdf',
                storage_bucket: 'venue-documents',
                storage_path: 'shared/corporate_marketing_deck/old.pdf',
                external_url: null,
                version_label: 'v0',
                updated_by: null,
                updated_at: '2026-12-01T00:00:00Z',
            },
        ];

        assert.equal(domain.getMarketingDeckForLocale(docs, 'tr')?.file_name, 'GRO_Venue_Collection_TR.pdf');
        assert.equal(domain.getMarketingDeckForLocale(docs, 'en')?.file_name, 'GRO_Venue_Collection_EN.pdf');
        assert.equal(
            domain.getMarketingDeckForLocale(docs, 'el'),
            null,
            'Missing EL deck must return null — NEVER fall back silently to TR/EN/legacy!'
        );

        // Uploaded row without storage_path or external_url must also return null
        const emptyElDocs = [
            ...docs,
            {
                id: 'd-el-empty',
                doc_key: 'corporate_marketing_deck_el',
                title_tr: 'EL',
                description_tr: null,
                file_name: null,
                storage_bucket: 'venue-documents',
                storage_path: null,
                external_url: null,
                version_label: 'Bekleniyor',
                updated_by: null,
                updated_at: '2026-12-09T00:00:00Z',
            },
        ];
        assert.equal(domain.getMarketingDeckForLocale(emptyElDocs, 'el'), null);

        // E01 & E02 require marketing deck; E03 does not
        const e01 = defaults.DEFAULT_EMAIL_TEMPLATES.find((t) => t.code === 'E01');
        const e02 = defaults.DEFAULT_EMAIL_TEMPLATES.find((t) => t.code === 'E02');
        const e03 = defaults.DEFAULT_EMAIL_TEMPLATES.find((t) => t.code === 'E03');
        assert.equal(domain.doesTemplateRequireMarketingDeck(e01), true);
        assert.equal(domain.doesTemplateRequireMarketingDeck(e02), true);
        assert.equal(domain.doesTemplateRequireMarketingDeck(e03), false);
    });

    await test('T-16', 'E03/E08 bilinen 6 TR/EN/EL manuel placeholder tespiti ve meşru köşeli parantez toleransı (GATE 4+5)', () => {
        const known = [
            '[EK BİLGİLERİ YAZIN]',
            '[ADD REQUIRED DETAILS]',
            '[ΠΡΟΣΘΕΣΤΕ ΤΑ ΑΠΑΡΑΙΤΗΤΑ ΣΤΟΙΧΕΙΑ]',
            '[ALTERNATİF TARİH VE ALANLARI YAZIN]',
            '[ADD ALTERNATIVE DATES AND SPACES]',
            '[ΠΡΟΣΘΕΣΤΕ ΕΝΑΛΛΑΚΤΙΚΕΣ ΗΜΕΡΟΜΗΝΙΕΣ ΚΑΙ ΧΩΡΟΥΣ]',
        ];
        for (const ph of known) {
            const found = domain.findUnresolvedVariables(`Merhaba,\n\n${ph}\n\nSaygılarımızla`);
            assert.equal(found.length, 1, `Known manual placeholder MUST be detected: ${ph}`);
            assert.equal(found[0], ph);
        }

        // Case/whitespace variations of known TR/EL placeholders are still caught
        const lowerTr = domain.findUnresolvedVariables('Lütfen [ ek bilgileri yazın ] alanını doldurun.');
        assert.equal(lowerTr.length, 1);

        // Legitimate customer brackets MUST NOT be falsely blocked
        const legit = domain.findUnresolvedVariables(
            'Konu: [VIP] Galata [2026] — Ayşe Yılmaz [TEST] / [A.Ş.] / [TASLAK] / [DRAFT]'
        );
        assert.equal(legit.length, 0, `Legitimate brackets falsely flagged: ${legit.join(', ')}`);
    });

    await test('T-17', 'GATE 7: Europe/Istanbul bir sonraki iş günü hesabı (Pzt-Paz + UTC gece yarısı geçişi)', () => {
        // 2026-12-07 Monday 10:00 Istanbul -> Tuesday 2026-12-08
        assert.equal(domain.computeNextIstanbulBusinessDay('2026-12-07T07:00:00Z'), '2026-12-08');
        // 2026-12-10 Thursday 15:00 Istanbul -> Friday 2026-12-11
        assert.equal(domain.computeNextIstanbulBusinessDay('2026-12-10T12:00:00Z'), '2026-12-11');
        // 2026-12-10T21:30:00Z is 2026-12-11 00:30 (Friday) in Europe/Istanbul -> Monday 2026-12-14!
        assert.equal(domain.computeNextIstanbulBusinessDay('2026-12-10T21:30:00Z'), '2026-12-14');
        // 2026-12-11 Friday -> Monday 2026-12-14
        assert.equal(domain.computeNextIstanbulBusinessDay('2026-12-11T10:00:00Z'), '2026-12-14');
        // 2026-12-12 Saturday -> Monday 2026-12-14
        assert.equal(domain.computeNextIstanbulBusinessDay('2026-12-12T10:00:00Z'), '2026-12-14');
        // 2026-12-13 Sunday -> Monday 2026-12-14
        assert.equal(domain.computeNextIstanbulBusinessDay('2026-12-13T10:00:00Z'), '2026-12-14');
    });

    await test('T-18', 'GATE 7: Kanal Türkçe etiketleri, Yunanca/Türkçe legacy alan eşleştirme ve eşleştirilemeyen alan korunumu', () => {
        assert.equal(domain.CHANNEL_LABELS_TR.web_form, 'Web Sitesi');
        assert.equal(domain.CHANNEL_LABELS_TR.email, 'E-posta (Gmail)');
        assert.equal(domain.CHANNEL_LABELS_TR.phone, 'Telefon');
        assert.equal(domain.DEFAULT_WEB_INQUIRY_NEXT_ACTION, 'Talebi incele ve ilk yanıtı hazırla.');

        const mixed = [
            'level1',
            'Όροφος 2 — 2ος Όροφος — Αίθουσες Εκθέσεων, Φουαγιέ & Εξώστης (275 m²)',
            'Özel Avlu / Teras Talebi',
        ];
        assert.deepEqual(domain.normalizePreferredLevelsToSpaceCodes(mixed), ['L1', 'L2']);
        assert.deepEqual(domain.extractUnmappedPreferredLevels(mixed), ['Özel Avlu / Teras Talebi']);
    });

    await test('T-19', 'GATE 7: Web formu KVKK, spam/honeypot, hata atomikliği, FormSubmit sırası ve otomatik müşteri e-postası yasağı (AC-8, AC-10, AC-14, AC-15)', async () => {
        const formSvc = fs.readFileSync(
            path.join(projectRoot, 'src/services/formSubmissionService.ts'),
            'utf8'
        );
        const fnStart = formSvc.indexOf('export async function submitVenueInquiry');
        assert.ok(fnStart >= 0, 'submitVenueInquiry function must exist');
        const submitBody = formSvc.slice(fnStart, formSvc.indexOf('export async function submitArchiveInquiry'));
        const dbPos = submitBody.indexOf("insertRow('venue_inquiries'");
        const notifyPos = submitBody.indexOf('invokeNotification');
        assert.ok(dbPos > 0 && notifyPos > dbPos, 'venue_inquiries insertRow must precede notification dispatch');
        assert.match(formSvc, /INFO_RECIPIENT_EMAIL = 'info@galatarumokulu\.org'/);
        assert.doesNotMatch(formSvc, /service_role/i, 'service_role must NEVER appear in frontend service');
        assert.doesNotMatch(formSvc, /insertRow\(['"]venue_requests['"]/, 'Public form service must NEVER write directly to private venue_requests');

        // Runtime verification via customAdapter
        const formMod = await vite.ssrLoadModule('/src/services/formSubmissionService.ts');
        const calls = [];
        const basePayload = {
            fullName: 'Deniz Yılmaz',
            email: 'deniz.unit@example.invalid',
            phone: '+90 555 000 1212',
            company: 'Örnek Ajans',
            eventType: 'Sergi',
            guestCount: '50 - 160',
            preferredLevels: ['level1'],
            proposedDate: '2027-05-01',
            alternativeDates: '',
            techRequirements: [],
            message: 'Test mesajı',
            locale: 'tr',
            consentAccepted: true,
            honeypot: '',
        };

        // 1. Honeypot blocked
        const botRes = await formMod.submitVenueInquiry({ ...basePayload, honeypot: 'http://spam' }, {
            insertRow: async () => { calls.push('db'); return { error: null }; },
            invokeNotification: async () => { calls.push('notify'); return { error: null }; },
        });
        assert.equal(botRes.ok, false);
        assert.equal(botRes.code, 'BOT_REJECTED');
        assert.equal(calls.length, 0);

        // 2. Missing KVKK consent blocked
        const noConsent = await formMod.submitVenueInquiry({ ...basePayload, consentAccepted: false }, {
            insertRow: async () => { calls.push('db'); return { error: null }; },
            invokeNotification: async () => { calls.push('notify'); return { error: null }; },
        });
        assert.equal(noConsent.ok, false);
        assert.equal(noConsent.code, 'CONSENT_REQUIRED');
        assert.equal(calls.length, 0);

        // 3. DB/Trigger failure returns ok=false, persisted=false and does NOT dispatch notification
        const dbFail = await formMod.submitVenueInquiry(basePayload, {
            insertRow: async () => { calls.push('db-fail'); return { error: { code: 'P0001', message: 'TRIGGER_ERROR' } }; },
            invokeNotification: async () => { calls.push('notify-should-not-run'); return { error: null }; },
        });
        assert.equal(dbFail.ok, false);
        assert.equal(dbFail.persisted, false);
        assert.deepEqual(calls, ['db-fail']);

        // 4. Successful insert dispatches notification exactly once AFTER DB insert
        calls.length = 0;
        const okRes = await formMod.submitVenueInquiry({ ...basePayload, email: 'deniz.ok@example.invalid' }, {
            insertRow: async (tbl) => { calls.push(`db:${tbl}`); return { error: null }; },
            invokeNotification: async () => { calls.push('notify'); return { error: null }; },
        });
        assert.equal(okRes.ok, true);
        assert.equal(okRes.persisted, true);
        assert.equal(okRes.notificationDispatched, true);
        assert.deepEqual(calls, ['db:venue_inquiries', 'notify']);
    });

    await test('T-20', 'GATE 7: Migration & Rollback SQL güvenlik ve veri koruma denetimi', () => {
        const migSql = fs.readFileSync(
            path.join(projectRoot, 'supabase/migrations/20261209160000_auto_website_inquiry_to_venue_request.sql'),
            'utf8'
        );
        const rbSql = fs.readFileSync(
            path.join(projectRoot, 'supabase/rollbacks/20261209160000_auto_website_inquiry_to_venue_request_rollback.sql'),
            'utf8'
        );
        assert.match(migSql, /SECURITY DEFINER/);
        assert.match(migSql, /SET search_path = ''/);
        assert.match(migSql, /REVOKE ALL ON FUNCTION public\.sync_venue_inquiry_to_request\(\) FROM PUBLIC, anon, authenticated;/);
        assert.match(migSql, /ON CONFLICT \(source_inquiry_id\) DO NOTHING/);
        assert.match(migSql, /Europe\/Istanbul/);
        assert.match(migSql, /Talebi incele ve ilk yanıtı hazırla\./);
        // Must NEVER grant anon privileges on venue_requests
        assert.doesNotMatch(migSql, /GRANT\s+.*ON\s+public\.venue_requests\s+TO\s+anon/i);
        // Rollback MUST be 100% non-destructive (no DROP TABLE, no DELETE FROM)
        assert.doesNotMatch(rbSql, /DROP\s+TABLE/i);
        assert.doesNotMatch(rbSql, /DELETE\s+FROM/i);
        assert.match(rbSql, /DROP TRIGGER IF EXISTS trg_venue_inquiries_auto_create_request/i);
    });
} finally {
    await vite.close();
}

const passed = results.filter((r) => r.status === 'PASS').length;
const failed = results.filter((r) => r.status === 'FAIL').length;
console.log(`\n=== SUMMARY: ${passed}/${results.length} PASSED, ${failed} FAILED ===\n`);
if (failed > 0) process.exit(1);
