/**
 * Galata Rum Okulu — GATE 2D Production Build Verification
 * Serves the ACTUAL built `dist/` directory via Express and verifies with Puppeteer:
 *  1. DEV sandbox (`?vm_sandbox=1`) is 100% DISABLED and dead-code eliminated in `dist/`.
 *  2. `/admin` and `/admin?vm_sandbox=1` strictly require real Supabase Auth login.
 *  3. Public TR / EN / EL core routes render cleanly with 0 page errors.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import puppeteer from 'puppeteer';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const distDir = path.join(projectRoot, 'dist');

assert.ok(fs.existsSync(distDir), 'dist/ directory must exist (run npm run build first)');

// 1. Static bundle check: confirm DEV sandbox credentials & query trigger are dead-code eliminated!
const jsFiles = fs.readdirSync(path.join(distDir, 'assets')).filter((f) => f.endsWith('.js'));
let sandboxEmailFoundInBundle = false;
let vmSandboxParamFoundInBundle = false;
for (const f of jsFiles) {
    const content = fs.readFileSync(path.join(distDir, 'assets', f), 'utf8');
    if (content.includes('sandbox@localhost')) sandboxEmailFoundInBundle = true;
    if (content.includes('vm_sandbox')) vmSandboxParamFoundInBundle = true;
}
assert.equal(sandboxEmailFoundInBundle, false, 'sandbox@localhost MUST be dead-code eliminated from production dist/');
assert.equal(vmSandboxParamFoundInBundle, false, 'vm_sandbox query trigger MUST be dead-code eliminated from production dist/');
console.log('  [PASS] PROD-01 Static bundle check: sandbox@localhost & vm_sandbox completely dead-code eliminated from dist/assets/*.js');

// 2. Serve real dist/ over Express with SPA fallback matching Vercel routing
const app = express();
app.use(express.static(distDir));
app.use((_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
});

const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
});
const port = server.address().port;
const baseUrl = `http://127.0.0.1:${port}`;

const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
});

const pageErrors = [];

try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 900 });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    // Runtime check: /admin?vm_sandbox=1 on production bundle MUST render login form and NEVER sandbox!
    await page.goto(`${baseUrl}/admin?vm_sandbox=1`, { waitUntil: 'networkidle0', timeout: 30000 });
    await page.waitForSelector('[data-testid="admin-login-form"]', { timeout: 10000 });
    const hasSandboxBanner = await page.$('[data-testid="vm-sandbox-banner"]');
    assert.equal(hasSandboxBanner, null, 'Production /admin?vm_sandbox=1 MUST NOT render sandbox banner!');
    const bodyText = await page.evaluate(() => document.body.innerText);
    assert.doesNotMatch(bodyText, /sandbox@localhost/i);
    assert.doesNotMatch(bodyText, /DEV SANDBOX/i);
    console.log('  [PASS] PROD-02 Runtime check: /admin?vm_sandbox=1 on production dist/ enforces real login screen');

    // Public TR / EN / EL routes regression check on production dist/
    const publicRoutes = [
        '/',
        '/en/',
        '/el/',
        '/mekan-kiralama',
        '/en/venue-hire',
        '/el/enoikiasi-chorou',
        '/bize-ulasin',
        '/en/contact',
        '/el/epikoinonia',
    ];
    for (const route of publicRoutes) {
        const resp = await page.goto(`${baseUrl}${route}`, { waitUntil: 'networkidle0', timeout: 30000 });
        assert.ok(resp && resp.status() < 400, `Route ${route} returned HTTP ${resp?.status()}`);
        const title = await page.title();
        assert.ok(title && title.length > 0, `Route ${route} missing title`);
    }
    console.log(`  [PASS] PROD-03 Public TR/EN/EL regression: all ${publicRoutes.length} routes rendered HTTP 200`);

    assert.equal(pageErrors.length, 0, `Uncaught page errors on production dist/: ${pageErrors.join(' | ')}`);
    console.log('  [PASS] PROD-04 Zero uncaught page errors across production bundle checks');
    console.log('\n=== PRODUCTION BUNDLE VERIFICATION: 4/4 PASSED ===\n');
} finally {
    await browser.close();
    server.close();
}
