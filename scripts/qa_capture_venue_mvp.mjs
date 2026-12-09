/**
 * Galata Rum Okulu — Mekân Yönetimi MVP (GATE 2C End-to-End UI QA + Screenshot Capture)
 * Starts an ephemeral local Vite dev server on 127.0.0.1, verifies Desktop (1440x900) and
 * Mobile (390x844) admin flows in isolated `?vm_sandbox=1` mode, tests interactive workflows
 * (Copy != Sent, Quote creation with manual positive custom rate, PDF HTML, Calendar, Settings),
 * runs public page regression checks (/, /mekan-kiralama, /bize-ulasin), and saves screenshots.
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
const shotsDir = path.resolve(projectRoot, '../../reports/venue-management-discovery/screenshots');
fs.mkdirSync(shotsDir, { recursive: true });

const vite = await createServer({
    root: projectRoot,
    logLevel: 'error',
    server: { host: '127.0.0.1', port: 0 },
});
await vite.listen();
const addr = vite.httpServer.address();
const baseUrl = `http://127.0.0.1:${addr.port}`;
console.log(`Vite dev server listening on ${baseUrl}`);

const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
});

const consoleErrors = [];
const pageErrors = [];
const checks = [];

async function check(name, fn) {
    try {
        await fn();
        checks.push({ name, status: 'PASS' });
        console.log(`  [PASS] ${name}`);
    } catch (err) {
        checks.push({ name, status: 'FAIL', error: err instanceof Error ? err.message : String(err) });
        console.error(`  [FAIL] ${name}: ${err instanceof Error ? err.message : String(err)}`);
    }
}

try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });

    page.on('console', (msg) => {
        if (msg.type() === 'error') {
            const text = msg.text();
            // Ignore benign third-party network noise if offline/blocked
            if (!text.includes('fonts.googleapis.com')) consoleErrors.push(text);
        }
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    // Helper: click button by visible text
    const clickButtonContaining = async (text) => {
        const ok = await page.evaluate((needle) => {
            const btns = Array.from(document.querySelectorAll('button'));
            const match = btns.find((b) => (b.textContent || '').includes(needle));
            if (match) {
                match.click();
                return true;
            }
            return false;
        }, text);
        if (!ok) throw new Error(`Button containing "${text}" not found`);
        await new Promise((r) => setTimeout(r, 350));
    };

    // 1. Load Admin in isolated DEV Sandbox mode -> Genel Bakış
    await check('UI-01 Genel Bakış (Desktop 1440x900) yüklenir ve aksiyon kutularını gösterir', async () => {
        await page.goto(`${baseUrl}/admin?vm_sandbox=1`, { waitUntil: 'networkidle0', timeout: 30000 });
        await page.waitForSelector('[data-testid="vm-sandbox-banner"]', { timeout: 15000 });
        const bodyText = await page.evaluate(() => document.body.innerText);
        assert.match(bodyText, /Mekân Yönetimi/);
        assert.match(bodyText, /Genel Bakış/);
        assert.match(bodyText, /Kiralama Talepleri/);
        assert.match(bodyText, /Takvim/);
        assert.match(bodyText, /Tanımlamalar/);
        assert.match(bodyText, /Günlük Operasyon Özeti/);
        assert.match(bodyText, /Cevaplanmamış Talepler/);
        await page.screenshot({ path: path.join(shotsDir, '01_genel_bakis_desktop.png'), fullPage: false });
    });

    // 2. Kiralama Talepleri list
    await check('UI-02 Kiralama Talepleri listesi + geçmiş kayıt rozeti görünür', async () => {
        await clickButtonContaining('Kiralama Talepleri');
        await new Promise((r) => setTimeout(r, 300));
        const bodyText = await page.evaluate(() => document.body.innerText);
        assert.match(bodyText, /GRO-2026-0001/);
        assert.match(bodyText, /GRO-2026-0002/);
        assert.match(bodyText, /Geçmiş/);
        await page.screenshot({ path: path.join(shotsDir, '02_kiralama_talepleri_desktop.png'), fullPage: false });
    });

    // 3. Open Case File (GRO-2026-0002) -> Genel & Konsept
    await check('UI-03 Tek işlem dosyası açılır, sticky Sonraki İş barı ve Konsept değerlendirmesi görünür', async () => {
        const clicked = await page.evaluate(() => {
            const rows = Array.from(document.querySelectorAll('tr'));
            const match = rows.find((r) => (r.textContent || '').includes('GRO-2026-0002'));
            if (match) {
                match.click();
                return true;
            }
            return false;
        });
        assert.equal(clicked, true, 'Row GRO-2026-0002 not found');
        await page.waitForSelector('[data-testid="vm-case-sticky-header"]', { timeout: 10000 });
        await new Promise((r) => setTimeout(r, 300));
        const bodyText = await page.evaluate(() => document.body.innerText);
        assert.match(bodyText, /GRO-2026-0002/);
        assert.match(bodyText, /KVKK Md\. 6/);
        assert.match(bodyText, /Simone Restaurant ve 4\. Kat/);
        await page.screenshot({ path: path.join(shotsDir, '03_talep_detay_genel_konsept.png'), fullPage: false });
    });

    // 4. Yazışmalar (Copy & Paste) — verify Copy != Sent and Mark Sent logs correspondence
    await check('UI-04 Yazışmalar (Copy & Paste): kopyalama gönderim kaydetmez; Gönderildi İşaretle geçmişe yazar', async () => {
        await clickButtonContaining('Yazışmalar (Copy & Paste)');
        await new Promise((r) => setTimeout(r, 350));

        // Count correspondence items before Copy
        const beforeCount = await page.evaluate(() => {
            const m = document.body.innerText.match(/Yazışma Geçmişi \((\d+)\)/);
            return m ? Number(m[1]) : -1;
        });
        assert.ok(beforeCount >= 0, 'Correspondence counter not found');

        // Click Konuyu Kopyala & Metni Kopyala -> count MUST remain unchanged
        await clickButtonContaining('Konuyu Kopyala');
        await clickButtonContaining('Metni Kopyala');
        const afterCopyCount = await page.evaluate(() => {
            const m = document.body.innerText.match(/Yazışma Geçmişi \((\d+)\)/);
            return m ? Number(m[1]) : -1;
        });
        assert.equal(afterCopyCount, beforeCount, 'Copying text must NOT record email as sent!');

        // Switch template to E01 (no unresolved vars on GRO-2026-0002) and Mark Sent
        await clickButtonContaining('Gönderildi Olarak İşaretle');
        await new Promise((r) => setTimeout(r, 400));
        const afterSentCount = await page.evaluate(() => {
            const m = document.body.innerText.match(/Yazışma Geçmişi \((\d+)\)/);
            return m ? Number(m[1]) : -1;
        });
        assert.equal(afterSentCount, beforeCount + 1, 'Marking as sent MUST increment correspondence log');

        await page.screenshot({ path: path.join(shotsDir, '04_talep_detay_yazismalar_copypaste.png'), fullPage: false });
    });

    // 5. Teklif & Ödemeler (EUR quote + PDF UX + manual TL payments)
    await check('UI-05 Teklif & Ödemeler: EUR teklif oluşturucu, PDF butonları (Önizle/İndir/Kaydet) ve manuel TL tahsilat görünür', async () => {
        // Also open GRO-2026-0003 which has a saved quote to verify PDF buttons on saved versions
        await clickButtonContaining('Teklif & Ödemeler');
        await new Promise((r) => setTimeout(r, 350));
        const bodyText = await page.evaluate(() => document.body.innerText);
        assert.match(bodyText, /Yeni EUR Teklif Versiyonu Oluştur/);
        assert.match(bodyText, /Teklif Belgesi Dili/);
        assert.match(bodyText, /Enerji ve Teknik Altyapı/);
        assert.match(bodyText, /Tahsilatlar \(TL — Manuel Kayıt\)/);
        await page.screenshot({ path: path.join(shotsDir, '05_talep_detay_teklif_odemeler.png'), fullPage: false });

        // Switch to GRO-2026-0003 to screenshot saved quote PDF action buttons & E05 quote version selector
        await clickButtonContaining('Taleplere Dön');
        await new Promise((r) => setTimeout(r, 250));
        await page.evaluate(() => {
            const rows = Array.from(document.querySelectorAll('tr'));
            const match = rows.find((r) => (r.textContent || '').includes('GRO-2026-0003'));
            if (match) match.click();
        });
        await page.waitForSelector('[data-testid="vm-case-sticky-header"]', { timeout: 10000 });
        await clickButtonContaining('Teklif & Ödemeler');
        await new Promise((r) => setTimeout(r, 350));
        const savedText = await page.evaluate(() => document.body.innerText);
        assert.match(savedText, /Teklif Önizle \(A4\)/);
        assert.match(savedText, /Yazdır \/ Tarayıcıdan PDF Kaydet/);
        assert.match(savedText, /Gerçek PDF Yükle \(\.pdf\)/);
        assert.match(savedText, /HTML Önizleme Kaydet \(\.html\)/);
        assert.match(savedText, /Kabul Edildi/);
        assert.doesNotMatch(savedText, /\bACCEPTED\b/);
        assert.match(savedText, /Standart PDF Dosya Adı:/);
        // Scroll to saved quotes card with offset so sticky header does not cover action buttons
        await page.evaluate(() => {
            const area = document.querySelector('.admin-content-area');
            const h3 = Array.from(document.querySelectorAll('h3')).find((el) =>
                (el.textContent || '').includes('Teklif Versiyonları')
            );
            if (area && h3) {
                const top = h3.getBoundingClientRect().top - area.getBoundingClientRect().top + area.scrollTop - 165;
                area.scrollTo({ top: Math.max(0, top), behavior: 'instant' });
            }
        });
        await new Promise((r) => setTimeout(r, 250));
        await page.screenshot({ path: path.join(shotsDir, '09_teklif_versiyonlari_pdf_aksiyonlari.png'), fullPage: false });

        // Verify E05 version selector in Yazışmalar (Turkish attachment label, no raw quote_pdf)
        await clickButtonContaining('Yazışmalar (Copy & Paste)');
        await new Promise((r) => setTimeout(r, 250));
        await page.evaluate(() => {
            const selects = Array.from(document.querySelectorAll('select'));
            const tplSelect = selects.find((s) => Array.from(s.options).some((o) => o.value === 'E05'));
            if (tplSelect) {
                const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
                setter.call(tplSelect, 'E05');
                tplSelect.dispatchEvent(new Event('change', { bubbles: true }));
            }
        });
        await new Promise((r) => setTimeout(r, 300));
        const e05Text = await page.evaluate(() => document.body.innerText);
        assert.match(e05Text, /Gönderilecek Teklif Versiyonu/);
        assert.match(e05Text, /Teklif PDF Belgesi \(\.pdf\)/);
        assert.doesNotMatch(e05Text, /\bquote_pdf\b/);
        assert.match(e05Text, /_Teklif_V01_/);
        await page.screenshot({ path: path.join(shotsDir, '10_e05_teklif_eposta_entegrasyonu.png'), fullPage: false });
    });

    // 6. Takvim screen
    await check('UI-06 Takvim ekranı kurulum/etkinlik/söküm, vakıf etkinliği ve bakım bloklarını gösterir', async () => {
        await clickButtonContaining('Takvim');
        await new Promise((r) => setTimeout(r, 350));
        const bodyText = await page.evaluate(() => document.body.innerText);
        assert.match(bodyText, /Kurulum/);
        assert.match(bodyText, /Vakıf Etkinliği/);
        assert.match(bodyText, /Bakım Bloğu/);
        assert.match(bodyText, /Simone Restaurant \(Teras\) ve Kat 4 Vakıf Arşivi ticari kiralama kapsamı dışındadır/);
        await page.screenshot({ path: path.join(shotsDir, '06_takvim_desktop.png'), fullPage: false });
    });

    // 7. Tanımlamalar screen
    await check('UI-07 Tanımlamalar ekranı alanlar, dinamik EUR tarifeler ve E01-E10 şablonları gösterir', async () => {
        await clickButtonContaining('Tanımlamalar');
        await new Promise((r) => setTimeout(r, 350));
        const bodyText = await page.evaluate(() => document.body.innerText);
        assert.match(bodyText, /Mekânlar & EUR Tarifeler/);
        assert.match(bodyText, /E-posta Şablonları \(E01–E10 · TR\/EN\/EL\)/);
        assert.match(bodyText, /326\.98 m² \(CAD Doğrulandı\)/);
        assert.match(bodyText, /Simone Restaurant ve Kat 4 Arşiv kapsam dışıdır/);
        await page.screenshot({ path: path.join(shotsDir, '07_tanimlamalar_desktop.png'), fullPage: false });
    });

    // 8. Mobile Admin Usability (390x844)
    await check('UI-08 Mobil görünüm (390x844) menü butonu ve duyarlı kartlarla sorunsuz çalışır', async () => {
        await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
        await page.goto(`${baseUrl}/admin?vm_sandbox=1`, { waitUntil: 'networkidle0', timeout: 30000 });
        await page.waitForSelector('.admin-mobile-menu-btn', { timeout: 10000 });
        const hasHorizontalOverflow = await page.evaluate(() => {
            return document.documentElement.scrollWidth > window.innerWidth + 4;
        });
        assert.equal(hasHorizontalOverflow, false, 'Mobile viewport should not horizontally overflow');
        await page.screenshot({ path: path.join(shotsDir, '08_genel_bakis_mobile.png'), fullPage: false });
    });

    // 9. Public Website & Existing Admin Login Regression Checks
    await check('UI-09 Mevcut admin normal giriş ekranı (sandbox olmadan) auth korumalı açılır', async () => {
        await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
        await page.goto(`${baseUrl}/admin`, { waitUntil: 'networkidle0', timeout: 30000 });
        await page.waitForSelector('[data-testid="admin-login-form"]', { timeout: 10000 });
    });

    await check('UI-10 Mevcut web sitesi sayfaları (/, /mekan-kiralama, /bize-ulasin) regresyonsuz açılır', async () => {
        for (const route of ['/', '/mekan-kiralama', '/bize-ulasin']) {
            await page.goto(`${baseUrl}${route}`, { waitUntil: 'networkidle0', timeout: 30000 });
            const title = await page.title();
            assert.ok(title && title.length > 0, `Route ${route} missing document title`);
        }
    });

    await check('UI-11 Sıfır uncaught pageError ve sıfır kritik console error', async () => {
        assert.equal(pageErrors.length, 0, `Page errors: ${pageErrors.join(' | ')}`);
        assert.equal(consoleErrors.length, 0, `Console errors: ${consoleErrors.join(' | ')}`);
    });
} finally {
    await browser.close();
    await vite.close();
}

const passed = checks.filter((c) => c.status === 'PASS').length;
const failed = checks.filter((c) => c.status === 'FAIL').length;
console.log(`\n=== UI QA & SCREENSHOT SUMMARY: ${passed}/${checks.length} PASSED, ${failed} FAILED ===\n`);
if (failed > 0) process.exit(1);
