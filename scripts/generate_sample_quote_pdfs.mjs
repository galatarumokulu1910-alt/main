/**
 * Galata Rum Okulu — GATE 2D Sample Corporate Quote PDF Generator & Automated PDF QA
 * Produces 3 real A4 PDF deliverables (TR Grand Hall, EN Multi-Floor, EL Exhibition)
 * plus page-by-page PNG renders for visual inspection. Uses synthetic test rates clearly marked as TEST.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import puppeteer from 'puppeteer';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const outPdfDir = path.resolve(projectRoot, '../../reports/venue-management-discovery/sample-pdfs');
const outQaDir = path.resolve(projectRoot, '../../reports/venue-management-discovery/screenshots/pdf-qa');
fs.mkdirSync(outPdfDir, { recursive: true });
fs.mkdirSync(outQaDir, { recursive: true });

const vite = await createServer({
    root: projectRoot,
    logLevel: 'error',
    server: { host: '127.0.0.1', port: 0 },
});
await vite.listen();
const addr = vite.httpServer.address();
const baseUrl = `http://127.0.0.1:${addr.port}`;

const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
});

try {
    const domain = await vite.ssrLoadModule('/src/services/venueManagement/domain.ts');
    const defaults = await vite.ssrLoadModule('/src/services/venueManagement/defaults.ts');
    const quoteDoc = await vite.ssrLoadModule('/src/services/venueManagement/quoteDocument.ts');
    const brand = await vite.ssrLoadModule('/src/services/venueManagement/corporateBrandConfig.ts');

    // Helper: load local public/images/venue/*.webp as base64 data URI so PDF has zero network dependency
    const loadPhotoDataUri = (publicPath) => {
        const diskPath = path.join(projectRoot, 'public', publicPath.replace(/^\//, ''));
        const buf = fs.readFileSync(diskPath);
        const ext = path.extname(diskPath).slice(1).toLowerCase();
        const mime = ext === 'webp' ? 'image/webp' : ext === 'png' ? 'image/png' : 'image/jpeg';
        return `data:${mime};base64,${buf.toString('base64')}`;
    };

    const scenarios = [
        {
            key: 'TR',
            locale: 'tr',
            request: {
                id: 'pdf-test-tr',
                reference_code: 'GRO-2026-9001',
                source_inquiry_id: null,
                is_historical_record: false,
                channel: 'email',
                locale: 'tr',
                status: 'concept_approved',
                customer_name: 'Zeynep Karacaörenlioğlu (Test Yetkilisi)',
                company_name: 'Anadolu Kültür ve Sanat Vakfı [TEST]',
                organizer_name: 'Anadolu Kültür ve Sanat Vakfı [TEST]',
                end_client_name: 'İstanbul Çağdaş Kültür Platformu [TEST]',
                customer_email: 'zeynep.test@example.invalid',
                customer_phone: '+90 212 000 90 01',
                raw_inquiry_text: null,
                next_action: null,
                follow_up_date: null,
                event_title: '2027 Uluslararası Mimari Miras ve Çağdaş Sanat Sempozyumu [TEST]',
                event_type: 'Konferans & Sempozyum',
                event_purpose: 'İki günlük akademik sempozyum, akşam oda müziği dinletisi ve davetli açılış buluşması.',
                participant_profile: 'Akademisyenler, mimarlar ve kültür kurumu temsilcileri',
                estimated_guests: 180,
                guest_count_label: null,
                selected_space_codes: ['L1'],
                setup_start_date: '2027-04-12',
                setup_end_date: '2027-04-13',
                event_start_date: '2027-04-14',
                event_end_date: '2027-04-15',
                teardown_start_date: '2027-04-16',
                teardown_end_date: '2027-04-16',
                alternative_dates_note: null,
                technical_needs: 'Sahne, ses ve simültane çeviri sistemi',
                catering_preference: null,
                concept_decision: 'approved',
                concept_checklist: {},
                concept_notes: null,
                concept_decided_at: '2026-12-09T10:00:00Z',
                concept_decided_by: 'sandbox-admin',
                contract_status: 'not_started',
                contract_signed_at: null,
                option_expires_at: null,
                concurrent_use_checked: true,
                created_by: 'sandbox-admin',
                created_at: '2026-12-09T10:00:00Z',
                updated_at: '2026-12-09T10:00:00Z',
            },
            calcInput: {
                selectedSpaceCodes: ['L1'],
                eventDays: 2,
                setupDays: 2,
                teardownDays: 1,
                rates: defaults.DEFAULT_RATES,
                customDailyRatesBySpace: { L1: 4500 },
                customRateReason: 'Sentetik test verisi (nihai tarife değildir)',
                services: [
                    { service_group: 'energy_tech', label: 'Enerji ve Teknik Altyapı', description: 'Ek enerji hattı ve teknik saha gözetimi', amount_eur: 650 },
                    { service_group: 'extra_security', label: 'Ek Güvenlik', description: '2 gece + gündüz kapı kontrol ekibi', amount_eur: 480 },
                    { service_group: 'cleaning', label: 'Temizlik', description: 'Etkinlik arası ve kapanış detaylı temizlik', amount_eur: 350 },
                    { service_group: 'other', label: 'Diğer Hizmetler', description: '', amount_eur: 0 },
                ],
            },
            validUntil: '2026-12-23',
            termsNote: 'Sahne ve ses kurulumları zeminden destekli, tarihi yapıya müdahalesiz olarak gerçekleştirilecektir. Akşam programı 22:30 itibarıyla sonlanacaktır.',
        },
        {
            key: 'EN',
            locale: 'en',
            request: {
                id: 'pdf-test-en',
                reference_code: 'GRO-2026-9002',
                source_inquiry_id: null,
                is_historical_record: false,
                channel: 'email',
                locale: 'en',
                status: 'concept_approved',
                customer_name: 'Alexander Constantinos-Vlassopoulos [TEST]',
                company_name: 'Aegean Contemporary Architecture Forum [TEST]',
                organizer_name: 'Bosphorus Curatorial Collective [TEST]',
                end_client_name: 'Mediterranean Heritage Design Institute [TEST]',
                customer_email: 'alex.test@example.invalid',
                customer_phone: '+44 20 0000 9002',
                raw_inquiry_text: null,
                next_action: null,
                follow_up_date: null,
                event_title: 'Mediterranean Heritage & Contemporary Spatial Design Summit [TEST]',
                event_type: 'Multi-Floor Cultural Summit',
                event_purpose: 'Three-day international architecture symposium on Level 1 paired with curated architectural model exhibition across Level 2 galleries.',
                participant_profile: 'International architects, museum curators, press',
                estimated_guests: 220,
                guest_count_label: null,
                selected_space_codes: ['L1', 'L2'],
                setup_start_date: '2027-05-03',
                setup_end_date: '2027-05-04',
                event_start_date: '2027-05-05',
                event_end_date: '2027-05-07',
                teardown_start_date: '2027-05-08',
                teardown_end_date: '2027-05-09',
                alternative_dates_note: null,
                technical_needs: 'AV staging, acoustic control, gallery lighting',
                catering_preference: null,
                concept_decision: 'approved',
                concept_checklist: {},
                concept_notes: null,
                concept_decided_at: '2026-12-09T10:00:00Z',
                concept_decided_by: 'sandbox-admin',
                contract_status: 'not_started',
                contract_signed_at: null,
                option_expires_at: null,
                concurrent_use_checked: true,
                created_by: 'sandbox-admin',
                created_at: '2026-12-09T10:00:00Z',
                updated_at: '2026-12-09T10:00:00Z',
            },
            calcInput: {
                selectedSpaceCodes: ['L1', 'L2'],
                eventDays: 3,
                setupDays: 2,
                teardownDays: 2,
                rates: defaults.DEFAULT_RATES,
                customDailyRatesBySpace: { L1: 4500, L2: 2800 },
                customRateReason: 'Synthetic QA test rate (not final tariff)',
                services: [
                    { service_group: 'energy_tech', label: 'Power & Technical Infrastructure', description: 'Three-phase power allocation & on-site house technician', amount_eur: 950 },
                    { service_group: 'extra_security', label: 'Additional Security', description: 'Dedicated multi-floor security coverage (3 days)', amount_eur: 720 },
                    { service_group: 'cleaning', label: 'Cleaning', description: 'Daily exhibition reset & post-event deep cleaning', amount_eur: 540 },
                    { service_group: 'other', label: 'Other Services', description: 'Freight elevator supervision & cloakroom staffing', amount_eur: 390 },
                ],
            },
            validUntil: '2026-12-30',
            termsNote: 'Level 1 and Level 2 are reserved together by the same organizer, ensuring coordinated acoustic management between the Grand Hall and Upper Balcony.',
        },
        {
            key: 'EL',
            locale: 'el',
            request: {
                id: 'pdf-test-el',
                reference_code: 'GRO-2026-9003',
                source_inquiry_id: null,
                is_historical_record: false,
                channel: 'email',
                locale: 'el',
                status: 'concept_approved',
                customer_name: 'Ελένη Παπαδοπούλου-Καραμανλή [TEST]',
                company_name: 'Ίδρυμα Πολιτισμού Βοσπόρου [TEST]',
                organizer_name: 'Ίδρυμα Πολιτισμού Βοσπόρου [TEST]',
                end_client_name: 'Σύγχρονη Εικαστική Πλατφόρμα Πόλης [TEST]',
                customer_email: 'eleni.test@example.invalid',
                customer_phone: '+30 210 000 9003',
                raw_inquiry_text: null,
                next_action: null,
                follow_up_date: null,
                event_title: 'Έκθεση Σύγχρονης Φωτογραφίας & Αρχιτεκτονικής Μνήμης στον Γαλατά [TEST]',
                event_type: 'Έκθεση Σύγχρονης Τέχνης',
                event_purpose: 'Τετραήμερη περιοδική έκθεση φωτογραφίας και αρχειακών εκδόσεων στις εννέα αίθουσες του 3ου ορόφου.',
                participant_profile: 'Επιμελητές, εικαστικοί και φιλότεχνο κοινό',
                estimated_guests: 140,
                guest_count_label: null,
                selected_space_codes: ['L3'],
                setup_start_date: '2027-06-07',
                setup_end_date: '2027-06-08',
                event_start_date: '2027-06-09',
                event_end_date: '2027-06-12',
                teardown_start_date: '2027-06-13',
                teardown_end_date: '2027-06-13',
                alternative_dates_note: null,
                technical_needs: 'Μουσειακός φωτισμός ράγας και αυτοφερόμενα πάνελ',
                catering_preference: null,
                concept_decision: 'approved',
                concept_checklist: {},
                concept_notes: null,
                concept_decided_at: '2026-12-09T10:00:00Z',
                concept_decided_by: 'sandbox-admin',
                contract_status: 'not_started',
                contract_signed_at: null,
                option_expires_at: null,
                concurrent_use_checked: true,
                created_by: 'sandbox-admin',
                created_at: '2026-12-09T10:00:00Z',
                updated_at: '2026-12-09T10:00:00Z',
            },
            calcInput: {
                selectedSpaceCodes: ['L3'],
                eventDays: 4,
                setupDays: 2,
                teardownDays: 1,
                rates: defaults.DEFAULT_RATES,
                customDailyRatesBySpace: { L3: 2400 },
                customRateReason: 'Συνθετικά δεδομένα δοκιμής (όχι τελικός τιμοκατάλογος)',
                services: [
                    { service_group: 'energy_tech', label: 'Ενέργεια και Τεχνική Υποδομή', description: 'Ρύθμιση εκθεσιακού φωτισμού και τεχνική υποστήριξη', amount_eur: 450 },
                    { service_group: 'extra_security', label: 'Πρόσθετη Ασφάλεια', description: '', amount_eur: 0 },
                    { service_group: 'cleaning', label: 'Καθαριότητα', description: 'Καθημερινή φροντίδα εκθεσιακών αιθουσών', amount_eur: 380 },
                    { service_group: 'other', label: 'Λοιπές Υπηρεσίες', description: '', amount_eur: 0 },
                ],
            },
            validUntil: '2026-12-28',
            termsNote: 'Όλα τα εκθεσιακά πάνελ και οι προθήκες θα τοποθετηθούν χωρίς καμία διάτρηση στους ιστορικούς τοίχους του 3ου ορόφου.',
        },
    ];

    console.log('\n=== GENERATING & VERIFYING TR / EN / EL SAMPLE CORPORATE QUOTE PDFs ===\n');

    const generatedFiles = [];

    for (const sc of scenarios) {
        const calc = domain.calculateEurQuote(sc.calcInput);
        assert.equal(calc.ok, true, `${sc.key} quote calculation failed: ${calc.error}`);

        const quote = {
            id: `q-${sc.key.toLowerCase()}`,
            request_id: sc.request.id,
            version_no: 2,
            status: 'sent',
            is_draft_commercial_pdf: true,
            internal_currency: 'EUR',
            selected_space_codes: sc.calcInput.selectedSpaceCodes,
            event_days: sc.calcInput.eventDays,
            setup_days: sc.calcInput.setupDays,
            teardown_days: sc.calcInput.teardownDays,
            included_setup_days: calc.includedSetupDays,
            included_teardown_days: calc.includedTeardownDays,
            extra_day_rate_pct: calc.extraDayRatePct,
            uses_custom_rate: calc.usesCustomRate,
            custom_rate_reason: sc.calcInput.customRateReason,
            space_subtotal_eur: calc.spaceSubtotalEur,
            extra_days_subtotal_eur: calc.extraDaysSubtotalEur,
            services_subtotal_eur: calc.servicesSubtotalEur,
            total_eur: calc.totalEur,
            commercial_terms_note: sc.termsNote,
            valid_until: sc.validUntil,
            pdf_locale: sc.locale,
            sent_at: '2026-12-09T11:00:00Z',
            accepted_at: null,
            locked_at: '2026-12-09T11:00:00Z',
            created_by: 'sandbox-admin',
            created_at: '2026-12-09T11:00:00Z',
            items: calc.items.map((it, idx) => ({ ...it, id: `qi-${idx}`, quote_id: `q-${sc.key.toLowerCase()}` })),
        };

        // Freeze snapshot & test immutability!
        const frozenSnap = quoteDoc.createQuotePdfSnapshot(sc.request, quote, sc.locale, { isSyntheticTest: true });
        quote.pdf_snapshot = frozenSnap;

        // Immutability assertion: mutating live request name later must NOT change frozen snapshot output!
        const mutatedReq = { ...sc.request, customer_name: 'MUTATED NAME SHOULD NOT APPEAR' };
        const resolvedSnap = quoteDoc.resolveQuoteSnapshot(mutatedReq, quote, sc.locale);
        assert.equal(resolvedSnap.customer_name, sc.request.customer_name, 'Frozen snapshot must ignore later customer edits!');

        const photoDataUri = loadPhotoDataUri(frozenSnap.photo_public_path);
        const html = quoteDoc.buildCorporateQuoteHtml(frozenSnap, {
            photoSrcOverride: photoDataUri,
            hideScreenToolbar: true,
            assetOrigin: baseUrl,
        });

        // Verify zero unused service rows leaked (e.g. EL has no Security / Other)
        if (sc.key === 'EL') {
            assert.doesNotMatch(html, /<td>Πρόσθετη Ασφάλεια<\/td>/);
            assert.doesNotMatch(html, /<td>Λοιπές Υπηρεσίες<\/td>/);
        }

        const page = await browser.newPage();
        await page.setViewport({ width: 794, height: 1123, deviceScaleFactor: 2 }); // A4 @ 96dpi x 2x retina
        await page.setContent(html, { waitUntil: 'networkidle0', timeout: 30000 });
        await page.evaluate(() => document.fonts.ready);

        // Verify logo SVG & real venue image rendered cleanly
        const metrics = await page.evaluate(() => {
            const img = document.querySelector('.hero-figure img');
            const svg = document.querySelector('.brand-emblem');
            const overflow = document.documentElement.scrollWidth > document.documentElement.clientWidth + 2;
            const sheets = Array.from(document.querySelectorAll('.doc-sheet')).map((el) => ({
                heightPx: Math.round(el.getBoundingClientRect().height),
            }));
            return {
                imgLoaded: Boolean(img && img.complete && img.naturalWidth > 0),
                imgNatural: img ? `${img.naturalWidth}x${img.naturalHeight}` : 'none',
                svgLoaded: Boolean(svg && svg.getBoundingClientRect().width > 20),
                overflow,
                sheets,
            };
        });
        assert.equal(metrics.imgLoaded, true, `${sc.key}: Venue photo failed to load`);
        assert.equal(metrics.svgLoaded, true, `${sc.key}: Official SVG logo failed to render`);
        assert.equal(metrics.overflow, false, `${sc.key}: Horizontal overflow detected`);

        // Save binary A4 PDF with exact standard filename
        const pdfPath = path.join(outPdfDir, frozenSnap.file_name);
        const pdfBytes = await page.pdf({
            path: pdfPath,
            format: 'A4',
            printBackground: true,
            preferCSSPageSize: true,
        });

        // Count real pages inside binary PDF
        const pdfLatin1 = Buffer.from(pdfBytes).toString('latin1');
        const pageMatches = pdfLatin1.match(/\/Type\s*\/Page\b/g) || [];
        if (pageMatches.length !== 2) {
            console.log(`  [DEBUG] ${sc.key} pages=${pageMatches.length}, sheets=${JSON.stringify(metrics.sheets)}`);
        }
        assert.equal(pageMatches.length, 2, `${sc.key}: Expected 2 pages in PDF, got ${pageMatches.length}`);

        // Verify binary PDF magic header + SHA-256 integrity
        const pdfCheck = await domain.validateAndHashBinaryPdf(
            new Uint8Array(pdfBytes),
            'application/pdf',
            frozenSnap.file_name
        );
        assert.equal(pdfCheck.ok, true, `${sc.key}: Binary PDF validation failed: ${pdfCheck.error}`);

        // Capture visual QA PNGs for Page 1 & Page 2 (exact A4 sheet elements)
        const sheetEls = await page.$$('.doc-sheet');
        assert.equal(sheetEls.length, 2);
        await sheetEls[0].screenshot({ path: path.join(outQaDir, `sample_${sc.key.toLowerCase()}_v2_page1.png`) });
        await sheetEls[1].screenshot({ path: path.join(outQaDir, `sample_${sc.key.toLowerCase()}_v2_page2.png`) });

        await page.close();

        generatedFiles.push({
            key: sc.key,
            fileName: frozenSnap.file_name,
            totalEur: frozenSnap.total_eur,
            pages: pageMatches.length,
            bytes: pdfBytes.length,
            sha256: pdfCheck.sha256,
            imgNatural: metrics.imgNatural,
            sheets: metrics.sheets,
        });
        console.log(
            `  [PASS] PDF-${sc.key} — ${frozenSnap.file_name} (${pageMatches.length} pages, ${Math.round(pdfBytes.length / 1024)} KB, SHA-256: ${pdfCheck.sha256.slice(0, 16)}…, total €${frozenSnap.total_eur.toFixed(2)})`
        );
    }

    // Verify filename standard format regex
    for (const g of generatedFiles) {
        assert.match(g.fileName, /^GRO-\d{4}-\d{4}_[A-Za-z0-9_]+_Teklif_V\d{2}_(TR|EN|EL)\.pdf$/);
    }
    console.log('\n=== ALL 3 SAMPLE CORPORATE PDFs GENERATED & VERIFIED (2 PAGES EACH) ===\n');
} finally {
    await browser.close();
    await vite.close();
}
